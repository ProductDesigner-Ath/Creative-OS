import test from 'node:test';
import assert from 'node:assert/strict';
import {platformOfLead, outcomeOf, resultsBy, sourceWeights, weeklyReport, MIN_DECIDED} from '../lib/results.mjs';
import {reviewQueue} from '../lib/prospects.mjs';

const now = Date.parse('2026-12-13T12:00:00Z');
const iso = days => new Date(now - days * 86400000).toISOString();

test('leads map back to their source and outcomes follow the furthest stage reached', () => {
  assert.equal(platformOfLead({source: 'Funding signal · Y Combinator'}), 'Y Combinator');
  assert.equal(platformOfLead({source: 'Lead Desk CSV'}), 'Lead Desk CSV');
  assert.equal(platformOfLead({}), 'Manual');
  assert.deepEqual(outcomeOf({id: 'a', status: 'Won'}), {contacted: true, replied: true, meeting: true, won: true, lost: false});
  assert.deepEqual(outcomeOf({id: 'b', status: 'New', emailStage: 'Ready for review'}), {contacted: false, replied: false, meeting: false, won: false, lost: false});
  assert.equal(outcomeOf({id: 'c', status: 'New'}, new Set(['c'])).contacted, true, 'a sent email counts');
  assert.equal(outcomeOf({id: 'd', status: 'New'}, new Set(['d']), new Set(['d'])).replied, true, 'a Gmail reply counts');
});

test('results per source and per offer count prospects, decisions and outcomes', () => {
  const signals = [{company_key: 'a', platform: 'Y Combinator', offer: 'subscription'}, {company_key: 'b', platform: 'Y Combinator', offer: 'subscription'},
    {company_key: 'c', platform: 'Hacker News', offer: 'project'}];
  const reviews = [{company_key: 'a', decision: 'accepted'}, {company_key: 'b', decision: 'dismissed'}, {company_key: 'c', decision: 'accepted'}];
  const leads = [{id: '1', source: 'Funding signal · Y Combinator', offer: 'subscription', status: 'Replied'},
    {id: '2', source: 'Public request · Hacker News', offer: 'project', status: 'Won'}, {id: 'sample-1', source: 'Funding signal · Y Combinator', status: 'Won'}];
  const rows = resultsBy('platform', {leads, signals, reviews});
  assert.deepEqual(rows.map(r => [r.key, r.found, r.accepted, r.dismissed, r.contacted, r.replied, r.won, r.acceptRate, r.replyRate]),
    [['Hacker News', 1, 1, 0, 1, 1, 1, 100, 100], ['Y Combinator', 2, 1, 1, 1, 1, 0, 50, 100]]);
  assert.deepEqual(resultsBy('offer', {leads, signals, reviews}).map(r => [r.key, r.won]), [['project', 1], ['subscription', 0]]);
});

test('sources that convert get a bounded boost once there is enough evidence, and the queue explains it', () => {
  const row = (key, accepted, dismissed, contacted, replied) => ({key, accepted, dismissed, contacted, replied});
  const weights = sourceWeights([row('Y Combinator', 9, 3, 10, 4), row('Contracts Finder', 1, 11, 10, 0), row('New', 1, 0, 0, 0)]);
  assert(weights.get('Y Combinator').bonus > 0);
  assert.match(weights.get('Y Combinator').label, /accept this source often.*Replies above average/);
  assert(weights.get('Contracts Finder').bonus < 0);
  assert(!weights.has('New'), 'no nudge until a source has ' + MIN_DECIDED + ' decisions');
  for (const w of weights.values()) assert(Math.abs(w.bonus) <= 15);

  const seen = iso(0.1);
  const signals = [{id: '1', kind: 'funding', platform: 'Y Combinator', company: 'A', company_key: 'a', score: 60, reasons: 'YC-backed +45', offer: 'subscription', first_seen: seen, last_seen: seen, published_at: null}];
  const plain = reviewQueue(signals, [], new Set(), now)[0];
  const tuned = reviewQueue(signals, [], new Set(), now, weights)[0];
  assert.equal(tuned.score, plain.score + weights.get('Y Combinator').bonus);
  assert.match(tuned.why, /accept this source often/);
});

test('the weekly report compares this week with last week and names the best replying source', () => {
  const report = weeklyReport({now,
    signals: [{company_key: 'a', first_seen: iso(1)}, {company_key: 'a', first_seen: iso(2)}, {company_key: 'b', first_seen: iso(9)}],
    reviews: [{decision: 'accepted', decided_at: iso(1)}, {decision: 'dismissed', decided_at: iso(3)}, {decision: 'accepted', decided_at: iso(10)}],
    history: [{status: 'sent', attempted_at: iso(2), lead_id: '1'}, {status: 'sent', attempted_at: iso(8), lead_id: '2'}, {status: 'sent', attempted_at: iso(8), lead_id: '3'}],
    leads: [{id: '1', source: 'Funding signal · Y Combinator', status: 'Replied'}, {id: '2', source: 'Funding signal · Y Combinator', status: 'Call booked'},
      {id: '3', source: 'Funding signal · Y Combinator', status: 'New'}],
    sent: new Set(['1', '2', '3'])});
  assert.deepEqual(report.thisWeek, {found: 1, accepted: 1, dismissed: 1, emailsSent: 1});
  assert.deepEqual(report.lastWeek, {found: 1, accepted: 1, dismissed: 0, emailsSent: 2});
  assert.deepEqual(report.toDate, {contacted: 3, replied: 2, meetings: 1, won: 0});
  assert.deepEqual(report.bestSource, {key: 'Y Combinator', replyRate: 67, contacted: 3});
});
