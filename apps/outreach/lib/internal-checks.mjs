import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {MAILBOXES,REPLY_SCOPE} from './gmail-server.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const start = '2026-12-09';
const end = '2026-12-28';

// Derive stable daily offsets so every worker invocation sees the same plan.
export function dailyMinutes(date) {
  const seed = createHash('sha256').update('delivery-window|' + date).digest();
  const morning = 9 * 60 + seed.readUInt32BE(0) % 210;
  const afternoon = 13 * 60 + seed.readUInt32BE(4) % 226;
  return seed[8] % 2 ? [morning, afternoon] : [afternoon, morning];
}

export function checkSlot(now) {
  const ist = new Date(now.getTime() + 330 * 60000);
  const date = ist.toISOString().slice(0,10);
  const minute = ist.getUTCHours()*60 + ist.getUTCMinutes();
  if(date < start || date > end) return null;
  // Keep the completed launch day on its original schedule.
  if(date === start) {
    if(minute < 870 || minute >= 930) return null;
    const index = minute % 2;
    return {date,index,mailbox:MAILBOXES[index]};
  }
  // Allow up to 14 minutes for a busy worker, then skip the missed slot.
  const index = dailyMinutes(date).findIndex(time => minute >= time && minute < time + 15);
  if(index < 0) return null;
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
  const readFailure = 'Internal inbox check failed. Review Gmail before resuming.';
  const recovering = date===start && !current?.enabled && current?.last_error===readFailure;
  if(!current?.enabled && !recovering) return 'paused';
  const fingerprint = digest(['internal-check',owner_id,mailbox,date].join('|'));
  const existing = data(await owned('creative_os_outbox').eq('fingerprint',fingerprint).maybeSingle());
  if(existing && (!recovering || existing.status!=='reviewed' || existing.attempted_at)) return 'idle';
  if(recovering && !existing) return 'paused';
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
  const id = existing?.id || randomUUID();
  const secret = randomBytes(32).toString('hex');
  const body = existing?.body || [source_body,'','Internal delivery check · '+date,'—','Satavue',
    env.OUTREACH_POSTAL_ADDRESS.trim(),'Stop outreach emails: '+env.APP_URL+'/api/outreach/unsubscribe?token='+secret].join('\n');
  // The unique owner/fingerprint pair reserves the day before any Gmail call.
  const reservation = existing ? {data:null} : await db.from('creative_os_outbox').insert({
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
  } catch {return pause(recovering?'Gmail read failed again. Check the mailbox.':readFailure);}
  if(result!=='clear') {
    if(result==='hard_bounce') data(await db.rpc('suppress_creative_os_contact',{p_owner:owner_id,p_email:recipient,p_reason:'Bounced'}));
    return pause('Internal check stopped after a reply or delivery report. Review Gmail.');
  }
  if(recovering){
    data(await db.from('creative_os_outbox').update({reviewed_at:now.toISOString()})
      .eq('id',id).eq('owner_id',owner_id).eq('status','reviewed'));
    data(await db.from('creative_os_mailbox_settings').update({enabled:true,last_error:null})
      .eq('owner_id',owner_id).eq('mailbox',mailbox).eq('enabled',false).eq('last_error',readFailure));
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
