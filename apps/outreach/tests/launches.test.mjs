import test from 'node:test';
import assert from 'node:assert/strict';
import {launchTitle, parseShowHn, scanLaunches} from '../lib/launches.mjs';
import {toSignals, reviewQueue, leadFor} from '../lib/prospects.mjs';

const now = Date.parse('2026-12-13T12:00:00Z');
const hit = (over = {}) => ({objectID: '4242', title: 'Show HN: Lumen – AI dashboard for B2B support teams', url: 'https://lumen.app', points: 120, created_at: '2026-12-12T09:00:00Z', ...over});

test('Show HN titles give the product name and pitch', () => {
  assert.deepEqual(launchTitle('Show HN: Lumen – AI dashboard for B2B support teams'), {name: 'Lumen', pitch: 'AI dashboard for B2B support teams'});
  assert.deepEqual(launchTitle('Show HN: Acme: invoices that chase themselves'), {name: 'Acme', pitch: 'invoices that chase themselves'});
  assert.equal(launchTitle('Show HN: I made a thing').name, '');
});

test('launches of products with their own site become project prospects; code and hobby posts are dropped', () => {
  const rows = parseShowHn({hits: [hit(), hit({objectID: '1', url: 'https://github.com/x/y', title: 'Show HN: Fastq – a queue library'}),
    hit({objectID: '2', title: 'Show HN: Tiny – an open-source CLI for notes', url: 'https://tiny.dev'}), hit({objectID: '3', url: 'http://plain.example'}),
    hit({objectID: '4', title: 'Show HN: I built a weekend thing'})]}, now);
  assert.deepEqual(rows.map(r => r.company), ['Lumen']);
  assert.equal(rows[0].score, 80);
  assert.equal(rows[0].url, 'https://news.ycombinator.com/item?id=4242');
  assert.match(rows[0].excerpt, /^https:\/\/lumen\.app · /);

  const [signal] = toSignals({launches: rows}, now);
  assert.equal(signal.kind, 'launch');
  assert.equal(signal.offer, 'project');
  const seen = new Date(now - 3600000).toISOString();
  const [item] = reviewQueue([{...signal, id: '1', first_seen: seen, last_seen: seen}], [], new Set(), now);
  assert.equal(item.kind, 'launch');
  const lead = leadFor({id: 'c', name: 'Lumen', domain: 'lumen.app'}, [signal], [], 'l1');
  assert.match(lead.source, /^Product launch · Show HN/);
  assert.match(lead.notes, /Product launch: look at the launch page/);
  assert(!reviewQueue([{...signal, id: '1', published_at: '2026-11-01T00:00:00Z', first_seen: seen, last_seen: seen}], [], new Set(), now).length, 'launches older than three weeks drop out');
});

test('the launch scan asks HN for the last two weeks and reports an outage', async () => {
  let asked;
  const ok = await scanLaunches(async url => { asked = url; return {ok: true, json: async () => ({hits: [hit()]})}; }, now);
  assert.equal(ok.launches.length, 1);
  assert.match(asked, /tags=show_hn/);
  assert.match(decodeURIComponent(asked), /created_at_i>\d+,points>=5/);
  assert.deepEqual((await scanLaunches(async () => ({ok: false}), now)).failed, ['Show HN']);
});
