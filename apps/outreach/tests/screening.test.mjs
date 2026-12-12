import test from 'node:test';
import assert from 'node:assert/strict';
import {needsScreen, arrangeQueue, screenWithClaude, runScreening, screenInput} from '../lib/screening.mjs';

const item = (key, score, seen = '2026-12-11T00:00:00Z') => ({companyKey: key, company: key.toUpperCase(), score, offer: 'subscription', why: 'x', firstSeen: seen,
  signals: [{kind: 'funding', platform: 'TechCrunch', title: key + ' raises $5M seed', excerpt: 'B2B SaaS', location: 'USA', first_seen: seen}]});
const queue = [item('a', 60), item('b', 80), item('c', 70, '2026-12-12T00:00:00Z'), item('d', 50)];
const screen = (key, verdict, fit, at = '2026-12-11T06:00:00Z') => ({company_key: key, verdict, fit, reason: verdict + ' reason', evidence_at: '2026-12-11T00:00:00Z', screened_at: at});

test('only unscreened prospects or ones with new evidence are screened, best first', () => {
  const screens = [screen('a', 'pick', 90), screen('c', 'skip', 10)];
  assert.deepEqual(needsScreen(queue, screens).map(i => i.companyKey), ['b', 'c', 'd'], 'c has evidence newer than its screen');
  assert.deepEqual(needsScreen(queue, screens, 1).map(i => i.companyKey), ['b']);
  assert.deepEqual(Object.keys(screenInput(queue[0])), ['key', 'company', 'offer', 'score', 'why', 'evidence']);
});

test('picks lead the queue, skips stay visible with their reason, unscreened items stay in the queue', () => {
  const {picks, queue: rest, screenedOut} = arrangeQueue(queue, [screen('a', 'pick', 70), screen('b', 'pick', 95), screen('c', 'skip', 5), screen('d', 'maybe', 50)]);
  assert.deepEqual(picks.map(p => p.companyKey), ['b', 'a']);
  assert.deepEqual(rest.map(p => p.companyKey), ['d']);
  assert.equal(rest[0].screen.verdict, 'maybe');
  assert.deepEqual(screenedOut.map(p => [p.companyKey, p.screen.reason]), [['c', 'skip reason']]);
  assert.equal(arrangeQueue(queue, []).queue.length, 4, 'everything shows when nothing is screened');
  assert.equal(arrangeQueue(queue, queue.map(q => screen(q.companyKey, 'pick', 80)), 2).picks.length, 2);
});

test('the Claude screen keeps only known keys and clamps values', async () => {
  let sent;
  const fetcher = async (url, opts) => { sent = JSON.parse(opts.body); return {ok: true, json: async () => ({content: [{type: 'text', text: JSON.stringify({results: [
    {key: 'a', verdict: 'pick', fit: 140, reason: 'Funded SaaS'}, {key: 'zzz', verdict: 'pick', fit: 90, reason: 'unknown'}, {key: 'b', verdict: 'nope', fit: 1, reason: ''}]})}]})}; };
  const rows = await screenWithClaude([queue[0], queue[1]], {apiKey: 'k', model: 'claude-test'}, fetcher);
  assert.deepEqual(rows, [{company_key: 'a', verdict: 'pick', fit: 100, reason: 'Funded SaaS'}]);
  assert.equal(sent.model, 'claude-test');
  assert.match(sent.system, /Seed to Series B/);
  assert.equal(sent.output_config.format.type, 'json_schema');
  await assert.rejects(screenWithClaude([queue[0]], {apiKey: 'k', model: 'm'}, async () => ({ok: false})), /screen_failed/);
});

test('a screening run batches, stores verdicts with their evidence time and needs a Claude connection', async () => {
  const stored = [];
  const db = {from: () => ({upsert: async (rows, opts) => { assert.equal(opts.onConflict, 'owner_id,company_key'); stored.push(...rows); return {}; }})};
  const many = Array.from({length: 20}, (_, i) => item('k' + i, 50 + i));
  const batches = [];
  const result = await runScreening({db, owner: 'o1', env: {}, queue: many, screens: [], now: Date.parse('2026-12-12T09:00:00Z'),
    connect: async () => ({apiKey: 'k', model: 'm'}),
    screen: async batch => { batches.push(batch.length); return batch.map(b => ({company_key: b.companyKey, verdict: 'maybe', fit: 50, reason: 'r'})); }});
  assert.deepEqual(batches, [15, 5]);
  assert.equal(result.screened, 20);
  assert.equal(stored[0].owner_id, 'o1');
  assert.equal(stored[0].evidence_at, '2026-12-11T00:00:00Z');
  assert.deepEqual(await runScreening({db, owner: 'o1', env: {}, queue: [], screens: []}), {screened: 0});
  await assert.rejects(runScreening({db, owner: 'o1', env: {}, queue: many, screens: [], connect: async () => { throw Error('not_configured'); }}), /not_configured/);
});
