import test from 'node:test';
import assert from 'node:assert/strict';
import {zoneFor, bestContact, draftKind, directionFor, prepareLead} from '../lib/prepare.mjs';

const base = {id: 'l1', company: 'Nimbus Labs', source: 'Funding signal · SEC Form D', offer: 'subscription', status: 'New', emailStage: 'Researching',
  location: 'Austin, TEXAS', notes: 'Accepted from Discover.\nSEC Form D · $3,000,000', opportunity: 'Form D', email: '', contact: ''};
const contacts = [
  {name: 'Sam Lee', role: 'Designer', email: 'sam@nimbus.io', email_status: 'verified', confidence: 90},
  {name: 'Jo Park', role: 'CEO', email: 'jo@nimbus.io', email_status: 'verified', confidence: 70},
  {name: 'Ana Ruiz', role: 'Founder', email: 'ana@nimbus.io', email_status: 'risky', confidence: 99},
  {name: 'No Mail', role: 'CTO', email: null, email_status: 'unverified'}
];

test('time zones come from the lead location and stay empty when unknown', () => {
  assert.equal(zoneFor({location: 'Austin, TEXAS'}), 'America/Chicago');
  assert.equal(zoneFor({location: 'Remote', country: 'United Kingdom'}), 'Europe/London');
  assert.equal(zoneFor({location: 'Dubai, UAE'}), 'Asia/Dubai');
  assert.equal(zoneFor({location: 'EU · FRA'}), 'Europe/Berlin');
  assert.equal(zoneFor({location: 'Remote'}), '');
});

test('the best contact is a verified decision maker with an email', () => {
  assert.equal(bestContact(contacts).email, 'jo@nimbus.io');
  assert.equal(bestContact([contacts[3]]), null);
});

test('board requests without an email get a proposal; the offer track sets the direction', () => {
  assert.equal(draftKind({source: 'Public request · Hacker News', email: ''}), 'proposal');
  assert.equal(draftKind({source: 'Public request · Hacker News', email: 'a@b.co'}), 'email');
  assert.equal(draftKind(base), 'email');
  assert.match(directionFor({offer: 'project'}, 'email'), /rough quote/);
  assert.match(directionFor({offer: 'subscription'}, 'email'), /monthly subscription.*Do not mention prices or savings/);
  assert.match(directionFor({}, 'proposal'), /post on that board/);
});

test('preparing a lead fills the contact, zone and a draft ready for review, never sent', async () => {
  let asked;
  const draft = async (evidence, document, direction) => { asked = {evidence, direction}; return {subject: 'Design help after your raise', body: 'Hi Jo, ...', warnings: []}; };
  const {lead, fit, kind, warnings} = await prepareLead({lead: base, contacts, draft});
  assert.equal(lead.email, 'jo@nimbus.io');
  assert.equal(lead.timezone, 'America/Chicago');
  assert.equal(lead.emailStage, 'Ready for review');
  assert.equal(lead.nextAction, 'Review and approve the draft');
  assert.equal(lead.status, 'New');
  assert.equal(kind, 'email');
  assert.equal(fit, 'good');
  assert.deepEqual(warnings, []);
  assert.match(asked.direction, /subscription/);
  assert.match(asked.direction, /Weak fit/);
  assert.equal(asked.evidence.company, 'Nimbus Labs');
});

test('weak fit, missing email and drafting failures are flagged instead of hidden', async () => {
  const weak = await prepareLead({lead: base, contacts, draft: async () => ({subject: 's', body: 'b', warnings: ['Weak fit: no software product found']})});
  assert.equal(weak.fit, 'weak');
  assert.equal(weak.lead.nextAction, 'Check fit, then review the draft');

  let called = false;
  const none = await prepareLead({lead: base, contacts: [], draft: async () => { called = true; }});
  assert(!called, 'no draft without someone to write to');
  assert.equal(none.lead.nextAction, 'Find decision makers');
  assert.equal(none.lead.emailStage, 'Researching');

  const off = await prepareLead({lead: base, contacts, draft: async () => { throw Error('not_configured'); }});
  assert.equal(off.lead.emailStage, 'Researching');
  assert.match(off.warnings.join(' '), /Connect Claude/);

  const board = {...base, source: 'Public request · Hacker News', offer: 'project', location: ''};
  const proposal = await prepareLead({lead: board, contacts: [], draft: async () => ({subject: 'Re: logo', body: 'Happy to help', warnings: []})});
  assert.equal(proposal.kind, 'proposal');
  assert.equal(proposal.lead.body, 'Happy to help');
  assert.equal(proposal.lead.emailStage, 'Researching', 'a proposal is posted by hand, not queued as email');
  assert.match(proposal.lead.nextAction, /post the proposal on Hacker News/);
});

test('the prepare endpoint redrafts an open lead with company contacts and refuses leads past the first email', async () => {
  const {createLeadsHandler} = await import('../lib/leads-server.mjs');
  const env = {APP_URL: 'https://creative.example', SUPABASE_URL: 'https://demo.supabase.co', SUPABASE_SECRET_KEY: 'server-private'};
  const leads = [{...base, companyId: 'c1'}, {...base, id: 'l2', emailStage: 'Sent'}];
  const rows = {creative_os_workspaces: {document: {leads}}, creative_os_companies: {id: 'c1', name: 'Nimbus Labs', domain: 'nimbus.io'}, creative_os_contacts: contacts};
  const db = {auth: {getUser: async () => ({data: {user: {id: 'owner-1'}}})}, from(table) {
    const chain = {select() { return chain; }, eq() { return chain; },
      maybeSingle: async () => ({data: rows[table]}), then: (ok, bad) => Promise.resolve({data: rows[table]}).then(ok, bad)};
    return chain;
  }};
  const handler = createLeadsHandler({env, makeDb: () => db, drafter: () => async () => ({subject: 'Hello', body: 'Draft', warnings: []}), verify: async () => ({ok: true, status: 'ok', note: ''}), site: async () => ({builder: 'Wix', dated: true, notes: ['Built on Wix', 'Footer copyright says 2019']})});
  const call = async body => { const res = {headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(v) { this.body = v; }};
    await handler({method: 'POST', query: {action: 'prepare'}, headers: {origin: env.APP_URL, authorization: 'Bearer t'}, body}, res); return res; };
  let res = await call({leadId: 'l1'});
  assert.equal(res.statusCode, 200);
  const out = JSON.parse(res.body);
  assert.equal(out.lead.email, 'jo@nimbus.io');
  assert.equal(out.lead.emailStage, 'Ready for review');
  assert.equal(out.prepared.kind, 'email');
  assert.match(out.lead.notes, /Website: Built on Wix · Footer copyright says 2019 \(possible redesign opening\)/);
  res = await call({leadId: 'l2'}); assert.equal(res.statusCode, 409);
  res = await call({leadId: 'missing'}); assert.equal(res.statusCode, 404);
});

test('unverified addresses are checked with Hunter before drafting, and failures move to the next person', async () => {
  const people = [
    {id: '1', name: 'Jo Park', role: 'CEO', email: 'jo@nimbus.io', email_status: 'risky'},
    {id: '2', name: 'Ana Ruiz', role: 'Founder', email: 'ana@nimbus.io', email_status: 'risky'}];
  const asked = [];
  const confirm = async c => { asked.push(c.email); return c.email === 'jo@nimbus.io' ? 'invalid' : 'verified'; };
  const out = await prepareLead({lead: base, contacts: people, confirm, draft: async () => ({subject: 's', body: 'b', warnings: []})});
  assert.deepEqual(asked, ['jo@nimbus.io', 'ana@nimbus.io']);
  assert.equal(out.lead.email, 'ana@nimbus.io');
  assert.equal(out.lead.verification, 'Verified');
  assert.match(out.warnings.join(' '), /jo@nimbus\.io failed Hunter verification/);

  const checked = [];
  await prepareLead({lead: base, contacts: [{...people[0], email_status: 'verified'}], confirm: async c => { checked.push(c); return 'verified'; }, draft: async () => ({subject: 's', body: 'b', warnings: []})});
  assert.equal(checked.length, 0, 'already verified addresses spend no credit');

  const down = await prepareLead({lead: base, contacts: people, confirm: async () => { throw Error('hunter_error'); }, draft: async () => ({subject: 's', body: 'b', warnings: []})});
  assert.equal(down.lead.email, 'jo@nimbus.io');
  assert.match(down.warnings.join(' '), /Could not verify/);
});

test('the Hunter verifier maps statuses and falls back to the second key', async () => {
  const {hunterVerify} = await import('../lib/hunter.mjs');
  const reply = status => async (url, opts) => opts.headers['X-API-KEY'] === 'one' ? {ok: false, status: 429} : {ok: true, json: async () => ({data: {status}})};
  const env = {HUNTER_API_KEY: 'one', HUNTER_API_KEY_2: 'two'};
  assert.equal(await hunterVerify('a@b.co', env, reply('valid')), 'verified');
  assert.equal(await hunterVerify('a@b.co', env, reply('disposable')), 'invalid');
  assert.equal(await hunterVerify('a@b.co', env, reply('accept_all')), 'risky');
  await assert.rejects(hunterVerify('a@b.co', {}, reply('valid')), /hunter_setup/);
});
