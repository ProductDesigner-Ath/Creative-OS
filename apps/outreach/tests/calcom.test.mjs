import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {events} from '../api/calcom.js';

test('Cal.com validates exact bytes and maps booking lifecycle',()=>{
  for(const triggerEvent of ['BOOKING_CREATED','BOOKING_RESCHEDULED','BOOKING_CANCELLED']){
    const raw=Buffer.from(JSON.stringify({triggerEvent,payload:{uid:'new',rescheduleUid:'old',attendees:[{email:'a@example.com'}],startTime:'2026-12-10T12:00:00Z'}}));
    const sig=createHmac('sha256','test').update(raw).digest('hex');
    assert.equal(events(Buffer.concat([raw,Buffer.from(' ')]),sig,'test'),null);
    const rows=events(raw,sig,'test');
    assert.equal(rows[0].p_invitee,'calcom:new');
    assert.equal(rows[0].p_cancel,triggerEvent==='BOOKING_CANCELLED');
    if(triggerEvent==='BOOKING_RESCHEDULED'){
      assert.equal(rows[1].p_invitee,'calcom:old');
      assert.equal(rows[1].p_cancel,true);
    }
  }
});
