import test from 'node:test';
import assert from 'node:assert/strict';
import {createQueueHandler} from '../lib/queue-server.mjs';

test('daily discovery requires its own secret and skips empty schedules',async()=>{
 const env={APP_URL:'https://example.com',SUPABASE_URL:'https://example.com',SUPABASE_SECRET_KEY:'test',CRON_SECRET:'a'.repeat(40),QUEUE_WORKER_SECRET:'b'.repeat(40)};
 const db={from(table){assert.equal(table,'creative_os_discovery');return this},select(){return this},eq(k,v){assert.equal(k,'enabled');assert.equal(v,true);return this},lte(){return this},or(){return this},order(){return this},limit(){return {data:[]}}};
 const handler=createQueueHandler({env,makeDb:()=>db});
 for(const key of ['',env.QUEUE_WORKER_SECRET,env.CRON_SECRET]){
   const res={setHeader(){},status(code){this.code=code;return this},end(value){this.value=value}};
   await handler({method:'GET',query:{action:'discovery-tick'},headers:{authorization:'Bearer '+key}},res);
   assert.equal(res.statusCode,key===env.CRON_SECRET?200:401);
 }
});
