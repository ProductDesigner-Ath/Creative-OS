import {hasEdit,isTestContact,redactFooter} from './warmup-review.mjs';
import {createHash} from 'node:crypto';
import {MAILBOXES} from './gmail-server.mjs';
import {resolveConnection} from './ai-connections.mjs';
import {respondClaude} from './assistant-server.mjs';
import {normalizeLead} from '../model.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const dayMs = 86400000;
export const firstDay = '2026-12-10';
export const lastDay = '2027-01-04';
export const localDate = time => new Date(+time+330*60000).toISOString().slice(0,10);
const read = result => {
  if(result.error) throw Error('warmup_storage');
  return result.data;
};

export function recipients(env){
  return [...new Set([...(env.INTERNAL_RECIPIENTS||'').split(','),env.INTERNAL_TEST_OPT_IN||'']
    .map(value=>value.trim().toLowerCase()).filter(value=>/^[a-z0-9._+%-]+@gmail\.com$/.test(value)))];
}

export function dailyMinutes(date) {
  const seed = createHash('sha256').update('delivery-window|' + date).digest();
  const morning = 9 * 60 + seed.readUInt32BE(0) % 210;
  const afternoon = 13 * 60 + seed.readUInt32BE(4) % 226;
  return seed[8] % 2 ? [morning, afternoon] : [afternoon, morning];
}

export function schedule(date,pool){
  if(date<firstDay || date>lastDay) return [];
  const offset = (Date.parse(date)-Date.parse(firstDay))/dayMs;
  const target = Math.min(15,1+offset);
  const result = [];
  const minutes = dailyMinutes(date);
  const slots = [0,0];
  const sorted = [...pool].sort((a,b)=>{
    if(offset===0){
      const rank = contact => contact.initial ? 2 : MAILBOXES.includes(contact.email) ? 1 : 0;
      if(rank(a)!==rank(b))return rank(a)-rank(b);
    }
    return hash(date+a.email).localeCompare(hash(date+b.email));
  });
  for(const entry of sorted){
    const candidates = [0,1].filter(i=>slots[i]<target && entry.email!==MAILBOXES[i] &&
      (!entry.sender || MAILBOXES[i]===entry.sender));
    candidates.sort((a,b)=>slots[a]-slots[b] || minutes[a]-minutes[b]);
    if(!candidates.length) continue;
    const index=candidates[0];
    const number=slots[index]++;
    let minute=minutes[index];
    if(number){
      const available=[];
      for(let m=540;m<=1005;m++){
        if(result.every(item=>item.index!==index || Math.abs(item.minute-m)>=45)) available.push(m);
      }
      if(!available.length) continue;
      minute=available[parseInt(hash(date+entry.email).slice(0,8),16)%available.length];
    }
    const at=new Date(Date.parse(date+'T00:00:00+05:30')+minute*60000).toISOString();
    result.push({date,at,index,minute,mailbox:MAILBOXES[index],recipient:entry.email,
      lead_id:entry.id,subject:entry.subject,source_body:entry.body,
      fingerprint:hash(['daily-test',date,entry.email].join('|'))});
  }
  return result.sort((a,b)=>a.minute-b.minute);
}

export async function campaign(db,env,owner){
  if(!env.INTERNAL_CHECK_IDS || !['internal','true'].includes(env.AUTOMATED_SENDING_ENABLED)) return null;
  const ids=env.INTERNAL_CHECK_IDS.split(',');
  let query=db.from('creative_os_outbox').select('owner_id,lead_id,recipient,mailbox,provider_id,subject,source_body')
    .in('provider_id',ids).eq('status','sent');
  if(owner) query=query.eq('owner_id',owner);
  const originals=read(await query);
  if(originals.length!==2 || !ids.every((id,i)=>originals.some(r=>r.provider_id===id && r.mailbox===MAILBOXES[i] && r.owner_id===originals[0].owner_id))) return null;
  owner=originals[0].owner_id;

  const owned=(table,fields)=>db.from('creative_os_'+table).select(fields).eq('owner_id',owner);
  const workspace=read(await owned('workspaces','document').single());
  const leads=workspace.document.leads;
  const added=leads.filter(l=>isTestContact(env,owner,l));
  const edits=leads.filter(l=>hasEdit(env,owner,l));
  const addresses=[...new Set([...recipients(env),...MAILBOXES,...added.map(l=>l.email)])];
  const [excluded,holds,settings,history]=await Promise.all([
    owned('suppressions','email,reason').in('email',addresses),
    owned('reply_holds','lead_id').limit(1000),
    owned('mailbox_settings','mailbox,enabled,daily_limit,last_error'),
    owned('outbox','id,lead_id,mailbox,recipient,subject,body,status,attempted_at,reviewed_at,fingerprint,original_id,inbox_checked_at')
      .in('recipient',addresses).gte('reviewed_at','2026-12-07T18:30:00Z').order('reviewed_at',{ascending:false}).limit(1000)
  ]).then(results=>results.map(read));
  if(holds.length>=1000 || history.length>=1000) throw Error('history_limit');
  const contacts=addresses.map(email=>{
    const initial=originals.find(r=>r.recipient===email);
    const id=initial?.lead_id || added.find(l=>l.email===email)?.id || 'internal-'+hash(owner+email).slice(0,24);
    const lead=workspace.document.leads.find(l=>l.id===id);
    const related=edits.filter(edit=>edit.email===email);
    const suppression=excluded.find(row=>row.email===email);
    let reason=suppression?.reason;
    if(!reason && holds.some(h=>h.lead_id===id || related.some(edit=>edit.id===h.lead_id)))reason='Replied';
    if(!reason && !lead)reason=workspace.document.internalTestsDecember2026?'Removed':'Awaiting setup';
    if(!reason && (lead.email!==email || lead.emailStage!=='Approved to send' || lead.sequencePaused ||
      ['Replied','Lost','Won','Call booked','Proposal','Skipped'].includes(lead.status) ||
      !lead.subject?.trim() || !lead.body?.trim() || /[\r\n]/.test(lead.subject) ||
      (initial && (lead.subject!==initial.subject || lead.body!==initial.source_body)) ||
      (!initial && lead.internalApproval!==hash(JSON.stringify([email,lead.subject,lead.body])))))reason='Review needed';
    return {email,id,reason,added:!!lead?.testSignature,initial:!!initial,sender:initial?.mailbox,subject:lead?.subject,body:lead?.body};
  });
  const known=new Set([...contacts,...edits].map(c=>c.id));
  return {owner,contacts,settings,edits,history:history.filter(row=>known.has(row.lead_id))};
}

function previewId(owner){
  const key=hash('internal-preview-december-2026:'+owner);
  return [key.slice(0,8),key.slice(8,12),'4'+key.slice(13,16),'8'+key.slice(17,20),key.slice(20,32)].join('-');
}

export async function savedPreview(db,owner){
  const row=read(await db.from('creative_os_assistant_messages').select('proposal,status')
    .eq('owner_id',owner).eq('id',previewId(owner)).maybeSingle());
  return row?.status==='complete' ? row.proposal : null;
}

export async function generatePreview(db,env,owner){
  const id=previewId(owner);
  const conversations=db.from('creative_os_assistant_conversations');
  const existing=read(await conversations.select('id').eq('id',id).eq('owner_id',owner).maybeSingle());
  if(existing)return;
  const key=await resolveConnection(db,owner,'anthropic',env,{optional:true});
  const claim=await db.from('creative_os_assistant_conversations').insert({
    id,owner_id:owner,provider:'anthropic',model:key.model,scope_type:'studio',scope_id:'',
    title:'Internal delivery check · December 2026'
  });
  if(claim.error?.code==='23505')return;
  read(claim);
  try{
    const response=await respondClaude([{role:'user',content:'Generate a draft for a real internal mailbox delivery check. Put a single natural English question in draft.body asking which inbox folder this test email reached. Maximum 120 characters. Include the words folder and email. No names, links, greeting, sign off, placeholders or extra text in the body. Use draft.subject Internal delivery check.'}],
      {ANTHROPIC_API_KEY:key.apiKey,ANTHROPIC_MODEL:key.model});
    const question=response.draft?.body?.trim();
    if(!question || !/^[a-zA-Z ,’‘“”"()-]{16,145}\?$/.test(question) ||
        !/folder|inbox/i.test(question) || !/deliver|test|message|email/i.test(question))
      throw Error('invalid_question');
    const proposal={subject:'Satavue internal delivery check',body:['Hi,',question,'Thanks,\nSagorika'].join('\n\n')};
    read(await db.from('creative_os_assistant_messages').insert({
      id,conversation_id:id,owner_id:owner,role:'assistant',status:'complete',proposal,
      content:proposal.subject+'\n\n'+proposal.body
    }));

  }catch(error){
    const reason=['invalid_question','provider_failed','warmup_storage'].includes(error.message)?error.message:'unavailable';
    console.info('Delivery draft failed',reason);
    read(await db.from('creative_os_assistant_messages').insert({id,conversation_id:id,owner_id:owner,role:'assistant',status:'failed',content:'Draft generation failed. Check the Claude connection.'}));
  }
}

export async function prepareTests(db,env,owner){
  const state=await campaign(db,env,owner);
  if(!state)return [];
  const pending=state.contacts.filter(c=>!c.initial && c.reason==='Awaiting setup');
  if(!pending.length)return [];
  await generatePreview(db,env,owner);
  const preview=await savedPreview(db,owner);
  if(!preview)throw Error('draft_unavailable');
  const source='Internal check · Claude';
  const {subject,body}=preview;
  return pending.map(({email,id})=>{
    const lead=normalizeLead({company:'Internal test · '+email,email,source,market:'Internal',emailStage:'Approved to send',subject,body},id);
    return {...lead,internalApproval:hash(JSON.stringify([email,subject,body]))};
  });
}

export function planFor(state,date){
  const limits=new Map(state.settings.map(s=>[s.mailbox,s]));
  const used=new Map();
  return schedule(date,state.contacts.filter(c=>!c.reason)).map(slot=>{
    const edit=state.edits?.find(item=>item.testSlot===slot.fingerprint && item.email===slot.recipient);
    if(!edit)return slot;
    if(edit.mailbox!==slot.mailbox || edit.sequencePaused || edit.emailStage!=='Approved to send')return null;
    return {...slot,lead_id:edit.id,subject:edit.subject,source_body:edit.body,edited:true};
  }).filter(slot=>{
    if(!slot)return false;
    const setting=limits.get(slot.mailbox);
    const count=used.get(slot.mailbox)||0;
    if(!setting?.enabled || count>=setting.daily_limit)return false;
    used.set(slot.mailbox,count+1);
    return true;
  });
}

export function dashboard(state,now){
  const today=localDate(now);
  const upcoming=[];
  const reserved=new Set(state.history.map(row=>row.fingerprint));
  for(let day=0;day<4;day++){
    const date=localDate(+now+day*dayMs);
    for(const row of planFor(state,date)){
      if(Date.parse(row.at)+900000<=+now || reserved.has(row.fingerprint))continue;
      const {at,mailbox,recipient,subject}=row;
      upcoming.push({at,mailbox,recipient,subject,body:row.source_body,key:row.fingerprint,edited:!!row.edited});
    }
  }
  const history=state.history.map(row=>{
    const contact=state.contacts.find(c=>c.email===row.recipient);
    return {key:row.fingerprint,body:redactFooter(row.body),mailbox:row.mailbox,recipient:row.recipient,subject:row.subject,
      at:row.attempted_at||row.reviewed_at,status:row.status,hold:contact?.reason,
      checked:row.inbox_checked_at};
  });
  return {today,upcoming,history,mailboxes:state.settings,contacts:state.contacts.map(({email,reason})=>({email,reason}))};
}
