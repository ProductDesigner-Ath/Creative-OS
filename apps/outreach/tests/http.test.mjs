import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingHandler,requireOwner} from '../lib/http-server.mjs';

function response(){
  return {status(code){this.statusCode=code;return this},setHeader(){},end(){return this.statusCode}};
}
test('untrusted bearer headers and missing owner IDs fail closed',async()=>{
  const db={auth:{getUser:async()=>({data:{user:{}}})}};
  for(const authorization of [undefined,['Bearer x'],'Bearer a,b','Bearer x']){
    const res=response();
    assert.equal(await requireOwner({headers:{authorization}},res,db),null);
    assert.equal(res.statusCode,401);
  }
});
test('webhooks cap bytes, enforce configured owner and hide storage errors',async()=>{
  const env={TEST_SIGNING_KEY:'test',TEST_OWNER_ID:'trusted',SUPABASE_URL:'url',SUPABASE_SECRET_KEY:'key'};
  const request=(chunks,signature)=>Object.assign(chunks,{method:'POST',headers:{signature}});
  const seen=[];
  const db={rpc:async(_,row)=>{seen.push(row.p_owner);return {}}};
  const handler=bookingHandler('TEST','signature',raw=>JSON.parse(raw),()=>db,env);
  assert.equal(await handler(request(['{}']),response()),401);
  assert.equal(await handler(request(['é'.repeat(131073)],'sig'),response()),413);
  assert.equal(await handler(request(['{'],'sig'),response()),400);
  assert.deepEqual(seen,[]);
  assert.equal(await handler(request(['{"p_owner":"other"}'],'sig'),response()),204);
  assert.deepEqual(seen,['trusted']);
  db.rpc=async()=>{throw Error('private')};
  assert.equal(await handler(request(['{}'],'sig'),response()),503);
});
