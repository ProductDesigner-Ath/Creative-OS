import test from 'node:test';
import assert from 'node:assert/strict';
import {answerReply,writeAnswer} from '../lib/answers.mjs';

function fakeDb(tables,{insertError=null}={}){
  const writes=[];
  const from=table=>{
    let op='select',payload;
    const b={select:()=>b,eq:()=>b,gt:()=>b,
      update:p=>{op='update';payload=p;return b;},
      insert:p=>{writes.push([table,'insert',p]);return Promise.resolve({error:table==='creative_os_outbox'?insertError:null});},
      maybeSingle:()=>Promise.resolve({data:(tables[table]||[])[0]||null,error:null}),
      then:(ok,bad)=>{if(op==='update')writes.push([table,'update',payload]);return Promise.resolve({data:op==='update'?[]:(tables[table]||[]),error:null}).then(ok,bad);}};
    return b;
  };
  return {db:{from},writes};
}
const original={owner_id:'own',lead_id:'l1',mailbox:'sagorika@satavuestudio.com',recipient:'kim@lead.example',subject:'A quick idea for Lead'};
const reply={snippet:'Sounds good, can we talk Thursday?',threadId:'t1',messageId:'<abc@lead.example>'};
const tables=()=>({creative_os_suppressions:[],creative_os_mailbox_settings:[{daily_limit:15,enabled:true}],creative_os_outbox:[],creative_os_workspaces:[{document:{leads:[{id:'l1',contact:'Kim',company:'Lead'}]}}]});
const env={FOLLOWUP_SENDING_ENABLED:'true',OUTREACH_POSTAL_ADDRESS:'1 Studio Road',APP_URL:'https://app.example'};
const now=Date.parse('2027-01-04T10:00:00Z');

test('an interested reply gets one threaded answer with the booking link, sent without review',async()=>{
  const {db,writes}=fakeDb(tables());const sent=[];
  const result=await answerReply({db,env,token:'tok',original,reply,category:'interested',now,allowed:()=>true,
    write:async(_db,_o,_e,{link})=>'Thanks Kim, pick a time here: '+link+'\nSagorika',deliver:async(_t,row)=>{sent.push(row);return 'gmail-1';}});
  assert.equal(result.state,'sent');
  assert.equal(sent[0].threadId,'t1');assert.equal(sent[0].reference,'<abc@lead.example>');
  assert.equal(sent[0].subject,'Re: A quick idea for Lead');
  assert.match(sent[0].body,/cal\.com\/satavue\/15min[\s\S]*Stop outreach emails: https:\/\/app\.example\/api\/outreach\/unsubscribe\?token=[a-f0-9]{64}$/);
  assert.equal(sent[0].fingerprint,'answer-l1','one answer per lead');
  assert.ok(writes.some(w=>w[0]==='creative_os_outbox'&&w[1]==='update'&&w[2].status==='sent'&&w[2].provider_id==='gmail-1'));
  assert.ok(writes.some(w=>w[0]==='creative_os_alerts'&&/Answered/.test(w[2].title)));
});

test('answers never send twice, never replay an uncertain send and respect the switches',async()=>{
  const never=async()=>{throw Error('must not send');};
  const write=async(_d,_o,_e,{link})=>'See '+link;
  assert.equal((await answerReply({db:fakeDb(tables()).db,env,original,reply,category:'declined',now,allowed:()=>true,write,deliver:never})).state,'none');
  assert.equal((await answerReply({db:fakeDb(tables()).db,env:{...env,FOLLOWUP_SENDING_ENABLED:''},original,reply,category:'interested',now,allowed:()=>true,write,deliver:never})).state,'disabled');
  assert.equal((await answerReply({db:fakeDb(tables()).db,env,original,reply,category:'interested',now,allowed:()=>false,write,deliver:never})).state,'internal_only');
  assert.equal((await answerReply({db:fakeDb(tables(),{insertError:{message:'duplicate key'}}).db,env,original,reply,category:'interested',now,allowed:()=>true,write,deliver:never})).state,'already_answered');
  const full=tables();full.creative_os_outbox=Array.from({length:15},(_,i)=>({id:i}));
  assert.deepEqual(await answerReply({db:fakeDb(full).db,env,original,reply,category:'interested',now,allowed:()=>true,write,deliver:never}),{state:'skipped',reason:'daily_limit'});
  const {db,writes}=fakeDb(tables());
  const r=await answerReply({db,env,original,reply,category:'wrong_person',now,allowed:()=>true,write,deliver:async()=>{throw Error('network');}});
  assert.deepEqual(r,{state:'skipped',reason:'send_result_unknown'});
  assert.ok(writes.some(w=>w[1]==='update'&&w[2].status==='unknown'));
});

test('Claude must include the booking link in an interested answer',async()=>{
  const db={from:()=>({select:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:{code:'42P01',message:'relation does not exist'}})})})})})};
  const env2={ANTHROPIC_API_KEY:'k',ANTHROPIC_MODEL:'m'};
  const input={category:'interested',reply,lead:{contact:'Kim'},link:'https://cal.com/satavue/15min'};
  assert.equal(await writeAnswer(db,'o',env2,input,async()=>({reply:'ok',draft:{subject:'Re',body:'Hi Kim, grab a slot: https://cal.com/satavue/15min'}})),'Hi Kim, grab a slot: https://cal.com/satavue/15min');
  await assert.rejects(writeAnswer(db,'o',env2,input,async()=>({reply:'ok',draft:{subject:'Re',body:'Hi Kim, when works?'}})),/answer_invalid/);
});
