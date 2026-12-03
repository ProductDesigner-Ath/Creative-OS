import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {parseBooking} from '../api/calendly.js';
import {sequenceRows} from '../lib/sequences.mjs';
import {discover} from '../lib/discovery.mjs';
import {claudeDraft} from '../lib/claude-drafts.mjs';

test('Calendly validates raw bytes, timestamp and signature',()=>{
  const raw=Buffer.from(JSON.stringify({event:'invitee.created',payload:{uri:'inv1',email:'a@example.org',scheduled_event:{start_time:'2026-12-09T00:00:00Z'}}}));
  const key='test-only';
  const signature='t=1000,v1='+createHmac('sha256',key).update('1000.').update(raw).digest('hex');
  assert.equal(parseBooking(raw,signature,key,1000000).p_email,'a@example.org');
  assert.equal(parseBooking(raw,signature,key,1500000),null);
  assert.equal(parseBooking(Buffer.concat([raw,Buffer.from(' ')]),signature,key,1000000),null);
});

test('follow-up dates use day zero and hold when a colleague replies or books',()=>{
  const lead={id:'a',company:'Studio A',email:'a@example.org'};
  const history=[0,3,7,15].map(day=>({lead_id:'a',recipient:lead.email,status:'sent',attempted_at:new Date(day*86400000).toISOString()}));
  for(const [index,day] of [3,7,15].entries()){
    const rows=sequenceRows([lead],history.slice(0,index+1),day*86400000);
    assert.equal(rows[0].due,day*86400000);
    assert.equal(rows[0].state,'Due');
  }
  assert.equal(sequenceRows([lead],history)[0].state,'Complete');
  for(const status of ['Replied','Call booked']){
    assert.equal(sequenceRows([lead,{id:'b',company:'studio  a',status}],history.slice(0,1))[0].state,'Paused');
  }
});

test('discovery rejects arbitrary market input and groups duplicate source rows',async()=>{
  await assert.rejects(discover('invalid',0),/invalid_search/);
  const row={company:{value:'http://www.wikidata.org/entity/Q1'},companyLabel:{value:'Example'},countryLabel:{value:'Austria'},website:{value:'https://example.org'}};
  const companies=await discover('EU',0,async()=>({ok:true,json:async()=>({results:{bindings:[row,row]}})}));
  assert.equal(companies.length,1);
  assert.deepEqual(companies[0].people,[]);
});

test('Claude includes active knowledge and excludes archived entries',async()=>{
  const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:null})};
  const doc={knowledge:[{active:true,text:'warm'}, {active:false,text:'archived'}]};
  const draft=await claudeDraft({from:()=>chain},'owner',{ANTHROPIC_API_KEY:'fixture',ANTHROPIC_MODEL:'fixture'},{company:'Example'},doc,7,async input=>{
    assert.match(input[0].content,/warm/);
    assert.doesNotMatch(input[0].content,/archived/);
    return {reply:'',draft:{subject:'Example',body:'Hello'}};
  });
  assert.equal(draft.body,'Hello');
});
