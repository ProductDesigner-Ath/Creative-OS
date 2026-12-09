import test from 'node:test';
import assert from 'node:assert/strict';
import {checkSlot,dailyMinutes,internalCheck} from '../lib/internal-checks.mjs';
import {MAILBOXES,REPLY_SCOPE} from '../lib/gmail-server.mjs';

test('bounded daily IST windows alternate senders, including weekends',()=>{
  for(const date of ['2026-12-08T09:00','2026-12-09T08:59','2026-12-28T10:00','2026-12-29T09:00'])
    assert.equal(checkSlot(new Date(date+'Z')),null);
  assert.equal(checkSlot(new Date('2026-12-09T09:00Z')).mailbox,MAILBOXES[0]);
  assert.equal(checkSlot(new Date('2026-12-09T09:01Z')).mailbox,MAILBOXES[1]);
});

test('each remaining day has two stable, separated IST windows and no late catch-up',()=>{
  const seen = [new Set(),new Set()];
  for(let day=10;day<=28;day++){
    const date = '2026-12-'+day;
    const times = dailyMinutes(date);
    assert.deepEqual(times,dailyMinutes(date));
    assert.ok(Math.min(...times)>=540 && Math.min(...times)<780);
    assert.ok(Math.max(...times)>=780 && Math.max(...times)<=1005);
    const at = minute => checkSlot(new Date(Date.parse(date+'T00:00:00+05:30')+minute*60000));
    times.forEach((minute,index)=>{
      seen[index].add(minute);
      assert.equal(at(minute-1),null);
      assert.equal(at(minute).mailbox,MAILBOXES[index]);
      assert.equal(at(minute+14).mailbox,MAILBOXES[index]);
      assert.equal(at(minute+15),null);
    });
  }
  for(const times of seen){
    assert.ok(Math.min(...times)<780 && Math.max(...times)>=780);
  }
});

function scenario(){
  const original={owner_id:'test',lead_id:'first',mailbox:MAILBOXES[0],recipient:'team@example.org',
    subject:'Check',source_body:'Check delivery',attempted_at:'2026-12-08T08:00Z'};
  const settings={enabled:true,daily_limit:1};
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
        insert(row){state.row=row;return {data:null}},
        update(values){Object.assign(table.endsWith('settings')?settings:state.row,values);return this}
      };
    },
    rpc(){return {data:state.row}}
  };
  const options={db,env:{INTERNAL_CHECK_IDS:'a,b',AUTOMATED_SENDING_ENABLED:'internal',OUTREACH_POSTAL_ADDRESS:'Office',APP_URL:'https://example.org'},
    now:new Date('2026-12-09T09:00Z'),allowed:()=>true,getToken:async()=> 'mock',
    inspect:async()=> 'clear',deliver:async()=>{state.sent++;return 'ok'}};
  return {state,options};
}
test('daily reservation prevents duplicate submissions and sets the initial ceiling',async()=>{
  const {state,options}=scenario();
  assert.equal(await internalCheck(options),'sent');
  assert.equal(await internalCheck(options),'idle');
  assert.equal(state.sent,1);
  assert.equal(state.settings.daily_limit,15);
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
