import test from 'node:test';
import assert from 'node:assert/strict';
import {createQueueHandler} from '../lib/queue-server.mjs';

test('daily discovery requires its own secret and only reads the public feed',async()=>{
 const env={APP_URL:'https://example.com',SUPABASE_URL:'https://example.com',SUPABASE_SECRET_KEY:'test',CRON_SECRET:'a'.repeat(40),QUEUE_WORKER_SECRET:'b'.repeat(40)};
 const tables=[];
 const db={from(table){tables.push(table);return this},select(){return this},eq(){return this},maybeSingle(){return {data:{scanned_at:new Date().toISOString(),feed:{available:16,history:[{}]}}}}};
 const handler=createQueueHandler({env,makeDb:()=>db});
 for(const action of ['discovery-tick','discovery-evening'])for(const key of ['',env.QUEUE_WORKER_SECRET,env.CRON_SECRET]){
   const res={setHeader(){},status(code){this.code=code;return this},end(value){this.value=value}};
   await handler({method:'GET',query:{action},headers:{authorization:'Bearer '+key}},res);
   assert.equal(res.statusCode,key===env.CRON_SECRET?200:401);
 }
 assert.deepEqual(tables,['creative_os_public_requests','creative_os_public_requests']);
});

import {createHash} from 'node:crypto';
import {workerAuthorized} from '../lib/queue-server.mjs';
test('Vault verifier accepts only the original worker credential',()=>{
 const token='x'.repeat(64);
 const env={QUEUE_WORKER_SHA256:createHash('sha256').update(token).digest('hex')};
 assert.ok(workerAuthorized('Bearer '+token,env));
 for(const value of [undefined,token,'Bearer '+env.QUEUE_WORKER_SHA256,'Bearer wrong'])assert.equal(workerAuthorized(value,env),false);
});

import {mergeScan} from '../lib/public-posts.mjs'
test('repeat scans retain history and deduplicate by original URL',()=>{
 const first=mergeScan([],[{url:'a'},{url:'b'}],'url','2026-12-10')
 const next=mergeScan(first,[{url:'a'}],'url','2026-12-11')
 assert.equal(next.length,2)
 assert.equal(next[0].firstSeen,'2026-12-10')
 assert.equal(next[1].lastSeen,'2026-12-10')
})
