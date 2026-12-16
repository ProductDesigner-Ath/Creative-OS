import test from 'node:test';
import assert from 'node:assert/strict';
import {planSlots,autoEnrol} from '../lib/auto-followups.mjs';

const zone='Europe/Copenhagen';
const local=iso=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(Date.parse(iso));

test('follow-up slots land on weekdays 09:00-17:00 in the lead zone, spaced and under the cap',()=>{
  const sentAt='2027-01-01T09:40:00Z';// Friday
  const slots=planSlots({sentAt,zone,busy:[],cap:15,now:Date.parse(sentAt)});
  assert.deepEqual(slots.map(s=>s.day),[3,7,15]);
  assert.equal(slots[0].at,'2027-01-04T10:00:00.000Z','day 3 is Monday 4 Jan, 11:00 Copenhagen, no earlier than 3 days after the send');
  for(const s of slots){assert.ok(!/Sat|Sun/.test(local(s.at)));const h=+local(s.at).split(' ')[1].slice(0,2);assert.ok(h>=9&&h<17);}
  const busy=[Date.parse('2027-01-04T10:00:00Z')];
  assert.equal(planSlots({sentAt,zone,busy,cap:15,now:Date.parse(sentAt)})[0].at,'2027-01-04T10:30:00.000Z','30 minutes from other sends');
  const full=Array.from({length:15},(_,i)=>Date.parse('2027-01-04T08:00:00Z')+i*1800000);
  assert.equal(planSlots({sentAt,zone,busy:full,cap:15,now:Date.parse(sentAt)})[0].at.slice(0,10),'2027-01-05','a full day moves to the next one');
  assert.throws(()=>planSlots({sentAt,zone,busy:[],cap:0,now:Date.parse(sentAt)}),/schedule_limit/);
});

// A stand-in for the Supabase client: answers by table, records writes.
function fakeDb(tables){
  const writes=[];
  const from=table=>{
    let op='select',payload;
    const b={select:()=>b,eq:()=>b,is:()=>b,gt:()=>b,gte:()=>b,in:()=>b,order:()=>b,limit:()=>b,
      update:p=>{op='update';payload=p;return b;},insert:p=>{writes.push([table,'insert',p]);return Promise.resolve({error:null});},
      maybeSingle:()=>Promise.resolve({data:(tables[table]||[])[0]||null,error:null}),
      then:(ok,bad)=>{if(op==='update')writes.push([table,'update',payload]);const data=op==='update'?[{id:'x'}]:(tables[table]||[]);return Promise.resolve({data,error:null}).then(ok,bad);}};
    return b;
  };
  const rpcs=[];
  return {db:{from,rpc:async(name,args)=>{rpcs.push([name,args]);return {error:null};}},writes,rpcs};
}

const lead={id:'l1',company:'Harbor & Pine',email:'mikkel@harborpine.dk',status:'Pitched',emailStage:'Sent',opportunity:'Site relaunch',notes:'New Copenhagen studio; site on a 2021 template.'};
const base=()=>({
  creative_os_outbox:[{id:'o1',owner_id:'own',lead_id:'l1',mailbox:'sagorika@satavuestudio.com',recipient:'mikkel@harborpine.dk',attempted_at:'2027-01-01T09:40:00Z'}],
  creative_os_workspaces:[{document:{leads:[lead]}}],
  creative_os_send_queue:[{timezone:zone,scheduled_at:'2027-01-01T09:40:00Z'}],
  creative_os_mailbox_settings:[{daily_limit:15}],
  creative_os_reply_holds:[],creative_os_bookings:[]
});
const env={APP_URL:'https://app.example',OUTREACH_POSTAL_ADDRESS:'1 Studio Road'};
const now=Date.parse('2027-01-01T10:00:00Z');

test('a sent first email gets three Claude follow-ups enrolled without review',async()=>{
  const {db,rpcs,writes}=fakeDb(base());
  // The third outbox read is the follow-up existence check: answer it with no rows.
  let calls=0;const from=db.from;db.from=table=>{const b=from(table);if(table==='creative_os_outbox'){calls++;if(calls===3){const then=b.then;b.then=(ok,bad)=>Promise.resolve({data:[],error:null}).then(ok,bad);}}return b;};
  const steps=[];
  const result=await autoEnrol({db,env,now,allowed:()=>true,write:async(owner,evidence,doc,step)=>{steps.push(step);return {body:'Follow-up '+step};}});
  assert.deepEqual(result,{state:'enrolled',id:'o1'});
  assert.deepEqual(steps,[3,7,15]);
  assert.equal(rpcs[0][0],'enrol_creative_os_sequence');
  assert.equal(rpcs[0][1].p_zone,zone);
  assert.equal(rpcs[0][1].p_items.length,3);
  assert.match(rpcs[0][1].p_items[0].body,/^Follow-up 3\n\n—\nSatavue\n1 Studio Road\nStop outreach emails: https:\/\/app\.example\/api\/outreach\/unsubscribe\?token=[a-f0-9]{64}$/);
  assert.equal(writes[0][2].auto_enrol_at,new Date(now).toISOString(),'marked before drafting, so it is tried once');
});

test('replies, bookings and the internal-only switch stop auto follow-ups without drafting',async()=>{
  const never=async()=>{throw Error('should not draft');};
  for(const [patch,reason] of [[{creative_os_reply_holds:[{lead_id:'l1'}]},'held'],[{creative_os_bookings:[{email:'mikkel@harborpine.dk'}]},'held']]){
    const {db}=fakeDb({...base(),...patch});
    let calls=0;const from=db.from;db.from=table=>{const b=from(table);if(table==='creative_os_outbox'&&++calls===3)b.then=(ok,bad)=>Promise.resolve({data:[],error:null}).then(ok,bad);return b;};
    assert.deepEqual(await autoEnrol({db,env,now,allowed:()=>true,write:never}),{state:'skipped',reason});
  }
  const {db,writes}=fakeDb(base());
  assert.deepEqual(await autoEnrol({db,env,now,allowed:()=>false,write:never}),{state:'skipped',reason:'internal_only'});
  assert.ok(!writes.some(w=>w[0]==='creative_os_alerts'),'expected skips raise no alert');
  const failing=fakeDb(base());
  let calls=0;const from=failing.db.from;failing.db.from=table=>{const b=from(table);if(table==='creative_os_outbox'&&++calls===3)b.then=(ok,bad)=>Promise.resolve({data:[],error:null}).then(ok,bad);return b;};
  assert.deepEqual(await autoEnrol({db:failing.db,env,now,allowed:()=>true,write:async()=>{throw Error('Claude could not');}}),{state:'skipped',reason:'drafting_failed'});
  assert.ok(failing.writes.some(w=>w[0]==='creative_os_alerts'&&/Follow-ups not scheduled/.test(w[2].title)),'a failure tells the owner');
});
