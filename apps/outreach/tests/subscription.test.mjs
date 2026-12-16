import test from 'node:test';
import assert from 'node:assert/strict';
import {createHelperHandler,helperConnection,runOnHelper,HELPER} from '../lib/subscription-helper.mjs';
import {resolveConnection} from '../lib/ai-connections.mjs';
import {claudeBlocks,claudeArgs,claudeResult,config} from '../../../services/ai-helper/helper.mjs';

const token='t'.repeat(40);
const env={AI_HELPER_TOKEN:token,AI_SUBSCRIPTION_OWNER:'owner-1',SUPABASE_URL:'u',SUPABASE_SECRET_KEY:'k'};
function reply(){const r={status:200,body:null,setHeader(){},status_(){}};return r;}
const call=async(handler,req)=>{let out;await handler({query:{},method:'POST',headers:{},...req},{setHeader(){},status(c){out={code:c};return this;},json(b){out.body=b;},end(){}});return out;};

test('only the named owner uses the helper',async()=>{
 assert.deepEqual(helperConnection('owner-1',env),{apiKey:HELPER,model:'subscription',source:'subscription'});
 assert.equal(helperConnection('someone-else',env),null);
 assert.equal(helperConnection('owner-1',{...env,AI_HELPER_TOKEN:''}),null);
 assert.equal((await resolveConnection({},'owner-1','anthropic',env)).apiKey,HELPER);
});

test('runOnHelper returns the result and deletes the job',async()=>{
 const deleted=[];let reads=0;
 const db={from:()=>({insert:()=>({select:()=>({single:async()=>({data:{id:'j1'}})})}),
  select:()=>({eq:()=>({single:async()=>({data:++reads<2?{status:'running'}:{status:'done',result:{reply:'ok'}}})})}),
  delete:()=>({eq:async(_,id)=>deleted.push(id)})})};
 assert.deepEqual(await runOnHelper({},{env,makeDb:()=>db,interval:1}),{reply:'ok'});
 assert.deepEqual(deleted,['j1']);
});

test('runOnHelper reports an offline helper',async()=>{
 const db={from:()=>({insert:()=>({select:()=>({single:async()=>({data:{id:'j2'}})})}),
  select:()=>({eq:()=>({single:async()=>({data:{status:'queued'}})})}),delete:()=>({eq:async()=>{}})})};
 await assert.rejects(runOnHelper({},{env,makeDb:()=>db,interval:1,claimMs:5}),/helper_offline/);
});

test('helper endpoints need the token and save results',async()=>{
 const updates=[];
 const db={rpc:async()=>({data:[{id:'00000000-0000-4000-8000-000000000001',request:{system:'s'}}]}),
  from:()=>({update:u=>{updates.push(u);return {eq:()=>({eq:()=>({select:async()=>({data:[{id:1}]})})})};}})};
 const handler=createHelperHandler({env,makeDb:()=>db});
 assert.equal((await call(handler,{query:{action:'claim'}})).code,401);
 const claimed=await call(handler,{query:{action:'claim'},headers:{authorization:'Bearer '+token}});
 assert.equal(claimed.body.job.request.system,'s');
 const done=await call(handler,{query:{action:'complete'},headers:{authorization:'Bearer '+token},body:{id:'00000000-0000-4000-8000-000000000001',result:{reply:'hi'}}});
 assert.equal(done.body.saved,true);assert.equal(updates[0].status,'done');
});

test('helper builds a tool-free Claude Code call and reads its structured output',()=>{
 const args=claudeArgs({system:'sys',schema:{type:'object'}},'');
 assert.deepEqual(args.slice(args.indexOf('--tools'),args.indexOf('--tools')+2),['--tools','']);
 assert.deepEqual(claudeBlocks([{role:'user',content:'hi'}]),[{type:'text',text:'hi'}]);
 assert.equal(claudeBlocks([{role:'user',content:'a'},{role:'assistant',content:'b'}])[0].text,'[user]');
 assert.deepEqual(claudeResult('noise\n{"type":"result","structured_output":{"reply":"x"}}\n'),{reply:'x'});
 assert.throws(()=>claudeResult('{"type":"result","is_error":true,"result":"Not logged in"}'),/Not logged in/);
 assert.throws(()=>config({}),/CREATIVE_OS_URL/);
});
