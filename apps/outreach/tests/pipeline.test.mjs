import test from 'node:test';
import assert from 'node:assert/strict';
import {companies,attentionReason,upcoming,localTime} from '../lib/pipeline.mjs';
import {normalizeLead,mergeLeads} from '../model.mjs';

test('multiple named contacts without emails survive import and group by company',()=>{
  const first=normalizeLead({company:'Studio A',contact:'Ari'},'a');
  const second=normalizeLead({company:'STUDIO   A',contact:'Jo',LinkedIn:'https://example.org/jo',Department:'Marketing'},'b');
  const merged=mergeLeads([first],[second,first]);
  assert.equal(merged.added,1);
  assert.equal(merged.skipped,1);
  assert.deepEqual(companies(merged.leads),[[first,second]]);
  assert.equal(second.linkedin,'https://example.org/jo');
  assert.equal(second.department,'Marketing');
});

test('prioritise bookings and replies over stale follow-ups',()=>{
  const lead={status:'Call booked',emailStage:'Follow-up due'};
  assert.equal(attentionReason(lead),'Add meeting time');
  assert.equal(attentionReason({...lead,status:'Replied'}),'Review reply');
  assert.equal(attentionReason({...lead,status:'Lost'}),'');
});

test('show only future booked calls in chronological order with local time round trip',()=>{
  const early={status:'Call booked',meetingAt:'2026-12-05T12:00:00Z'};
  const late={...early,meetingAt:'2026-12-08T12:00:00Z'};
  assert.deepEqual(upcoming([late,early,{...early,status:'Lost'},{...early,meetingAt:'invalid'}],Date.parse('2026-12-04')),[early,late]);
  assert.equal(Date.parse(localTime(early.meetingAt)),Date.parse(early.meetingAt));
});
