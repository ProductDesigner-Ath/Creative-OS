import test from 'node:test';
import assert from 'node:assert/strict';
import {parseYcBatch, recentBatches, scanYc, YC_LIMIT} from '../lib/yc.mjs';
import {checkEmail, disposableDomains} from '../lib/email-checks.mjs';
import {siteSignals, readSite} from '../lib/site-signals.mjs';
import {toSignals} from '../lib/prospects.mjs';

const now = Date.parse('2026-12-13T12:00:00Z');
const yc = (over = {}) => ({name: 'Tire Swing', slug: 'tire-swing', website: 'https://tireswing.ai', url: 'https://www.ycombinator.com/companies/tire-swing',
  all_locations: 'New York City, NY, USA', one_liner: 'AI for insurance claims', long_description: 'B2B software.', team_size: 3, industry: 'B2B',
  subindustry: 'B2B -> Productivity', tags: ['SaaS'], isHiring: true, nonprofit: false, batch: 'Fall 2026', status: 'Active',
  regions: ['United States of America', 'America / Canada'], stage: 'Early', ...over});

test('YC batches give recent, active, early software companies in our regions as funding signals', () => {
  assert.deepEqual(recentBatches(now).slice(0, 2).map(b => b.slug), ['fall-2026', 'summer-2026']);
  assert(!recentBatches(Date.parse('2026-02-01')).some(b => b.slug === 'spring-2026'), 'future batches are not requested');
  const rows = parseYcBatch([yc(), yc({name: 'Old', status: 'Inactive', url: 'https://www.ycombinator.com/companies/old'}),
    yc({name: 'Big', stage: 'Growth', url: 'https://www.ycombinator.com/companies/big'}),
    yc({name: 'Far', regions: ['India'], all_locations: 'Bengaluru, India', url: 'https://www.ycombinator.com/companies/far'}),
    yc({name: 'Bot', industry: 'Industrials', subindustry: 'Industrials -> Robotics', tags: ['Hardware'], url: 'https://www.ycombinator.com/companies/bot'})], Date.UTC(2026, 8, 1), now);
  assert.deepEqual(rows.map(r => r.company), ['Tire Swing']);
  assert.equal(rows[0].score, 85);
  assert.match(rows[0].excerpt, /^https:\/\/tireswing\.ai · /);
  const [signal] = toSignals({funding: rows}, now);
  assert.equal(signal.kind, 'funding');
  assert.equal(signal.offer, 'subscription');
  assert.equal(signal.platform, 'Y Combinator');
});

test('the YC scan skips missing batches, keeps the strongest and reports a failing source', async () => {
  const many = Array.from({length: 80}, (_, i) => yc({name: 'Co ' + i, isHiring: i % 2 === 0, url: 'https://www.ycombinator.com/companies/co-' + i}));
  const calls = [];
  const out = await scanYc(async url => { calls.push(url); return url.endsWith('fall-2026.json') ? {ok: true, status: 200, json: async () => many} : {ok: false, status: 404}; }, now);
  assert.equal(out.funding.length, YC_LIMIT);
  assert(out.funding.every((r, i, a) => i === 0 || a[i - 1].score >= r.score));
  assert.deepEqual(out.failed, []);
  assert(calls.every(u => u.startsWith('https://raw.githubusercontent.com/yc-oss/api/main/batches/')));
  assert.deepEqual((await scanYc(async () => ({ok: false, status: 500}), now)).failed, ['Y Combinator']);
});

test('email checks catch bad, throwaway and dead addresses without contacting a mail server', async () => {
  const mx = async domain => { if (domain === 'gone.example') throw Object.assign(Error('x'), {code: 'ENOTFOUND'}); if (domain === 'slow.example') throw Object.assign(Error('x'), {code: 'ETIMEOUT'}); return [{exchange: 'mx.' + domain, priority: 10}]; };
  assert(disposableDomains().size > 1000);
  assert(!disposableDomains().has('gmail.com'));
  assert.equal((await checkEmail('not an email', {lookup: mx})).status, 'invalid');
  assert.equal((await checkEmail('a@0-mail.com', {lookup: mx})).status, 'disposable');
  assert.equal((await checkEmail('a@gone.example', {lookup: mx})).status, 'no_mail');
  assert.equal((await checkEmail('a@gmail.com', {lookup: mx})).status, 'personal');
  const slow = await checkEmail('a@slow.example', {lookup: mx});
  assert.equal(slow.status, 'unknown'); assert(slow.ok, 'a DNS hiccup does not block a contact');
  assert.deepEqual(await checkEmail('Jo@Nimbus.io', {lookup: mx}), {ok: true, status: 'ok', note: ''});
});

test('homepage signals name the builder and flag dated sites', async () => {
  const old = '<html><head><script src="/js/jquery-1.11.3.min.js"></script></head><body><link href="https://site/wp-content/themes/x.css">© 2019 Acme</body></html>';
  assert.deepEqual(siteSignals(old, now), {builder: 'WordPress', dated: true, notes: ['Built on WordPress', 'Footer copyright says 2019', 'No mobile viewport tag', 'Uses an old jQuery']});
  const fresh = '<html><head><meta name="viewport" content="width=device-width"><meta name="generator" content="Framer 2a"></head><body>© 2026</body></html>';
  assert.deepEqual(siteSignals(fresh, now), {builder: 'Framer', dated: false, notes: ['Built on Framer']});

  const hops = [];
  const get = async (url, opts) => { hops.push(url); assert.equal(opts.redirect, 'manual');
    if (url === 'https://acme.com/') return {status: 301, headers: {get: () => 'https://www.acme.com/'}};
    return {ok: true, status: 200, headers: {get: () => 'text/html'}, text: async () => fresh}; };
  assert.equal((await readSite('acme.com', get, now)).builder, 'Framer');
  assert.deepEqual(hops, ['https://acme.com/', 'https://www.acme.com/']);
  assert.equal(await readSite('acme.com', async () => ({status: 302, headers: {get: () => 'http://10.0.0.1/'}}), now), null, 'never follows to plain http');
  assert.equal(await readSite('acme.com', async () => ({status: 302, headers: {get: () => 'https://127.0.0.1/'}}), now), null, 'never follows to an IP address');
  assert.equal(await readSite('', get, now), null);
});
