import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {REPLY_SCOPE} from './gmail-server.mjs';

import {campaign,planFor,localDate,firstDay,lastDay} from './warmup.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');

function data(result) {
  if(result.error) throw Error('internal_check_storage');
  return result.data;
}

export async function internalCheck({db,env,now,inspect,getToken,deliver,allowed,loadCampaign=campaign}) {
  if(!['internal','true'].includes(env.AUTOMATED_SENDING_ENABLED) || !env.INTERNAL_CHECK_IDS) return 'idle';
  const date=localDate(now);
  if(date<firstDay || date>lastDay || now.getUTCHours()*60+now.getUTCMinutes()<210 ||
    now.getUTCHours()*60+now.getUTCMinutes()>=690) return 'idle';
  const state=await loadCampaign(db,env);
  if(!state)return 'idle';
  const slot=planFor(state,date).find(item=>{
    const elapsed=+now-Date.parse(item.at);
    return elapsed>=0 && elapsed<900000 && !state.history.some(row=>row.fingerprint===item.fingerprint);
  });
  if(!slot)return 'idle';
  const permitted = row => allowed(env,row) || state.contacts.some(c=>c.added && !c.reason && c.email===row.recipient);
  if(!permitted(slot))return 'idle';
  const {mailbox,recipient,lead_id,subject,source_body,fingerprint}=slot;
  const owner_id=state.owner;
  const owned = table => db.from(table).select('*').eq('owner_id',owner_id);
  const settings = async()=>data(await owned('creative_os_mailbox_settings').eq('mailbox',mailbox).maybeSingle());
  const current = await settings();
  const readFailure = 'Internal inbox check failed. Review Gmail before resuming.';
  if(!current?.enabled)return 'paused';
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
  let token, result;
  try {
    token = await getToken(connection,env);
    result = await inspect(token,{recipient,approved_at:'2026-12-08T00:00:00+05:30'});
  } catch {return pause(readFailure);}
  if(result!=='clear') {
    if(result==='hard_bounce') data(await db.rpc('suppress_creative_os_contact',{p_owner:owner_id,p_email:recipient,p_reason:'Bounced'}));
    if(result==='replied'){
      data(await db.from('creative_os_reply_holds').upsert({owner_id,lead_id},{onConflict:'owner_id,lead_id'}));
      return 'replied';
    }
    return pause('Internal check stopped after a delivery report. Review Gmail.');
  }
  if(!(await settings())?.enabled) return 'paused';
  // Existing transaction enforces suppression, company holds, approved text and rolling limits.
  const claim = await db.rpc('claim_creative_os_send',{p_owner:owner_id,p_id:id});
  if(claim.error) return pause('Internal check held. Review the approved draft and sending limits.');
  const row = claim.data;
  if(row?.id!==id || row.mailbox!==mailbox || row.recipient!==recipient || row.body!==body || !permitted(row))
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
