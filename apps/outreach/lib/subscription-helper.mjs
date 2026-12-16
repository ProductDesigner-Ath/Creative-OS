// Runs AI requests on the owner's own Claude or ChatGPT plan through the Creative OS helper
// (services/ai-helper), which runs Claude Code or Codex under the owner's login.
import {createHash,timingSafeEqual} from 'node:crypto';
import {serverDb,json} from './http-server.mjs';
const table='creative_os_ai_jobs';
export const HELPER='subscription-helper';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);

// A personal plan must only serve its owner, so only AI_SUBSCRIPTION_OWNER's requests use the helper.
export const helperConnection=(owner,env)=>env.AI_HELPER_TOKEN&&env.AI_SUBSCRIPTION_OWNER&&owner===env.AI_SUBSCRIPTION_OWNER?{apiKey:HELPER,model:'subscription',source:'subscription'}:null;

// request: {system, messages:[{role, content: string | Anthropic content blocks}], schema}. Returns the parsed JSON reply.
export async function runOnHelper(request,{env=process.env,makeDb=serverDb,waitMs=150000,claimMs=20000,interval=1500}={}){
 const db=makeDb(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
 const created=await db.from(table).insert({request}).select('id').single();if(created.error)throw Error('helper_unavailable');
 const id=created.data.id,start=Date.now();
 try{
  while(Date.now()-start<waitMs){
   await sleep(interval);
   const r=await db.from(table).select('status,result').eq('id',id).single();if(r.error)throw Error('helper_unavailable');
   if(r.data.status==='done')return r.data.result;
   if(r.data.status==='failed')throw Error('provider_failed');
   if(r.data.status==='queued'&&Date.now()-start>claimMs)throw Error('helper_offline');
  }
  throw Error('helper_offline');
 }finally{await db.from(table).delete().eq('id',id);}
}

const digest=x=>createHash('sha256').update(String(x)).digest();
export const helperAuthorized=(header,token)=>typeof token==='string'&&token.length>=32&&typeof header==='string'&&timingSafeEqual(digest(header),digest('Bearer '+token));

// POST /api/helper/claim -> {job:{id,request}|null}; POST /api/helper/complete {id,result|error}.
export function createHelperHandler({env=process.env,makeDb=serverDb}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');const send=json.bind(null,res);
  const action=req.query?.action;if(!['claim','complete'].includes(action))return send(404,{error:'Not found.'});
  if(req.method!=='POST')return send(405,{error:'Method not allowed.'});
  if(!helperAuthorized(req.headers.authorization,env.AI_HELPER_TOKEN))return send(401,{error:'Unauthorized.'});
  const db=makeDb(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
  if(action==='claim'){const r=await db.rpc('claim_creative_os_ai_job');if(r.error)return send(503,{error:'Apply migration 202612160001_ai_helper_jobs.sql.'});const job=r.data?.[0];return send(200,{job:job?{id:job.id,request:job.request}:null});}
  const {id,result,error}=req.body||{};
  if(!uuid(id)||(error===undefined)===(result===undefined))return send(400,{error:'Send id and either result or error.'});
  const r=await db.from(table).update(error===undefined?{status:'done',result}:{status:'failed',error:String(error).slice(0,500)}).eq('id',id).eq('status','running').select('id');
  if(r.error)return send(503,{error:'Storage unavailable.'});return send(200,{saved:r.data.length===1});
 };
}
