// Follow-ups without per-item review: once a reviewed first email is sent, Claude writes the three
// follow-ups and they are enrolled on their own. Any reply, booking, opt-out or bounce still stops them,
// because claim_creative_os_followup checks all of that again before each send.
import {days,companyHold} from './sequences.mjs';
import {approvedItems} from './followups.mjs';
import {draftEvidence} from './draft-generator.mjs';
import {companyKey} from './pipeline.mjs';

const DAY=86400000,STEP=1800000;
const parts=(ms,zone)=>Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(ms).map(p=>[p.type,p.value]));
const localDate=(ms,zone)=>{const p=parts(ms,zone);return p.year+'-'+p.month+'-'+p.day;};
const inWindow=(ms,zone)=>{const p=parts(ms,zone);return !['Sat','Sun'].includes(p.weekday)&&+p.hour>=9&&+p.hour<17;};

// First free half-hour on each follow-up day: weekday 09:00-17:00 in the lead's zone, inside the
// [day, day+4) window the database enforces, 30 minutes from the mailbox's other sends, under the daily cap.
export function planSlots({sentAt,zone,busy=[],cap,now}){
  const taken=[...busy];
  return days.map(day=>{
    const start=Math.max(Date.parse(sentAt)+day*DAY,now+2*60000),end=Date.parse(sentAt)+(day+4)*DAY;
    for(let at=Math.ceil(start/STEP)*STEP;at<end;at+=STEP){
      if(!inWindow(at,zone)||taken.some(t=>Math.abs(t-at)<STEP))continue;
      if(taken.filter(t=>localDate(t,zone)===localDate(at,zone)).length>=cap)continue;
      taken.push(at);return {day,at:new Date(at).toISOString()};
    }
    throw Error('schedule_limit');
  });
}

const unwrap=r=>{if(r.error)throw Error('auto_enrol_storage');return r.data;};

// Enrols at most one sent first email per call. Returns what happened, for the worker log.
export async function autoEnrol({db,env,now,write,allowed}){
  const since=new Date(now-3*DAY).toISOString();
  const sent=unwrap(await db.from('creative_os_outbox').select('id,owner_id,lead_id,mailbox,recipient,attempted_at')
    .is('original_id',null).eq('status','sent').is('auto_enrol_at',null).gt('attempted_at',since).order('attempted_at').limit(1));
  const first=sent?.[0];
  if(!first)return {state:'idle'};
  // Mark first, so a failure never makes the worker draft the same follow-ups every minute.
  const marked=unwrap(await db.from('creative_os_outbox').update({auto_enrol_at:new Date(now).toISOString()}).eq('id',first.id).is('auto_enrol_at',null).select('id'));
  if(!marked?.length)return {state:'idle'};
  const skip=async reason=>{
    if(!['held','internal_only'].includes(reason))await db.from('creative_os_alerts').insert({owner_id:first.owner_id,kind:'mailbox',email:first.recipient,
      title:'Follow-ups not scheduled for '+first.recipient,body:'Reason: '+reason.replaceAll('_',' ')+'. Schedule them from Follow-ups if you still want them.'});
    return {state:'skipped',reason};
  };
  try{
    if(!allowed(first))return skip('internal_only');
    const existing=unwrap(await db.from('creative_os_outbox').select('id').eq('original_id',first.id).limit(1));
    if(existing.length)return {state:'idle'};
    const doc=unwrap(await db.from('creative_os_workspaces').select('document').eq('owner_id',first.owner_id).maybeSingle())?.document;
    const lead=doc?.leads?.find(l=>l.id===first.lead_id);
    if(!lead||lead.email?.trim().toLowerCase()!==first.recipient||lead.sequencePaused||companyHold(lead,doc.leads))return skip('held');
    const colleagues=doc.leads.filter(l=>companyKey(l)===companyKey(lead));
    const replies=unwrap(await db.from('creative_os_reply_holds').select('lead_id').eq('owner_id',first.owner_id).in('lead_id',colleagues.map(l=>l.id)).limit(1));
    const booked=unwrap(await db.from('creative_os_bookings').select('email').eq('owner_id',first.owner_id).eq('cancelled',false).in('email',colleagues.map(l=>l.email?.toLowerCase().trim()).filter(Boolean)).limit(1));
    if(replies.length||booked.length)return skip('held');
    const zone=unwrap(await db.from('creative_os_send_queue').select('timezone').eq('outbox_id',first.id).maybeSingle())?.timezone;
    if(!zone)return skip('no_time_zone');
    const cap=unwrap(await db.from('creative_os_mailbox_settings').select('daily_limit').eq('owner_id',first.owner_id).eq('mailbox',first.mailbox).maybeSingle())?.daily_limit;
    if(!cap)return skip('mailbox_paused');
    const queued=unwrap(await db.from('creative_os_send_queue').select('scheduled_at,state,creative_os_outbox!inner(mailbox)')
      .eq('creative_os_outbox.mailbox',first.mailbox).in('state',['scheduled','processing','sent']).gte('scheduled_at',first.attempted_at));
    const slots=planSlots({sentAt:first.attempted_at,zone,busy:queued.map(q=>Date.parse(q.scheduled_at)),cap,now});
    const evidence=draftEvidence(lead);
    const drafts=await Promise.all(days.map(step=>write(first.owner_id,evidence,doc,step)));
    const items=approvedItems(slots.map((s,i)=>({...s,body:drafts[i].body})),env);
    unwrap(await db.rpc('enrol_creative_os_sequence',{p_owner:first.owner_id,p_id:first.id,p_zone:zone,p_items:items}));
    return {state:'enrolled',id:first.id};
  }catch(e){return skip(/^[a-z_]+$/.test(e.message)?e.message:'drafting_failed');}
}
