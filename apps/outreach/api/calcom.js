import {createHmac,timingSafeEqual} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';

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

export default async function handler(req,res){
  if(req.method!=='POST') return res.status(405).end();
  const {CALCOM_SIGNING_KEY:key,CALCOM_OWNER_ID:owner,SUPABASE_URL:url,SUPABASE_SECRET_KEY:secret}=process.env;
  if(!key||!owner||!url||!secret) return res.status(503).end();
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    const bytes=Buffer.from(chunk);
    size+=bytes.length;
    if(size>262144) return res.status(413).end();
    chunks.push(bytes);
  }
  let rows;
  try {rows=events(Buffer.concat(chunks),req.headers['x-cal-signature-256'],key);}
  catch {return res.status(400).end();}
  if(!rows) return res.status(401).end();
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  for(const row of rows){
    const {error}=await db.rpc('record_creative_os_booking',{p_owner:owner,...row});
    if(error) return res.status(503).end();
  }
  return res.status(204).end();
}
