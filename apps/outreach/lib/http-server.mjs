import {createClient} from '@supabase/supabase-js';

export const serverDb=(url,key)=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});

export function json(res,status,body){
  res.statusCode=status;
  res.setHeader('Content-Type','application/json');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(JSON.stringify(body));
}

export function bookingHandler(provider,header,parse,makeDb=serverDb,env=process.env){
  return async(req,res)=>{
    if(req.method!=='POST')return res.status(405).end();
    const key=env[provider+'_SIGNING_KEY'],owner=env[provider+'_OWNER_ID'];
    if(!key||!owner||!env.SUPABASE_URL||!env.SUPABASE_SECRET_KEY)return res.status(503).end();
    const signature=req.headers[header];
    if(typeof signature!=='string'||!signature)return res.status(401).end();
    let parsed;
    try{
      const chunks=[];
      let size=0;
      for await(const chunk of req){
        const bytes=Buffer.from(chunk);
        size+=bytes.length;
        if(size>262144)return res.status(413).end();
        chunks.push(bytes);
      }
      parsed=parse(Buffer.concat(chunks,size),signature,key);
    }catch{return res.status(400).end();}
    if(!parsed)return res.status(401).end();
    const rows=Array.isArray(parsed)?parsed:[parsed];
    if(rows.length){
      try{
        const db=makeDb(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
        for(const row of rows){
          const {error}=await db.rpc('record_creative_os_booking',{...row,p_owner:owner});
          if(error)return res.status(503).end();
        }
        await bookingAlert(db,owner,rows[0],provider);
      }catch{return res.status(503).end();}
    }
    return res.status(204).end();
  };
}

// One in-app alert per booking change. A webhook retry finds the same alert and adds nothing. Never fails the webhook.
export async function bookingAlert(db,owner,row,provider){
  try{
    const email=String(row.p_email).trim().toLowerCase(),cancel=row.p_cancel===true;
    const when=row.p_start?new Date(row.p_start).toISOString().slice(0,16).replace('T',' ')+' UTC':'';
    const title=((row.p_name||'').trim()||email)+(cancel?' cancelled a call':' booked a call')+(when?' · '+when:'');
    const kind=cancel?'booking_cancelled':'booking';
    const {data:seen,error}=await db.from('creative_os_alerts').select('id').eq('owner_id',owner).eq('kind',kind).eq('email',email).eq('title',title.slice(0,200)).limit(1);
    if(error||seen?.length)return;
    await db.from('creative_os_alerts').insert({owner_id:owner,kind,email,title:title.slice(0,200),body:'Via '+(provider==='CALCOM'?'cal.com/satavue/15min':'Calendly')+(cancel?'. The lead moves back to Replied.':'. The lead moves to Call booked and follow-ups to this company stop.')});
  }catch{/* Alerts are best effort; the booking itself is already saved. */}
}

export async function requireOwner(req,res,db,message){
  const header=req.headers.authorization;
  const token=typeof header==='string' && /^Bearer ([^\s,]+)$/.exec(header)?.[1];
  const auth=token && await db.auth.getUser(token);
  const owner=auth && !auth.error && auth.data?.user?.id;
  if(typeof owner==='string' && owner)return owner;
  json(res,401,{error:message || (token?'Sign in again.':'Sign in to Creative OS.')});
  return null;
}
