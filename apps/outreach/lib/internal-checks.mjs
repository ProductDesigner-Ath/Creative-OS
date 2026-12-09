import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {MAILBOXES,REPLY_SCOPE} from './gmail-server.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const start = '2026-12-09';
const end = '2026-12-28';

export function checkSlot(now) {
  const ist = new Date(now.getTime() + 330 * 60000);
  const date = ist.toISOString().slice(0,10);
  const minute = ist.getUTCHours()*60 + ist.getUTCMinutes();
  if(date < start || date > end || minute < 870 || minute >= 930) return null;
  const index = minute % 2;
  return {date,index,mailbox:MAILBOXES[index]};
}

function data(result) {
  if(result.error) throw Error('internal_check_storage');
  return result.data;
}

export async function internalCheck({db,env,now,inspect,getToken,deliver,allowed}) {
  const slot = checkSlot(now);
  if(!slot || env.AUTOMATED_SENDING_ENABLED !== 'internal' || !env.INTERNAL_CHECK_IDS) return 'idle';
  const {mailbox,index,date} = slot;
  const providerId = env.INTERNAL_CHECK_IDS.split(',')[index];
  if(!providerId) return 'idle';
  const original = data(await db.from('creative_os_outbox').select('*')
    .eq('provider_id',providerId).eq('mailbox',mailbox).eq('status','sent').maybeSingle());
  if(!original || !allowed(env,original) || MAILBOXES.includes(original.recipient)) return 'idle';
  const {owner_id,recipient,lead_id,subject,source_body} = original;
  const owned = table => db.from(table).select('*').eq('owner_id',owner_id);
  const settings = async()=>data(await owned('creative_os_mailbox_settings').eq('mailbox',mailbox).maybeSingle());
  const current = await settings();
  if(!current?.enabled) {
    const reason = current?.last_error || '';
    const category = ['Internal check stopped','Internal check held','Internal inbox check failed','Internal recipient excluded','Check Gmail Sent','Reconnect Gmail'].find(prefix=>reason.startsWith(prefix));
    if(category==='Internal inbox check failed' && date===start && now.getUTCMinutes()<32){
      const connection=data(await owned('creative_os_gmail_connections').eq('email',mailbox).maybeSingle());
      let stage='authorization';
      try {
        const token=await getToken(connection,env);
        stage='read';
        const result=await inspect(token,{...original,approved_at:original.attempted_at});
        console.info('Internal read verification',index,result);
      } catch(error) {
        const code=['inbox_check_failed','bounce_needs_review','inbox_check_incomplete','invalid_recipient','invalid_grant'].includes(error.message)?error.message:'unavailable';
        const location = error.stack?.match(/(?:queue-server|internal-checks|outreach-server)\.mjs:\d+:\d+/)?.[0];
        console.info('Internal read verification',index,stage,code,error.name,location,error.cause?.code);
      }
    }else if(category) console.info('Internal check',index,category);
    return 'paused';
  }
  const fingerprint = digest(['internal-check',owner_id,mailbox,date].join('|'));
  if(data(await owned('creative_os_outbox').eq('fingerprint',fingerprint).maybeSingle())) return 'idle';
  const pause = async reason => {
    data(await db.from('creative_os_mailbox_settings').update({enabled:false,last_error:reason})
      .eq('owner_id',owner_id).eq('mailbox',mailbox));
    return 'paused';
  };
  if(data(await owned('creative_os_suppressions').eq('email',recipient).maybeSingle()))
    return pause('Internal recipient excluded. Review the mailbox before resuming.');
  const connection = data(await owned('creative_os_gmail_connections').eq('email',mailbox).maybeSingle());
  if(!connection?.scopes?.includes(REPLY_SCOPE)) return pause('Reconnect Gmail for reply checks.');
  const recent = data(await owned('creative_os_outbox').eq('mailbox',mailbox)
    .gte('attempted_at',new Date(now.getTime()-1800000).toISOString()).limit(1));
  if(recent.length) return 'held';
  const id = randomUUID();
  const secret = randomBytes(32).toString('hex');
  const body = [source_body,'','Internal delivery check · '+date,'—','Satavue',
    env.OUTREACH_POSTAL_ADDRESS.trim(),'Stop outreach emails: '+env.APP_URL+'/api/outreach/unsubscribe?token='+secret].join('\n');
  // The unique owner/fingerprint pair reserves the day before any Gmail call.
  const reservation = await db.from('creative_os_outbox').insert({
    id,owner_id,lead_id,mailbox,recipient,subject,source_body,body,fingerprint,unsubscribe_hash:digest(secret)
  });
  if(reservation.error?.code==='23505') return 'idle';
  data(reservation);
  if(date===start && current.daily_limit===1) {
    data(await db.from('creative_os_mailbox_settings').update({daily_limit:15})
      .eq('owner_id',owner_id).eq('mailbox',mailbox).eq('enabled',true).eq('daily_limit',1));
  }
  let token, result;
  try {
    token = await getToken(connection,env);
    result = await inspect(token,{...original,approved_at:original.attempted_at});
  } catch {return pause('Internal inbox check failed. Review Gmail before resuming.');}
  if(result!=='clear') {
    if(result==='hard_bounce') data(await db.rpc('suppress_creative_os_contact',{p_owner:owner_id,p_email:recipient,p_reason:'Bounced'}));
    return pause('Internal check stopped after a reply or delivery report. Review Gmail.');
  }
  if(!(await settings())?.enabled) return 'paused';
  // Existing transaction enforces suppression, company holds, approved text and rolling limits.
  const claim = await db.rpc('claim_creative_os_send',{p_owner:owner_id,p_id:id});
  if(claim.error) return pause('Internal check held. Review the approved draft and sending limits.');
  const row = claim.data;
  if(row?.id!==id || row.mailbox!==mailbox || row.recipient!==recipient || row.body!==body || !allowed(env,row))
    return pause('Internal check held because the message changed.');
  const record = fields => db.from('creative_os_outbox').update(fields).eq('owner_id',owner_id).eq('id',id).eq('status','sending');
  try {
    const provider_id = await deliver(token,row);
    data(await record({status:'sent',provider_id,finished_at:new Date().toISOString()}));
  } catch {
    await record({status:'unknown',finished_at:new Date().toISOString()});
    return pause('Check Gmail Sent before resuming. The delivery result is uncertain.');
  }
  return 'sent';
}
