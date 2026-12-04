import test from 'node:test';
import assert from 'node:assert/strict';
import {timingIssue} from '../lib/sequences.mjs';
test('follow-ups respect original send, expiry and local weekday hours',()=>{
 const first='2026-12-04T10:00';
 const check=(day,at)=>timingIssue(first,day,at,Date.parse(first));
 assert.equal(check(3,'2026-12-07T10:00'),'');
 assert.ok(check(3,'2026-12-07T09:59'));
 assert.ok(check(3,'2026-12-11T10:00'));
 assert.ok(check(7,'2026-12-11T17:00'));
 assert.ok(check(15,'2026-12-19T11:00'));
 assert.equal(check(15,'2026-12-21T10:00'),'');
 assert.match(timingIssue(first,3,'',Date.parse('2026-12-14T12:00')),/expired/);
});
