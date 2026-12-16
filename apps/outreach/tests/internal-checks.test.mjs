import test from 'node:test';
import assert from 'node:assert/strict';
import {internalCheck} from '../lib/internal-checks.mjs';
import {schedule,dailyMinutes,planFor,dashboard,recipients} from '../lib/warmup.mjs';
import {MAILBOXES,REPLY_SCOPE} from '../lib/gmail-server.mjs';

const pool=['one@gmail.com','two@gmail.com','three@gmail.com','four@gmail.com','five@gmail.com',...MAILBOXES]
  .map((email,i)=>({id:String(i),email,initial:i<2,sender:MAILBOXES[i]}));

test('bounded schedule rotates recipients, protects opt-outs and preserves spacing',()=>{
  assert.deepEqual(schedule('2026-12-09',pool),[]);
  assert.deepEqual(schedule('2027-01-05',pool),[]);
  const first=schedule('2026-12-10',pool);
  assert.deepEqual(first.map(i=>i.minute),[619,929]);
  assert.ok(first.every(i=>['three@gmail.com','four@gmail.com','five@gmail.com'].includes(i.recipient)));
  const seen=new Set();
  for(let day=10;day<=28;day++){
    const date='2026-12-'+day;
    const items=schedule(date,pool);
    assert.deepEqual(schedule(date,pool),items);
    assert.equal(new Set(items.map(item=>item.recipient)).size,items.length);
    for(const slot of items){
      seen.add(slot.recipient);
      assert.notEqual(slot.recipient,slot.mailbox);
      assert.ok(slot.minute>=540 && slot.minute<=1005);
      assert.ok(items.every(other=>other===slot||other.mailbox!==slot.mailbox||Math.abs(other.minute-slot.minute)>=45));
    }
  }
  assert.equal(seen.size,7);
  const state={contacts:pool.map(c=>({...c,reason:c.id==='2'?'Unsubscribed':null})),history:[],
    settings:MAILBOXES.map((mailbox,i)=>({mailbox,enabled:i===0,daily_limit:2}))};
  const plan=planFor(state,'2026-12-20');
  assert.ok(plan.length<=2 && plan.every(i=>i.mailbox===MAILBOXES[0] && i.recipient!=='three@gmail.com'));
  const view=dashboard(state,new Date('2026-12-20T02:00Z'));
  assert.deepEqual(view.upcoming.slice(0,plan.length).map(i=>i.at),plan.map(i=>i.at));
  assert.deepEqual(recipients({INTERNAL_RECIPIENTS:'a@gmail.com,a@gmail.com',INTERNAL_TEST_OPT_IN:'b@gmail.com'}),['a@gmail.com','b@gmail.com']);
});

function scenario(){
  const original={owner_id:'test',lead_id:'first',mailbox:MAILBOXES[0],recipient:'team@example.org',
    subject:'Check',source_body:'Check delivery',attempted_at:'2026-12-08T08:00Z'};
  const settings={mailbox:MAILBOXES[0],enabled:true,daily_limit:15};
  const state={original,settings,sent:0};
  const db={
    from(table){
      const fields={};
      return {
        select(){return this},eq(k,v){fields[k]=v;return this},gte(){return this},limit(){return {data:[]}},
        maybeSingle(){
          if(table.endsWith('settings'))return {data:settings};
          if(table.endsWith('suppressions'))return {data:state.blocked};
          if(table.endsWith('connections'))return {data:{scopes:[REPLY_SCOPE]}};
          return {data:fields.provider_id?original:state.row};
        },
        insert(row){state.row=row;return {data:null}},upsert(){return {data:null}},
        update(values){Object.assign(table.endsWith('settings')?settings:state.row,values);return this}
      };
    },
    rpc(){return {data:state.row}}
  };
  const options={db,env:{INTERNAL_CHECK_IDS:'a,b',AUTOMATED_SENDING_ENABLED:'internal',OUTREACH_POSTAL_ADDRESS:'Office',APP_URL:'https://example.org'},
    loadCampaign:async()=>({owner:'test',contacts:[{...original,email:original.recipient,id:'first',sender:MAILBOXES[0],body:'Check delivery'}],
      settings:[settings],history:state.row?[state.row]:[]}),
    now:new Date('2026-12-10T04:49Z'),allowed:()=>true,getToken:async()=> 'mock',
    inspect:async()=> 'clear',deliver:async()=>{state.sent++;return 'ok'}};
  return {state,options};
}
test('daily reservation prevents duplicate submissions and respects the configured ceiling',async()=>{
  const {state,options}=scenario();
  assert.equal(await internalCheck(options),'sent');
  assert.equal(await internalCheck(options),'idle');
  assert.equal(state.sent,1);
  assert.equal(state.settings.daily_limit,15);
});
test('warm-up keeps running after real sending is switched on',async()=>{
  const {state,options}=scenario();
  options.env.AUTOMATED_SENDING_ENABLED='true';
  assert.equal(await internalCheck(options),'sent');
  assert.equal(state.sent,1);
});
test('pause, suppression, reply, failed delivery and recipient restrictions stop delivery',async()=>{
  for(const reason of ['paused','blocked','replied','hard_bounce','outside']){
    const {state,options}=scenario();
    if(reason==='paused')state.settings.enabled=false;
    if(reason==='blocked')state.blocked=true;
    if(reason==='outside')options.allowed=()=>false;
    options.inspect=async()=>reason;
    await internalCheck(options);
    assert.equal(state.sent,0);
  }
});

import {buildReview,isTestContact,hasEdit,redactFooter} from '../lib/warmup-review.mjs';
test('review binds a recipient to its owner and edits to one scheduled email',()=>{
  const env={GMAIL_TOKEN_ENCRYPTION_KEY:'test-only'};
  const input={email:'new@example.com',subject:'Folder check',body:'Which folder?',comment:'private'};
  const contact=buildReview(env,'owner',input);
  assert.ok(isTestContact(env,'owner',contact));
  assert.ok(!isTestContact(env,'other',contact));
  assert.ok(!isTestContact(env,'owner',{...contact,email:'changed@example.com'}));
  const state={contacts:pool,settings:MAILBOXES.map(mailbox=>({mailbox,enabled:true,daily_limit:15})),history:[]};
  const [slot,other]=planFor(state,'2026-12-10');
  const edit=buildReview(env,'owner',input,slot);
  assert.ok(hasEdit(env,'owner',edit));
  assert.ok(!hasEdit(env,'owner',{...edit,body:'different'}));
  assert.equal(edit.email,slot.recipient);
  assert.ok(!JSON.stringify(edit).includes('private'));
  state.edits=[edit];
  const updated=planFor(state,'2026-12-10');
  assert.equal(updated[0].source_body,input.body);
  assert.deepEqual(updated[1],other);
  assert.ok(planFor(state,'2026-12-11').every(r=>!r.edited));
  state.contacts=pool.map(c=>c.email===slot.recipient?{...c,reason:'Unsubscribed'}:c);
  assert.ok(planFor(state,'2026-12-10').every(r=>r.recipient!==slot.recipient));
});
test('history masks private unsubscribe tokens',()=>{
  const secret='a'.repeat(64);
  assert.ok(!redactFooter('/api/outreach/unsubscribe?token='+secret).includes(secret));
});
