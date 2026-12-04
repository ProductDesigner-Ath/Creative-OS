import {createHmac,timingSafeEqual} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';

export const config={api:{bodyParser:false}};

export function parseBooking(raw,header,key,now=Date.now()){
  const parts=String(header).split(',').map(p=>p.trim());
  const timestamp=parts.find(p=>/^t=\d+$/.test(p))?.slice(2);
  if(!key || !timestamp || Math.abs(Number(timestamp)*1000-now)>180000) return null;
  const expected=createHmac('sha256',key).update(timestamp+'.').update(raw).digest();
  if(!parts.some(p=>/^v1=[a-f0-9]{64}$/i.test(p) && timingSafeEqual(expected,Buffer.from(p.slice(3),'hex'))))return null;
  const {event,payload}=JSON.parse(raw.toString('utf8'));
  if(!['invitee.created','invitee.canceled'].includes(event) || !payload?.uri || !payload.email) return null;
  const start=payload.scheduled_event?.start_time;
  if(event==='invitee.created' && !Number.isFinite(Date.parse(start))) return null;
  return {p_invitee:payload.uri,p_email:payload.email,p_name:payload.name||'',p_start:start||null,p_cancel:event==='invitee.canceled'};
}

export default async function handler(req,res){
  const {CALENDLY_SIGNING_KEY:key,CALENDLY_OWNER_ID:owner,SUPABASE_URL:url,SUPABASE_SECRET_KEY:secret}=process.env;
  if(req.method!=='POST') return res.status(405).end();
  if(!key||!owner||!url||!secret) return res.status(503).end();
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>262144) return res.status(413).end();
    chunks.push(Buffer.from(chunk));
  }
  let booking;
  try {booking=parseBooking(Buffer.concat(chunks),req.headers['calendly-webhook-signature'],key);}
  catch {return res.status(400).end();}
  if(!booking) return res.status(401).end();
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error}=await db.rpc('record_creative_os_booking',{p_owner:owner,...booking});
  return res.status(error?503:204).end();
}
