import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {days} from './sequences.mjs';

export function approvedItems(items,env){
  if(!Array.isArray(items)||items.length!==3||!env.OUTREACH_POSTAL_ADDRESS?.trim())throw Error('invalid_schedule');
  return items.map(({day,at,body},i)=>{
    if(day!==days[i]||!Number.isFinite(Date.parse(at))||typeof body!=='string'||!body.trim()||body.includes('\0')||Buffer.byteLength(body)>10000)throw Error('invalid_schedule');
    const token=randomBytes(32).toString('hex');
    const footer='\n\n—\nSatavue\n'+env.OUTREACH_POSTAL_ADDRESS.trim()+'\nStop outreach emails: '+env.APP_URL+'/api/outreach/unsubscribe?token='+token;
    return {id:randomUUID(),day,at:new Date(at).toISOString(),source:body,body:body+footer,hash:createHash('sha256').update(token).digest('hex')};
  });
}

export async function threadHeaders(db,q,token,gmail){
  const {data:original,error}=await db.from('creative_os_outbox').select('provider_id,mailbox,recipient,subject,status,lead_id')
    .eq('owner_id',q.owner_id).eq('id',q.message.original_id).single();
  if(error || original?.status!=='sent' || !original.provider_id ||
    ['lead_id','recipient','mailbox','subject'].some(key=>original[key]!==q.message[key]))throw Error('sequence_changed');
  const message=await gmail(token,'messages/'+encodeURIComponent(original.provider_id)+'?format=metadata&metadataHeaders=Message-ID');
  const reference=message.payload?.headers?.find(h=>h.name.toLowerCase()==='message-id')?.value;
  if(!message.threadId || !/^<[^<>\s]+@[^<>\s]+>$/.test(reference||''))throw Error('thread_missing');
  const thread=await gmail(token,'threads/'+encodeURIComponent(message.threadId)+'?format=minimal');
  if(!thread.messages?.length || thread.messages.some(m=>!m.labelIds?.includes('SENT')))return {reply:true};
  return {threadId:message.threadId,reference};
}
