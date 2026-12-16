import {buildReview} from './warmup-review.mjs';
import {campaign,dashboard,prepareTests,recipients,savedPreview} from './warmup.mjs';
import {internalCheck} from './internal-checks.mjs';
import {domainHealth,REPLY_TYPES} from './intelligence.mjs';
import {latestReply,sortReply,recordReply,replyLabel} from './replies.mjs';
import {autoEnrol} from './auto-followups.mjs';
import {answerReply,writeAnswer} from './answers.mjs';
import {publicFeed} from './public-posts.mjs';
import {findMarketing,researchBrief} from './research.mjs';
import {approvedItems,threadHeaders} from './followups.mjs';

import {companyKey} from './pipeline.mjs';
import {providerStatus} from './ai-connections.mjs';
import {claudeDraft} from './claude-drafts.mjs';
import {companyHold,sequenceRows} from './sequences.mjs';
import {serverDb,json,requireOwner} from './http-server.mjs';
import {recordScan,screenOwner} from './leads-server.mjs';
import {OAuth2Client} from 'google-auth-library';
import {timingSafeEqual,createHash} from 'node:crypto';
import {MAILBOXES,settings,unseal} from './gmail-server.mjs';
import {mimeMessage,emailAddress} from './outreach-server.mjs';
import {draftEvidence,generateDraft} from './draft-generator.mjs';
export function allowedScheduledRecipient(env,message){
 if(env.AUTOMATED_SENDING_ENABLED!=='internal')return env.AUTOMATED_SENDING_ENABLED==='true';
 const email=message?.recipient?.trim().toLowerCase();
 return !!email && MAILBOXES.includes(message.mailbox) && email!==message.mailbox &&
  (MAILBOXES.includes(email)|| (env.INTERNAL_RECIPIENTS||'').toLowerCase().split(',').map(x=>x.trim()).includes(email) || recipients(env).includes(email));
}
function schedulerOn(env){return ['internal','true'].includes(env.AUTOMATED_SENDING_ENABLED);}
export const READ_SCOPE='https://www.googleapis.com/auth/gmail.readonly';
function check(result){if(result.error){const code=String(result.error.message||'');const known=['sequence_changed','company_hold','review_missing','review_expired','invalid_schedule','invalid_timezone','outside_window','recipient_suppressed','reply_permission_required','initial_contact_only','contact_already_queued','schedule_spacing','schedule_limit','already_attempted','not_due','schedule_missed','mailbox_paused','reply_check_required','daily_limit','spacing_limit','draft_changed','lead_not_approved','mailbox_disconnected'].find(k=>code.includes(k));throw Error(known||'queue_storage_unavailable');}return result.data;}
const messages={review_missing:'Review a saved draft first.',review_expired:'Review this draft again before scheduling.',invalid_schedule:'Choose a time between two minutes and 30 days from now.',invalid_timezone:'Choose a valid IANA timezone.',outside_window:'Use Monday–Friday, 09:00–17:00 in the displayed timezone.',recipient_suppressed:'This recipient is on do-not-contact.',reply_permission_required:'Enable reply checks for this mailbox in Mailboxes first.',initial_contact_only:'This contact already has an attempted email. Follow-up automation is not enabled.',contact_already_queued:'This contact already has a queued or attempted initial email.',schedule_spacing:'Leave at least 30 minutes between this mailbox’s scheduled messages.',schedule_limit:'This day already has the mailbox’s allowed number of scheduled emails.',queue_storage_unavailable:'Queue storage is unavailable. Apply the scheduler migration and check server access.',mailbox_disconnected:'Reconnect the outreach mailbox.',draft_changed:'The saved draft changed. Review it again.',lead_not_approved:'Set the saved email stage to Approved to send before reviewing.',already_attempted:'This item has already been claimed. Check history before another action.',not_due:'This message is not due yet.',schedule_missed:'The scheduled window was missed. Review and schedule again.',mailbox_paused:'This mailbox is paused.',reply_check_required:'A fresh reply check is required.',daily_limit:'The rolling daily allowance is reached.',spacing_limit:'The mailbox is waiting for its next sending slot.'};
function secretMatches(value,expected){if(typeof value!=='string'||typeof expected!=='string'||expected.length<32)return false;const h=s=>createHash('sha256').update(s).digest();return timingSafeEqual(h(value),h(expected));}
async function authorize(connection,env){const oauth=new OAuth2Client(env.GOOGLE_CLIENT_ID,env.GOOGLE_CLIENT_SECRET);oauth.setCredentials({refresh_token:unseal(connection.refresh_token,settings(env).key,connection.owner_id,connection.email)});const {token}=await oauth.getAccessToken();if(!token)throw Error('mailbox_disconnected');return token;}
async function gmail(token,path){const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});if(!r.ok){
 const detail=await r.json().catch(()=>null);
 const reason=detail?.error?.errors?.[0]?.reason;
 console.info('Gmail read status',r.status,/^[a-zA-Z]{1,48}$/.test(reason)?reason:'unknown');
 throw Error('inbox_check_failed');
}return r.json();}
function deliveryReports(payload){const reports=[];function walk(p){if((p.mimeType||'').toLowerCase()==='message/delivery-status'&&p.body?.data)reports.push(Buffer.from(p.body.data,'base64url').toString('utf8'));for(const part of p.parts||[])walk(part);}walk(payload||{});return reports;}
export function bounceForRecipient(payload,recipient){
 for(const text of deliveryReports(payload))for(const block of text.split(/\r?\n\r?\n/)){
  const address=block.match(/(?:Final|Original)-Recipient:\s*[^;\r\n]+;\s*([^\s<>]+)/i)?.[1]?.toLowerCase();
  if(address!==recipient.toLowerCase())continue;
  const status=block.match(/^Status:\s*([245])\.\d+\.\d+/im)?.[1];if(status==='5')return 'hard_bounce';if(status==='4')return 'delivery_delayed';
 }
 return null;
}
export async function inspectRecipient(token,row){
 const recipient=emailAddress(row.recipient),since=Math.floor(Date.parse(row.approved_at)/1000);
 if(!Number.isFinite(since))throw Error('inbox_check_failed');
 const reply=await gmail(token,'messages?'+new URLSearchParams({q:`in:anywhere from:(${recipient}) after:${since}`,maxResults:'1',fields:'messages/id,resultSizeEstimate'}));
 if(reply.messages?.length)return 'replied';
 const bounces=await gmail(token,'messages?'+new URLSearchParams({q:`in:anywhere (from:mailer-daemon OR from:postmaster) "${recipient}" newer_than:30d`,maxResults:'10',fields:'messages/id,nextPageToken,resultSizeEstimate'}));
 if(bounces.nextPageToken)throw Error('inbox_check_incomplete');
 for(const item of bounces.messages||[]){const message=await gmail(token,'messages/'+encodeURIComponent(item.id)+'?format=full');const result=bounceForRecipient(message.payload,recipient);if(result)return result;if(!deliveryReports(message.payload).length)throw Error('bounce_needs_review');}
 return 'clear';
}
async function submit(token,row){const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({raw:mimeMessage(row),threadId:row.threadId}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('send_unknown');const value=await r.json();if(typeof value.id!=='string'||!value.id)throw Error('send_unknown');return value.id;}
export function createQueueHandler({env=process.env,makeDb=serverDb,getToken=authorize,inspect=inspectRecipient,deliver=submit,draft=generateDraft,classify=sortReply,writeFollowup=claudeDraft,writeAnswerFn=writeAnswer,now=()=>new Date()}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');
  let config;
  try {
   const independent=['discovery-evening','signals','brief','enrich','discover','discovery-tick','drafting-status','history'].includes(req.query?.action) || (req.query?.action==='draft' && !req.body?.step);
   if(independent){
    const url=new URL(env.APP_URL);
    if(url.protocol!=='https:' || url.origin!==env.APP_URL || !env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY)throw Error('setup_required');
    config={origin:url.origin};
   }else config=settings(env);
  } catch {return json(res,503,{error:'Server setup is incomplete.'});}
  const action=req.query?.action==='discovery-evening'?'discovery-tick':req.query?.action;if(!['warmup-review','warmup','warmup-setup','status','history','drafting-status','draft','slot','schedule','settings','reply-review','domain-health','discovery-evening','signals','brief','enrich','cancel','enrol','tick','reply-tick','discover','discovery-tick','replies','alerts','reply-type','alerts-read'].includes(action))return json(res,404,{error:'Not found.'});
  const daily=action==='discovery-tick' && req.method==='GET';
  if(!daily && req.method!==(['status','history','drafting-status','replies','alerts'].includes(action)?'GET':'POST'))return json(res,405,{error:'Method not allowed.'});
  const db=makeDb(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
  try{
   if(action==='reply-tick'){
    if(!workerAuthorized(req.headers.authorization,env))return json(res,401,{error:'Unauthorized.'});
    const original=check(await db.rpc('next_creative_os_reply_check'));
    if(!original)return json(res,200,{state:'idle'});
    const connection=check(await db.from('creative_os_gmail_connections').select('*').eq('owner_id',original.owner_id).eq('email',original.mailbox).single());
    if(!connection.scopes.includes(READ_SCOPE)) throw Error('reply_permission_required');
    const token=await getToken(connection,env);
    const result=await inspect(token,{...original,approved_at:original.attempted_at});
    if(result==='replied'){
     check(await db.from('creative_os_reply_holds').upsert({owner_id:original.owner_id,lead_id:original.lead_id},{onConflict:'owner_id,lead_id'}));
     // Sorting never undoes the hold: a failure leaves the reply unsorted for the owner to check.
     try{
      const reply=await latestReply(gmail,token,original);
      const category=await recordReply(db,{owner:original.owner_id,lead:original.lead_id,recipient:original.recipient,reply,sorted:await classify(db,original.owner_id,env,reply.snippet)});
      const answer=await answerReply({db,env,token,original,reply,category,now:now().getTime(),deliver,allowed:m=>allowedScheduledRecipient(env,m),write:writeAnswerFn});
      if(answer.state!=='none')console.info('reply_answer',answer.state,answer.reason||'');
     }catch(e){console.error('reply_sort',e.message);}
    }
    if(result==='hard_bounce')check(await db.rpc('suppress_creative_os_contact',{p_owner:original.owner_id,p_email:original.recipient,p_reason:'Bounced'}));
    return json(res,200,{state:result});
   }
   if(action==='discovery-tick'){
    const key=daily?env.CRON_SECRET:env.QUEUE_WORKER_SECRET;
    if(!key || key.length<32 || !secretMatches(req.headers.authorization,'Bearer '+key))return json(res,401,{error:'Unauthorized.'});
    if(!daily)return json(res,200,{state:'disabled'});
    const signals=await publicFeed(db,true,true);
    let stored=null;
    if(signals.fresh){try{stored=await recordScan(db,signals.fresh);}catch(e){console.error('signal_storage',e.message);}}
    let screened=0;
    if(stored){try{const owners=check(await db.from('creative_os_workspaces').select('owner_id').limit(25))||[];for(const {owner_id} of owners){try{screened+=(await screenOwner(db,owner_id,env,now().getTime())).screened;}catch(e){if(e.message!=='not_configured')console.error('screening',e.message);}}}catch(e){console.error('screening',e.message);}}
    return json(res,200,{completed:0,failed:0,feeds:signals.available||0,run:signals.history?.[0],stored,screened});
   }
   if(action==='tick'){
    if(!workerAuthorized(req.headers.authorization,env))return json(res,401,{error:'Unauthorized.'});
    check(await db.from('creative_os_worker_heartbeat').upsert({id:true,checked_at:now().toISOString()},{onConflict:'id'}));
    if(!schedulerOn(env)||env.REVIEWED_SENDING_ENABLED!=='true'||!env.OUTREACH_POSTAL_ADDRESS?.trim())return json(res,200,{state:'disabled'});
    check(await db.rpc('expire_creative_os_queue'));
    const q=check(await db.rpc('next_creative_os_scheduled'));
    if(!q){
     // Follow-ups need no review: enrol one sent first email per idle tick.
     if(env.FOLLOWUP_SENDING_ENABLED==='true'){
      const enrol=await autoEnrol({db,env,now:now().getTime(),allowed:m=>allowedScheduledRecipient(env,m),write:(owner,evidence,doc,step)=>writeFollowup(db,owner,env,evidence,doc,step)});
      if(enrol.state!=='idle'){console.info('auto_enrol',enrol.state,enrol.reason||'');return json(res,200,{state:'auto_'+enrol.state,reason:enrol.reason});}
     }
     const state=await internalCheck({db,env,now:now(),inspect,getToken,deliver,allowed:allowedScheduledRecipient});
     if(state!=='idle')console.info('internal_delivery_check',state);
     return json(res,200,{state});
    }
    const update=async(state,reason)=>check(await db.from('creative_os_send_queue').update({state,reason,updated_at:now().toISOString()}).eq('outbox_id',q.outbox_id).eq('owner_id',q.owner_id).eq('state','scheduled'));
    if(!allowedScheduledRecipient(env,q.message)){await update('blocked','outside_internal_list');return json(res,200,{state:'blocked'});}
    if(Date.parse(q.scheduled_at)<now().getTime()-900000){await update('missed','schedule_missed');return json(res,200,{state:'missed'});}
    const connection=check(await db.from('creative_os_gmail_connections').select('*').eq('owner_id',q.owner_id).eq('email',q.message.mailbox).maybeSingle());
    if(!connection?.scopes?.includes(READ_SCOPE)){await update('blocked','reply_permission_required');return json(res,200,{state:'blocked'});}
    const footerToken=q.message.body.match(/\?token=([a-f0-9]{64})$/)?.[1];
    const footer='\n—\nSatavue\n'+env.OUTREACH_POSTAL_ADDRESS.trim()+'\nStop outreach emails: '+config.origin+'/api/outreach/unsubscribe?token='+footerToken;
    if(!footerToken||!q.message.body.endsWith(footer)){await update('blocked','sender_footer_changed');return json(res,200,{state:'blocked'});}
    let token,result,thread;
    if(q.message.original_id && env.FOLLOWUP_SENDING_ENABLED!=='true'){
     await update('blocked','followup_disabled');
     return json(res,200,{state:'blocked'});
    }
    try{token=await getToken(connection,env);result=await inspect(token,{...q.message,approved_at:q.message.initial_at||q.approved_at});
     if(result==='clear' && q.message.original_id){
      thread=await threadHeaders(db,q,token,gmail);
      if(thread.reply)result='replied';
     }}catch{
     check(await db.from('creative_os_mailbox_settings').update({enabled:false,last_error:'Reply or bounce check failed. Inspect Gmail, then resume explicitly.',last_run_at:now().toISOString()}).eq('owner_id',q.owner_id).eq('mailbox',q.message.mailbox));
     return json(res,200,{state:'paused',reason:'inbox_check_failed'});
    }
    if(result!=='clear'){
     if(result==='hard_bounce')check(await db.rpc('suppress_creative_os_contact',{p_owner:q.owner_id,p_email:q.message.recipient,p_reason:'Bounced'}));
     await update(result==='replied'?'replied':'blocked',result);return json(res,200,{state:result});
    }
    check(await db.from('creative_os_send_queue').update({checked_at:now().toISOString()}).eq('outbox_id',q.outbox_id).eq('state','scheduled'));
    let claimed;try{claimed=check(await db.rpc(q.message.original_id?'claim_creative_os_followup':'claim_creative_os_scheduled',{p_owner:q.owner_id,p_id:q.outbox_id}));}catch(e){
     if(['spacing_limit','daily_limit','mailbox_paused','already_attempted'].includes(e.message))return json(res,200,{state:'held',reason:e.message});
     await update(e.message==='schedule_missed'?'missed':'blocked',e.message);return json(res,200,{state:'blocked',reason:e.message});
    }
    let providerId;try{if(!allowedScheduledRecipient(env,claimed))throw Error('outside_internal_list');providerId=await deliver(token,thread?{...claimed,...thread}:claimed);}catch{
     // A possibly submitted send is never automatically replayed.
     await db.from('creative_os_outbox').update({status:'unknown',finished_at:now().toISOString()}).eq('id',claimed.id).eq('status','sending');
     await db.from('creative_os_send_queue').update({state:'unknown',reason:'Check Gmail Sent before any further action.',updated_at:now().toISOString()}).eq('outbox_id',claimed.id).eq('state','processing');
     await db.from('creative_os_mailbox_settings').update({enabled:false,last_error:'Send result uncertain. Check Gmail Sent before resuming.',last_run_at:now().toISOString()}).eq('owner_id',q.owner_id).eq('mailbox',q.message.mailbox);
     return json(res,202,{state:'unknown'});
    }
    try{check(await db.from('creative_os_outbox').update({status:'sent',provider_id:providerId,finished_at:now().toISOString()}).eq('id',claimed.id).eq('status','sending'));check(await db.from('creative_os_send_queue').update({state:'sent',updated_at:now().toISOString()}).eq('outbox_id',claimed.id).eq('state','processing'));}catch{await db.from('creative_os_mailbox_settings').update({enabled:false,last_error:'Gmail accepted a send but recording failed. Check Gmail Sent before resuming.',last_run_at:now().toISOString()}).eq('owner_id',q.owner_id).eq('mailbox',q.message.mailbox);return json(res,202,{state:'unknown',message:'Provider accepted; recording failed. Check Gmail Sent. No automatic retry.'});}
    return json(res,200,{state:'sent',message:'Accepted by Gmail; delivery is not confirmed.'});
   }
   if(req.method==='POST'&&req.headers.origin!==config.origin)return json(res,403,{error:'Open this action from Creative OS.'});
   const owner=await requireOwner(req,res,db);if(!owner)return;
   if(action==='warmup-setup'){
    if(now()>=new Date('2026-12-31T11:30:00Z'))return json(res,200,{leads:[]});
    return json(res,200,{leads:await prepareTests(db,env,owner)});
   }
   if(action==='warmup-review'){
    const input=req.body;
    if(input?.confirmed!==true || !['add','edit'].includes(input.mode))
      return json(res,400,{error:'Confirm the internal recipient and message first.'});
    const state=await campaign(db,env,owner);
    if(!state || now()>=new Date('2026-12-31T11:30:00Z'))
      return json(res,409,{error:'Internal checks are unavailable.'});
    const slot=dashboard(state,now()).upcoming.find(row=>row.key===input.key);
    if(input.mode==='edit' && (!slot || slot.mailbox!==input.mailbox || slot.at!==input.at ||
       Date.parse(slot.at)<=+now()+120000 || slot.subject!==input.beforeSubject || slot.body!==input.beforeBody))
      return json(res,409,{error:'This check is due or has changed. Refresh the schedule.'});
    let lead;
    try{
      lead=buildReview(env,owner,input,input.mode==='edit'?{...slot,fingerprint:slot.key}:null);
    }catch{return json(res,400,{error:'Check the recipient, subject and message.'});}
    if(input.mode==='add' && (state.contacts.length>=30 || state.contacts.some(c=>c.email===lead.email)))
      return json(res,409,{error:'This address is already listed or the 30-contact limit is reached.'});
    const blocked=check(await db.from('creative_os_suppressions').select('email').eq('owner_id',owner).eq('email',lead.email).maybeSingle());
    if(blocked)return json(res,409,{error:'This recipient is on the do-not-contact list.'});
    if(input.mode==='add')lead.internalApproval=createHash('sha256').update(JSON.stringify([lead.email,lead.subject,lead.body])).digest('hex');
    return json(res,200,{lead});
   }
   if(action==='warmup'){
    const state=await campaign(db,env,owner);
    if(!state)return json(res,409,{error:'Internal checks are unavailable for this workspace.'});
    return json(res,200,{...dashboard(state,now()),preview:await savedPreview(db,owner),address:env.OUTREACH_POSTAL_ADDRESS?.trim(),followups:env.FOLLOWUP_SENDING_ENABLED==='true' && schedulerOn(env) && env.REVIEWED_SENDING_ENABLED==='true'});
   }
   if(action==='domain-health'){
    const domains=[...new Set(MAILBOXES.map(address=>address.split('@')[1]))];
    return json(res,200,{domains:await Promise.all(domains.map(domain=>domainHealth(domain)))});
   }
   if(action==='reply-review'){
    const row=check(await db.from('creative_os_outbox').select('mailbox,recipient,attempted_at,provider_id')
      .eq('owner_id',owner).eq('id',req.body?.id).eq('status','sent').maybeSingle());
    if(!row?.provider_id||!MAILBOXES.includes(row.mailbox))return json(res,404,{error:'Sent thread unavailable.'});
    const connection=check(await db.from('creative_os_gmail_connections').select('*').eq('owner_id',owner).eq('email',row.mailbox).maybeSingle());
    if(!connection?.scopes?.includes(READ_SCOPE))return json(res,403,{error:'Enable reply checks in Mailboxes.'});
    const reply=await latestReply(gmail,await getToken(connection,env),row);
    return json(res,200,{category:reply.at?replyLabel((await classify(db,owner,env,reply.snippet)).category):'No matching reply in this thread',thread:reply.threadId,mailbox:row.mailbox});
   }
   if(action==='replies')return json(res,200,{replies:check(await db.from('creative_os_reply_holds').select('lead_id,category,classified_by,snippet,replied_at,corrected_at,recorded_at').eq('owner_id',owner).order('recorded_at',{ascending:false}).limit(200))});
   if(action==='alerts')return json(res,200,{alerts:check(await db.from('creative_os_alerts').select('id,kind,lead_id,email,title,body,created_at,read_at').eq('owner_id',owner).order('created_at',{ascending:false}).limit(50))});
   if(action==='alerts-read'){check(await db.from('creative_os_alerts').update({read_at:now().toISOString()}).eq('owner_id',owner).is('read_at',null));return json(res,200,{read:true});}
   if(action==='reply-type'){
    const {leadId,category}=req.body||{};
    if(typeof leadId!=='string'||!REPLY_TYPES.includes(category))return json(res,400,{error:'Choose a reply type.'});
    const saved=check(await db.from('creative_os_reply_holds').update({category,classified_by:'owner',corrected_at:now().toISOString()}).eq('owner_id',owner).eq('lead_id',leadId).select('lead_id'));
    if(!saved.length)return json(res,404,{error:'No reply is recorded for this lead.'});
    if(category==='opt_out'){
     const workspace=check(await db.from('creative_os_workspaces').select('document').eq('owner_id',owner).maybeSingle());
     const email=workspace?.document?.leads?.find(l=>l.id===leadId)?.email?.trim().toLowerCase();
     if(email)check(await db.rpc('suppress_creative_os_contact',{p_owner:owner,p_email:email,p_reason:'Unsubscribed'}));
    }
    return json(res,200,{category});
   }
   if(action==='signals')return json(res,200,await publicFeed(db,req.body?.refresh===true));
   if(action==='enrich'||action==='brief'){
    const workspace=check(await db.from('creative_os_workspaces').select('document').eq('owner_id',owner).maybeSingle());
    const lead=workspace?.document?.leads.find(item=>item.id===req.body?.leadId);
    if(!lead || lead.id.startsWith('sample-')) throw Error('lead_missing');
    if(action==='enrich')return json(res,200,{people:await findMarketing(lead,env)});
    return json(res,200,{brief:await researchBrief(db,owner,env,workspace.document,lead,req.body.meeting===true,req.body?.mode)});
   }
   if(action==='discover') return json(res,410,{error:'Company directory retired.'});
   async function history(){
    const rows=check(await db.from('creative_os_outbox').select('id,lead_id,recipient,mailbox,subject,status,attempted_at').eq('owner_id',owner).in('status',['sent','unknown','sending']).order('attempted_at',{ascending:false}).limit(1000));
    if(rows.length>=1000) throw Error('history_limit');
    return rows;
   }
   if(action==='enrol'){
    if(req.body?.confirmed!==true || !schedulerOn(env)||env.REVIEWED_SENDING_ENABLED!=='true'||env.FOLLOWUP_SENDING_ENABLED!=='true')throw Error('scheduler_not_configured');
    if(env.AUTOMATED_SENDING_ENABLED==='internal'){
     const initial=check(await db.from('creative_os_outbox').select('mailbox,recipient').eq('id',req.body.id).eq('owner_id',owner).maybeSingle());
     if(!allowedScheduledRecipient(env,initial))return json(res,403,{error:'Follow-ups are limited to approved internal recipients.'});
    }
    const items=approvedItems(req.body.items,env);
    check(await db.rpc('enrol_creative_os_sequence',{p_owner:owner,p_id:req.body.id,p_zone:req.body.zone,p_items:items}));
    return json(res,200,{scheduled:true});
   }
   if(action==='history'){
    const replies=check(await db.from('creative_os_reply_holds').select('lead_id').eq('owner_id',owner));
    const plans=check(await db.from('creative_os_outbox').select('original_id,sequence_day,creative_os_send_queue(state,scheduled_at)').eq('owner_id',owner).not('original_id','is',null));
    return json(res,200,{plans,footer:env.OUTREACH_POSTAL_ADDRESS?.trim(),enabled:env.FOLLOWUP_SENDING_ENABLED==='true'&&schedulerOn(env)&&env.REVIEWED_SENDING_ENABLED==='true',history:await history(),replies:replies.map(r=>r.lead_id)});
   }
   if(action==='drafting-status'){
    const providers=[];
    try {
     const status=await providerStatus(db,owner,env,{optional:true});
     if(status.some(p=>p.provider==='anthropic' && p.connected && p.model)) providers.push('anthropic');
    } catch { /* Legacy server-only drafting works without the provider table. */ }
    if(env.OPENAI_API_KEY&&env.OUTREACH_DRAFT_MODEL) providers.push('openai');
    return json(res,200,{providers,draftingConfigured:providers.length>0});
   }
   if(action==='status'){
    const queue=check(await db.from('creative_os_send_queue').select('*,message:creative_os_outbox(id,lead_id,mailbox,recipient,subject,status)').eq('owner_id',owner).order('scheduled_at',{ascending:false}).limit(100));
    const mailboxes=check(await db.from('creative_os_mailbox_settings').select('mailbox,enabled,daily_limit,last_run_at,last_error').eq('owner_id',owner));
    const heartbeat=check(await db.from('creative_os_worker_heartbeat').select('checked_at').eq('id',true).maybeSingle());
    return json(res,200,{queue,mailboxes,workerLastSeen:heartbeat?.checked_at||null,draftingConfigured:!!(env.OPENAI_API_KEY&&env.OUTREACH_DRAFT_MODEL),internalChecks:!!env.INTERNAL_CHECK_IDS && schedulerOn(env) && now()<new Date('2026-12-31T11:30:00Z'),internalOnly:env.AUTOMATED_SENDING_ENABLED==='internal',schedulerEnabled:schedulerOn(env)&&env.REVIEWED_SENDING_ENABLED==='true'&&!!env.OUTREACH_POSTAL_ADDRESS?.trim()&&workerConfigured(env)});
   }
   if(action==='slot'){const at=check(await db.rpc('plan_creative_os_slot',{p_owner:owner,p_mailbox:req.body?.mailbox,p_zone:req.body?.timezone}));return json(res,200,{at});}
   if(action==='settings'){
    const {mailbox,enabled,dailyLimit}=req.body||{};if(!MAILBOXES.includes(mailbox)||typeof enabled!=='boolean'||!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>15)return json(res,400,{error:'Choose an outreach mailbox and a daily allowance from 1 to 15.'});
    if(enabled){const heartbeat=check(await db.from('creative_os_worker_heartbeat').select('checked_at').eq('id',true).maybeSingle());if(!heartbeat?.checked_at||Date.parse(heartbeat.checked_at)<now().getTime()-300000)throw Error('worker_not_running');if(!schedulerOn(env)||env.REVIEWED_SENDING_ENABLED!=='true'||!env.OUTREACH_POSTAL_ADDRESS?.trim()||!workerConfigured(env))throw Error('scheduler_not_configured');const c=check(await db.from('creative_os_gmail_connections').select('scopes').eq('owner_id',owner).eq('email',mailbox).maybeSingle());if(!c?.scopes?.includes(READ_SCOPE))throw Error('reply_permission_required');}
    check(await db.from('creative_os_mailbox_settings').upsert({owner_id:owner,mailbox,enabled,daily_limit:dailyLimit,...(enabled?{last_error:null}:{})},{onConflict:'owner_id,mailbox'}));return json(res,200,{saved:true});
   }
   if(action==='cancel'){check(await db.from('creative_os_send_queue').update({state:'cancelled',reason:'Cancelled by owner.',updated_at:now().toISOString()}).eq('owner_id',owner).eq('outbox_id',req.body?.id).eq('state','scheduled'));return json(res,200,{cancelled:true,message:'Pending item cancelled. An already claimed send may finish.'});}
   if(action==='draft'){
    const workspace=check(await db.from('creative_os_workspaces').select('document').eq('owner_id',owner).maybeSingle());const lead=workspace?.document?.leads?.find(l=>l.id===req.body?.leadId);if(!lead)throw Error('lead_missing');
    const evidence=draftEvidence(lead);
    if(companyHold(lead,workspace.document.leads)) throw Error('company_hold');
    const step=req.body.step??0;
    if(step){
     const row=sequenceRows(workspace.document.leads,await history(),now().getTime()).find(r=>r.lead.id===lead.id);
     if(!row || row.reason || (req.body.plan===true?row.step!==3:row.step!==step || row.state!=='Due') || req.body.provider!=='anthropic') throw Error('sequence_changed');
     const colleagues=workspace.document.leads.filter(l=>companyKey(l)===companyKey(lead));
     const bookings=check(await db.from('creative_os_bookings').select('email').eq('owner_id',owner).eq('cancelled',false).in('email',colleagues.map(l=>l.email?.toLowerCase().trim()).filter(Boolean)).limit(1));
     const replies=check(await db.from('creative_os_reply_holds').select('lead_id').eq('owner_id',owner).in('lead_id',colleagues.map(l=>l.id)).limit(1));
     if(bookings.length || replies.length) throw Error('company_hold');
     const suppressed=check(await db.from('creative_os_suppressions').select('email').eq('owner_id',owner).eq('email',row.first.recipient).maybeSingle());
     if(suppressed) throw Error('recipient_suppressed');
     const connection=check(await db.from('creative_os_gmail_connections').select('*').eq('owner_id',owner).eq('email',row.first.mailbox).maybeSingle());
     if(!connection?.scopes?.includes(READ_SCOPE)) throw Error('reply_permission_required');
     const result=await inspect(await getToken(connection,env),{...row.first,approved_at:row.first.attempted_at});
     if(result==='replied'){
      check(await db.from('creative_os_reply_holds').upsert({owner_id:owner,lead_id:lead.id},{onConflict:'owner_id,lead_id'}));
     }
     if(result==='hard_bounce')check(await db.rpc('suppress_creative_os_contact',{p_owner:owner,p_email:row.first.recipient,p_reason:'Bounced'}));
     if(result!=='clear') throw Error('inbox_hold');
    }
    const generated=req.body.provider==='anthropic'
      ?await claudeDraft(db,owner,env,evidence,workspace.document,step)
      :await draft(evidence,env);return json(res,200,{draft:generated,leadId:lead.id,baseSubject:lead.subject||'',baseBody:lead.body||'',baseResearch:JSON.stringify(evidence)});
   }
   if(req.body?.confirmed!==true)return json(res,400,{error:'Review the exact email and confirm scheduling first.'});
   if(env.REVIEWED_SENDING_ENABLED!=='true')throw Error('sending_disabled');
   if(env.AUTOMATED_SENDING_ENABLED==='internal'){
    const message=check(await db.from('creative_os_outbox').select('recipient,mailbox').eq('owner_id',owner).eq('id',req.body.id).maybeSingle());
    if(!allowedScheduledRecipient(env,message))return json(res,403,{error:'Scheduling is limited to approved internal addresses.'});
   }
   check(await db.rpc('schedule_creative_os_send',{p_owner:owner,p_id:req.body.id,p_at:req.body.at,p_zone:req.body.timezone}));return json(res,200,{scheduled:true,message:'Approved snapshot scheduled. Dispatch also requires an enabled mailbox, an active worker and a fresh inbox check.'});
  }catch(e){const known=messages[e.message]||({hunter_setup:'Configure HUNTER_API_KEY on the server.',hunter_error:'Check Hunter API access and credits.',website_required:'Save a valid company website first.',discovery_storage:'Apply the discovery migration first.',discovery_conflict:'Another search completed. Refresh the list.',company_hold:'Outreach paused for this company or contact.',history_limit:'Send history exceeds 999 entries. Sequence review paused to avoid incomplete history.',sequence_changed:'Refresh the sequence before drafting.',inbox_hold:'Gmail found a reply or delivery issue. Review the conversation.',not_configured:'Connect Claude in App bridges.',provider_failed:'Claude could not generate the draft. Check the connection and usage limits.', worker_not_running:'No recent scheduler check was observed. Start or repair the cloud scheduler first.',scheduler_not_configured:'The owner must configure the scheduler before enabling this mailbox.',lead_missing:'Choose a saved lead.',sending_disabled:'Reviewed sending is not enabled.'})[e.message];return json(res,409,{error:known||(action==='draft'&&/^(Add research|Choose a saved|Draft generation needs|Draft generation failed|The draft was|The drafting service)/.test(e.message)?e.message:'This action failed. No automatic resend was started.')});}
 };
}


function workerConfigured(env){
  return env.QUEUE_WORKER_SHA256 ? /^[a-f0-9]{64}$/.test(env.QUEUE_WORKER_SHA256) : (env.QUEUE_WORKER_SECRET?.length||0)>=32;
}

export function workerAuthorized(header,env){
  if(!workerConfigured(env)||typeof header!=='string'||!header.startsWith('Bearer '))return false;
  if(!env.QUEUE_WORKER_SHA256)return secretMatches(header,'Bearer '+env.QUEUE_WORKER_SECRET);
  const digest=createHash('sha256').update(header.slice(7)).digest();
  return timingSafeEqual(digest,Buffer.from(env.QUEUE_WORKER_SHA256,'hex'));
}
