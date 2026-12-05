import {createHmac,timingSafeEqual} from 'node:crypto';
import {bookingHandler} from '../lib/http-server.mjs';

export const config={api:{bodyParser:false}};

export function events(raw,signature,key){
  if(!key || !/^[a-f0-9]{64}$/i.test(signature) ||
    !timingSafeEqual(createHmac('sha256',key).update(raw).digest(),Buffer.from(signature,'hex'))) return null;
  const {triggerEvent,payload:p}=JSON.parse(raw.toString('utf8'));
  if(!['BOOKING_CREATED','BOOKING_CANCELLED','BOOKING_RESCHEDULED'].includes(triggerEvent)) return [];
  const guest=p?.attendees?.[0];
  const cancel=triggerEvent==='BOOKING_CANCELLED';
  if(!guest?.email?.trim() || !p.uid || (!cancel && !Number.isFinite(Date.parse(p.startTime)))) throw Error('Invalid booking');
  const row={p_invitee:'calcom:'+p.uid,p_email:guest.email,p_name:guest.name||'',p_start:p.startTime||null,p_cancel:cancel};
  const old=p.rescheduleUid;
  return triggerEvent==='BOOKING_RESCHEDULED' && old && old!==p.uid
    ? [row,{...row,p_invitee:'calcom:'+old,p_cancel:true}] : [row];
}

export default bookingHandler('CALCOM','x-cal-signature-256',events);
