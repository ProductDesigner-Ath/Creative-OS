import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {toSignals, reviewQueue, pickContacts, leadFor, sourceStats, domainOf, HIRING_CAP, CONTRACT_CAP} from '../lib/prospects.mjs';
import {createLeadsHandler, hunterSearch} from '../lib/leads-server.mjs';

const now = Date.parse('2026-12-11T12:00:00Z');
const owner = '00000000-0000-0000-0000-000000000001', other = '00000000-0000-0000-0000-000000000002';
const feed = {
  posts: [
    {eligible: true, source: 'Hacker News', listing: 'https://news.ycombinator.com/item?id=1', author: 'founder1', channel: 'Public request', text: 'Looking for a motion designer for our launch video, paid contract', service: 'Motion design', score: 100, why: 'Direct request +35', date: '2026-12-10T10:00:00Z'},
    {eligible: false, source: 'Mastodon', listing: 'https://mastodon.social/@x/2', text: 'We offer design services', score: 0, date: '2026-12-10T10:00:00Z'}
  ],
  jobs: [
    {company: 'Acme', title: 'Senior Product Designer', source: 'https://jobs.lever.co/acme/1', published: '2026-12-05T00:00:00Z', location: 'Remote', priority: 'Review first'},
    {company: 'Acme', title: 'Brand Designer', source: 'https://jobs.lever.co/acme/2', published: '2026-11-01T00:00:00Z', location: 'Remote', priority: 'Hiring signal only'},
    {company: 'Blocked Co', title: 'Web Designer', source: 'https://boards.greenhouse.io/blocked/3', published: '2026-12-01T00:00:00Z', location: 'Berlin', priority: 'Check restrictions'}
  ],
  tenders: [{company: 'City of Example', title: 'Website redesign RFP', due: '2026-12-30', url: 'https://example.org/rfp.pdf'}]
};

test('scan items become signals; hiring stays a capped research signal and ineligible posts are dropped', () => {
  const rows = toSignals(feed, now);
  assert.equal(rows.length, 5);
  const hiring = rows.filter(r => r.kind === 'hiring');
  const contract = hiring.find(r => r.url.endsWith('/acme/1'));
  assert.equal(contract.offer, 'project');
  assert(contract.score <= CONTRACT_CAP && contract.reasons.startsWith('Contract role'));
  assert(hiring.filter(r => r !== contract).every(r => r.score <= HIRING_CAP && r.offer === 'subscription' && r.reasons.startsWith('Hiring signal only')));
  assert.equal(rows.find(r => r.kind === 'request').offer, 'project');
  assert.equal(rows.find(r => r.kind === 'hiring' && r.company === 'Acme').platform, 'Lever');
  assert.equal(rows.find(r => r.kind === 'tender').deadline, '2026-12-30');
  assert.equal(rows.find(r => r.kind === 'request').company_key, 'founder1 (hacker news)');
  assert(rows.every(r => r.url.startsWith('https://')));
});

test('review queue ranks direct requests first and hides handled, stale and snoozed companies', () => {
  const at = new Date(now - 3600000).toISOString();
  const signals = toSignals(feed, now).map((r, i) => ({...r, id: String(i), first_seen: at, last_seen: at}));
  let queue = reviewQueue(signals, [], new Set(), now);
  assert.deepEqual(queue.map(q => q.kind), ['request', 'tender', 'hiring', 'hiring']);
  const acme = queue.find(q => q.companyKey === 'acme');
  assert.equal(acme.signals.length, 2);
  assert.match(acme.why, /2 creative roles open \+5/);
  assert(acme.score <= CONTRACT_CAP + 10);

  queue = reviewQueue(signals, [{company_key: 'acme', decision: 'dismissed', decided_at: new Date(now).toISOString()}], new Set(['city of example']), now);
  assert(!queue.some(q => q.companyKey === 'acme' || q.companyKey === 'city of example'));
  const later = signals.map(s => s.company_key === 'acme' ? {...s, first_seen: new Date(now + 1000).toISOString()} : s);
  assert(reviewQueue(later, [{company_key: 'acme', decision: 'dismissed', decided_at: new Date(now).toISOString()}], new Set(), now + 2000).some(q => q.companyKey === 'acme'), 'new evidence resurfaces a dismissed company');
  assert(!reviewQueue(signals, [{company_key: 'acme', decision: 'snoozed', snoozed_until: new Date(now + 86400000).toISOString()}], new Set(), now).some(q => q.companyKey === 'acme'));
  const stale = signals.map(s => ({...s, last_seen: new Date(now - 5 * 86400000).toISOString()}));
  assert(!reviewQueue(stale, [], new Set(), now).some(q => q.kind === 'hiring'), 'postings no longer listed drop out');
});

test('contact picks keep decision makers, skip generic and invalid addresses, and cap at five', () => {
  const emails = [
    {value: 'Ceo@Acme.com', first_name: 'Ana', last_name: 'Lee', position: 'CEO', type: 'personal', confidence: 90, verification: {status: 'valid'}, decision_maker: true},
    {value: 'info@acme.com', first_name: 'Info', type: 'generic', position: 'Head', verification: {status: 'valid'}},
    {value: 'bad@acme.com', first_name: 'Bad', position: 'Design Lead', type: 'personal', verification: {status: 'invalid'}},
    {value: 'ops@acme.com', first_name: 'Ops', position: 'Accountant', type: 'personal', verification: {status: 'valid'}},
    ...Array.from({length: 6}, (_, i) => ({value: `d${i}@acme.com`, first_name: 'D' + i, position: 'Product Designer', type: 'personal', confidence: 50 + i, verification: {status: 'accept_all'}, linkedin: 'handle' + i}))
  ];
  const picked = pickContacts({domain: 'acme.com', emails});
  assert.equal(picked.length, 5);
  assert.deepEqual(picked[0], {name: 'Ana Lee', role: 'CEO', email: 'ceo@acme.com', email_status: 'verified', linkedin: '', source: 'Hunter', source_url: '', confidence: 90});
  assert(!picked.some(p => ['info@acme.com', 'bad@acme.com', 'ops@acme.com'].includes(p.email)));
  assert.equal(picked[1].email_status, 'risky');
  assert.match(picked[1].linkedin, /^https:\/\/www\.linkedin\.com\/in\//);
});

test('accepted hiring companies become research leads with evidence, never approved outreach', () => {
  const signals = toSignals(feed, now).filter(s => s.company === 'Acme' && s.offer === 'subscription');
  const lead = leadFor({id: 'c1', name: 'Acme', domain: 'acme.com'}, signals, [], 'lead-1');
  assert.equal(lead.status, 'New');
  assert.equal(lead.emailStage, 'Researching');
  assert.equal(lead.nextAction, 'Find decision makers');
  assert.match(lead.notes, /Hiring signal only/);
  assert.match(lead.notes, /jobs\.lever\.co\/acme\/2/);
  assert.equal(lead.website, 'https://acme.com');
  assert(lead.score <= HIRING_CAP);
  const withContact = leadFor({id: 'c1', name: 'Acme', domain: ''}, signals, [{name: 'Ana', email: 'ana@acme.com', email_status: 'verified'}], 'lead-2');
  assert.equal(withContact.email, 'ana@acme.com');
  assert.equal(withContact.verification, 'Verified');
});

test('source stats count companies and decisions per platform', () => {
  const signals = toSignals(feed, now);
  const stats = sourceStats(signals, [{company_key: 'acme', decision: 'accepted'}]);
  const lever = stats.find(s => s.platform === 'Lever');
  assert.deepEqual(lever, {kind: 'hiring', platform: 'Lever', signals: 2, companies: 1, accepted: 1, dismissed: 0});
  assert.equal(stats[0].platform, 'Lever');
  assert.equal(domainOf('https://www.Acme.com/careers'), 'acme.com');
  assert.equal(domainOf('not a domain'), '');
});

test('Hunter lookups need a server key and fail closed on provider errors', async () => {
  await assert.rejects(hunterSearch('acme.com', {}), /hunter_setup/);
  await assert.rejects(hunterSearch('acme.com', {HUNTER_API_KEY: 'k'}, async () => ({ok: false})), /hunter_error/);
  const found = await hunterSearch('acme.com', {HUNTER_API_KEY: 'k'}, async (url, opts) => {
    assert.match(url, /domain=acme\.com/); assert.equal(opts.headers['X-API-KEY'], 'k'); assert.equal(opts.redirect, 'error');
    return {ok: true, json: async () => ({data: {domain: 'acme.com', emails: [{value: 'a@acme.com', first_name: 'A', position: 'Founder', type: 'personal', verification: {status: 'valid'}}]}})};
  });
  assert.equal(found.length, 1);
});

test('lead endpoints require sign-in, same-origin writes and known actions', async () => {
  const env = {APP_URL: 'https://creative.example', SUPABASE_URL: 'https://demo.supabase.co', SUPABASE_SECRET_KEY: 'server-private'};
  const response = () => ({headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(v) { this.body = v; }});
  const db = {auth: {getUser: async () => ({error: {message: 'bad'}})}};
  const handler = createLeadsHandler({env, makeDb: () => db});
  let res = response(); await handler({method: 'GET', query: {action: 'prospects'}, headers: {}}, res); assert.equal(res.statusCode, 401);
  res = response(); await handler({method: 'POST', query: {action: 'review'}, headers: {origin: 'https://evil.example', authorization: 'Bearer x'}}, res); assert.equal(res.statusCode, 403);
  res = response(); await handler({method: 'GET', query: {action: 'drop-table'}, headers: {}}, res); assert.equal(res.statusCode, 404);
  res = response(); await handler({method: 'POST', query: {action: 'prospects'}, headers: {}}, res); assert.equal(res.statusCode, 405);
  res = response(); await createLeadsHandler({env: {...env, APP_URL: ''}, makeDb: () => db})({method: 'GET', query: {action: 'prospects'}, headers: {}}, res); assert.equal(res.statusCode, 503);
});

test('SQL keeps lead tables server-only, accepts idempotently and ties contacts to their owner', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$; insert into auth.users values ('${owner}'),('${other}');`);
    await db.exec(await readFile(new URL('../../../supabase/migrations/202612110001_lead_pipeline.sql', import.meta.url), 'utf8'));
    await db.exec(`insert into public.creative_os_signals(kind,platform,url,company,company_key) values ('tender','TED','https://ted.example/1','Lyon','lyon')`);
    await db.exec(await readFile(new URL('../../../supabase/migrations/202612110002_lead_sources.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../../supabase/migrations/202612120001_prospect_screens.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../../supabase/migrations/202612130001_launch_signals.sql', import.meta.url), 'utf8'));
    await db.exec(`insert into public.creative_os_signals(kind,platform,url,company,company_key,offer) values ('launch','Show HN','https://news.ycombinator.com/item?id=1','Lumen','lumen','project')`);
    await assert.rejects(db.exec(`insert into public.creative_os_prospect_screens(owner_id,company_key,verdict,fit,evidence_at) values ('${owner}','acme','great',50,now())`), /check/);
    assert.equal((await db.query(`select offer from public.creative_os_signals where url='https://ted.example/1'`)).rows[0].offer, 'project', 'existing tenders become projects');
    await db.exec(`insert into public.creative_os_signals(kind,platform,url,company,company_key,people) values ('funding','SEC Form D','https://sec.example/1','Nimbus','nimbus','[{"name":"Jo Park","role":"CEO"}]')`);
    await assert.rejects(db.exec(`insert into public.creative_os_signals(kind,platform,url,company,company_key,offer) values ('funding','X','https://x.example/2','N','n','retainer')`), /check/);
    const first = (await db.query(`select public.accept_creative_os_prospect('${owner}','acme','Acme','acme.com','Discover') id`)).rows[0].id;
    const again = (await db.query(`select public.accept_creative_os_prospect('${owner}','acme','Acme','','Discover') id`)).rows[0].id;
    assert.equal(first, again);
    assert.equal((await db.query(`select decision from public.creative_os_prospect_reviews where owner_id='${owner}'`)).rows[0].decision, 'accepted');
    await db.exec(`insert into public.creative_os_contacts(owner_id,company_id,name,email) values ('${owner}','${first}','Ana','ana@acme.com')`);
    await assert.rejects(db.exec(`insert into public.creative_os_contacts(owner_id,company_id,name,email) values ('${owner}','${first}','Ana 2','ana@acme.com')`), /duplicate|unique/);
    await db.exec(`insert into public.creative_os_contacts(owner_id,company_id,name) values ('${owner}','${first}','No email'),('${owner}','${first}','Also no email')`);
    await assert.rejects(db.exec(`insert into public.creative_os_contacts(owner_id,company_id,name,email) values ('${other}','${first}','Intruder','x@acme.com')`), /contact_company_owner/);
    await assert.rejects(db.exec(`insert into public.creative_os_contacts(owner_id,company_id,name,email) values ('${owner}','${first}','Caps','Upper@Acme.com')`), /check/);
    await assert.rejects(db.exec(`insert into public.creative_os_signals(kind,platform,url,company,company_key) values ('hiring','Lever','http://insecure.example','A','a')`), /check/);
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      for (const table of ['creative_os_signals', 'creative_os_companies', 'creative_os_contacts', 'creative_os_prospect_reviews', 'creative_os_discovery_runs', 'creative_os_prospect_screens'])
        await assert.rejects(db.query(`select * from public.${table}`), /permission denied/);
      await assert.rejects(db.query(`select public.accept_creative_os_prospect('${owner}','x','X','','')`), /permission denied/);
      await db.exec('reset role');
    }
  } finally { await db.close(); }
});

test('recording a scan upserts fresh signals, counts new ones and logs source errors', async () => {
  const calls = [];
  const table = name => {
    const chain = {
      select() { return chain; }, in(_, urls) { calls.push([name, 'in', urls.length]); return Promise.resolve({data: [{url: 'https://jobs.lever.co/acme/1'}]}); },
      upsert(rows, opts) { calls.push([name, 'upsert', rows, opts]); return Promise.resolve({}); },
      insert(row) { calls.push([name, 'insert', row]); return Promise.resolve({}); }
    };
    return chain;
  };
  const {recordScan} = await import('../lib/leads-server.mjs');
  const result = await recordScan({from: table}, {...feed, history: [{errors: [{company: 'Stripe', error: 'HTTP 500'}], failed: ['Mastodon'], tenders: 1}]}, 'scheduled', now);
  assert.deepEqual(result, {found: 5, new: 4});
  const upsert = calls.find(c => c[1] === 'upsert');
  assert.equal(upsert[3].onConflict, 'url');
  assert(upsert[2].every(r => r.last_seen === new Date(now).toISOString() && !('first_seen' in r)), 'first sighting is preserved on re-runs');
  const run = calls.find(c => c[1] === 'insert')[2];
  assert.deepEqual(run.errors, ['Stripe: HTTP 500', 'Mastodon unavailable']);
  assert.deepEqual(run.sources, {request: 1, hiring: 3, tender: 1});
});

test('funding and government tenders become signals with an offer track; projects that are won suggest the subscription', async () => {
  const {attentionReason} = await import('../lib/pipeline.mjs');
  const rows = toSignals({
    funding: [{platform: 'SEC Form D', url: 'https://www.sec.gov/Archives/edgar/data/1/000/x-index.htm', company: 'Nimbus Labs', title: 'Form D: $4,000,000 sold',
      excerpt: 'Austin, TX', service: '', location: 'USA', score: 70, reasons: 'New Form D +40', published_at: '2026-12-09T00:00:00Z', deadline: null,
      people: [{name: 'Jo Park', role: 'Executive Officer'}, {name: '', role: 'x'}]}],
    governmentTenders: [
      {company: 'Leeds City Council', title: 'Website redesign', due: '2026-12-28', url: 'https://www.contractsfinder.service.gov.uk/notice/1', region: 'UK', platform: 'Contracts Finder', value: '£40,000', excerpt: ''},
      {company: 'Ville de Lyon', title: 'Identité visuelle', due: null, url: 'https://ted.europa.eu/en/notice/-/detail/2', region: 'EU · FRA', platform: 'EU TED', value: '', excerpt: ''}],
    posts: [{eligible: true, source: 'Hacker News', listing: 'https://news.ycombinator.com/item?id=9', author: 'cto9', channel: 'Freelance request', text: 'Seeking a fractional design partner, ongoing monthly work', service: 'Product design', score: 80, why: 'Direct request', date: '2026-12-10T00:00:00Z'}]
  }, now);
  const funding = rows.find(r => r.kind === 'funding');
  assert.equal(funding.offer, 'subscription');
  assert.deepEqual(funding.people, [{name: 'Jo Park', role: 'Executive Officer'}]);
  const tenders = rows.filter(r => r.kind === 'tender');
  assert.equal(tenders.length, 2);
  assert(tenders.every(t => t.offer === 'project'));
  assert.equal(tenders.find(t => t.platform === 'EU TED').score, 60);
  assert.match(tenders[0].reasons, /^UK government/);
  assert.equal(rows.find(r => r.kind === 'request').offer, 'subscription', 'ongoing work is a subscription request');

  const at = new Date(now - 3600000).toISOString();
  const queue = reviewQueue(rows.map((r, i) => ({...r, id: 'f' + i, first_seen: at, last_seen: at})), [], new Set(), now);
  assert.deepEqual(queue.map(q => q.kind), ['request', 'funding', 'tender', 'tender']);
  const lead = leadFor({id: 'c2', name: 'Nimbus Labs', domain: ''}, [funding], [], 'lead-3');
  assert.equal(lead.offer, 'subscription');
  assert.match(lead.source, /^Funding signal · SEC Form D/);
  assert.match(lead.notes, /Funding signal: check their current design setup/);
  assert.equal(leadFor({id: 'c3', name: 'Leeds City Council', domain: ''}, [tenders[0]], [], 'l4').offer, 'project');

  assert.equal(attentionReason({status: 'Won', offer: 'project'}), 'Offer the design subscription');
  assert.equal(attentionReason({status: 'Won', offer: 'subscription'}), '');
});

test('a second Hunter key is used only when the first is out of credits or rejected', async () => {
  const seen = [];
  const get = status => async (url, opts) => { seen.push(opts.headers['X-API-KEY']); return opts.headers['X-API-KEY'] === 'one'
    ? {ok: false, status} : {ok: true, json: async () => ({data: {domain: 'acme.com', emails: [{value: 'a@acme.com', first_name: 'A', position: 'Founder', type: 'personal', verification: {status: 'valid'}}]}})}; };
  assert.equal((await hunterSearch('acme.com', {HUNTER_API_KEY: 'one', HUNTER_API_KEY_2: 'two'}, get(429))).length, 1);
  assert.deepEqual(seen, ['one', 'two']);
  await assert.rejects(hunterSearch('acme.com', {HUNTER_API_KEY: 'one', HUNTER_API_KEY_2: 'two'}, get(500)), /hunter_error/, 'server errors do not spend the second key');
  await assert.rejects(hunterSearch('acme.com', {HUNTER_API_KEY: 'one'}, get(429)), /hunter_error/);
  assert.equal((await hunterSearch('acme.com', {HUNTER_API_KEY_2: 'two'}, get(200))).length, 1);
});
