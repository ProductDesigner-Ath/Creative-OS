// Lead pipeline API: prospect review queue, accepted companies and their contacts.
// Writes use the server key after verifying the owner's session; browsers have no table access.
import {randomUUID} from 'node:crypto';
import {serverDb, json, requireOwner} from './http-server.mjs';
import {companyKey} from './pipeline.mjs';
import {toSignals, reviewQueue, leadFor, pickContacts, sourceStats, domainOf, keyOf, parseFilter, matchesFilter} from './prospects.mjs';
import {prepareLead, claudeDrafter} from './prepare.mjs';
import {hunterDomainSearch, hunterKeys, hunterVerify} from './hunter.mjs';
import {arrangeQueue, runScreening} from './screening.mjs';
import {checkEmail} from './email-checks.mjs';
import {readSite} from './site-signals.mjs';
import {findOnSite} from './site-people.mjs';
import {resultsBy, sourceWeights, weeklyReport} from './results.mjs';

const check = ({data, error}) => { if (error) throw Error('storage'); return data; };
const SIGNAL_FIELDS = 'id,kind,platform,url,company,company_key,title,excerpt,service,location,score,reasons,offer,people,published_at,deadline,first_seen,last_seen';
const CONTACT_FIELDS = 'id,company_id,name,role,email,email_status,linkedin,source,source_url,confidence,created_at';
const messages = {
  storage: 'Lead storage is unavailable. Apply migration 202612110001_lead_pipeline.sql.',
  hunter_setup: 'Add HUNTER_API_KEY in the server settings to look up contacts.',
  hunter_error: 'Hunter did not answer. Check the API key and remaining credits.',
  domain_required: 'Save the company website first.',
  company_missing: 'Company not found.',
  invalid: 'Check the details and try again.'
};

// Stores a cloud scan as signals and records the run. Existing evidence is never deleted.
export async function recordScan(db, feed, trigger = 'scheduled', now = Date.now()) {
  const rows = toSignals(feed, now);
  const at = new Date(now).toISOString();
  const known = new Set();
  for (let i = 0; i < rows.length; i += 200) {
    const urls = rows.slice(i, i + 200).map(r => r.url);
    for (const r of check(await db.from('creative_os_signals').select('url').in('url', urls)) || []) known.add(r.url);
  }
  for (let i = 0; i < rows.length; i += 200)
    check(await db.from('creative_os_signals').upsert(rows.slice(i, i + 200).map(r => ({...r, last_seen: at})), {onConflict: 'url'}));
  const sources = {};
  for (const r of rows) sources[r.kind] = (sources[r.kind] || 0) + 1;
  const run = feed.history?.[0] || {};
  const errors = [...(run.errors || []).map(e => e.company + ': ' + e.error), ...(run.failed || []).map(s => s + ' unavailable'),
    ...(run.tenders === null ? ['Tender directory unavailable'] : [])].slice(0, 100);
  check(await db.from('creative_os_discovery_runs').insert({started_at: at, trigger, found: rows.length, new_signals: rows.filter(r => !known.has(r.url)).length, sources, errors}));
  return {found: rows.length, new: rows.filter(r => !known.has(r.url)).length};
}

export async function hunterSearch(domain, env, fetcher = fetch) {
  return pickContacts(await hunterDomainSearch({domain, type: 'personal', limit: '10'}, env, fetcher));
}

// Screens are optional: before the migration is applied the queue works unscreened.
async function ownerScreens(db, owner) {
  const {data, error} = await db.from('creative_os_prospect_screens').select('*').eq('owner_id', owner);
  return error ? [] : data || [];
}

// Emails sent and replies recorded for this owner. Optional: before sending is set up both are empty.
async function ownerOutcomes(db, owner) {
  const [history, holds] = await Promise.all([
    db.from('creative_os_outbox').select('lead_id,status,attempted_at').eq('owner_id', owner).eq('status', 'sent').limit(5000),
    db.from('creative_os_reply_holds').select('lead_id').eq('owner_id', owner)]);
  const sent = history.error ? [] : history.data || [];
  return {history: sent, sent: new Set(sent.map(h => h.lead_id)), replies: new Set(holds.error ? [] : (holds.data || []).map(h => h.lead_id))};
}

async function ownerQueue(db, owner, now) {
  const [signals, reviews, document, outcomes] = await Promise.all([
    liveSignals(db), db.from('creative_os_prospect_reviews').select('*').eq('owner_id', owner).then(check), workspaceDoc(db, owner), ownerOutcomes(db, owner)]);
  const leads = (document.leads || []).filter(l => typeof l.company === 'string' && !String(l.id).startsWith('sample-'));
  const weights = sourceWeights(resultsBy('platform', {leads, signals, reviews: reviews || [], ...outcomes}));
  return {signals, reviews: reviews || [], leads, outcomes, weights, queue: reviewQueue(signals, reviews || [], new Set(leads.map(companyKey)), now, weights)};
}

// Pre-screens one owner's review queue with their Claude connection. Used after each scan and on demand.
export async function screenOwner(db, owner, env, now = Date.now(), deps = {}) {
  const {queue} = await ownerQueue(db, owner, now);
  return runScreening({db, owner, env, queue, screens: await ownerScreens(db, owner), now, ...deps});
}

// Adds what the homepage shows to the lead's research notes, once.
function withSite(lead, found) {
  if (!found?.notes.length || /^Website: /m.test(lead.notes || '')) return lead;
  return {...lead, notes: [lead.notes, 'Website: ' + found.notes.join(' · ') + (found.dated ? ' (possible redesign opening)' : '')].filter(Boolean).join('\n')};
}

// Verifies one stored contact with Hunter and saves the result. Without a Hunter key it does nothing.
const confirmer = (db, owner, env, fetcher, emailVerifier) => hunterKeys(env).length ? async contact => {
  const status = await emailVerifier(contact.email, env, fetcher);
  if (contact.id) check(await db.from('creative_os_contacts').update({email_status: status === 'invalid' ? 'unverified' : status}).eq('id', contact.id).eq('owner_id', owner));
  return status;
} : null;

async function workspaceDoc(db, owner) {
  return check(await db.from('creative_os_workspaces').select('document').eq('owner_id', owner).maybeSingle())?.document || {};
}

// Saves found contacts for a company without overwriting anyone already stored.
async function saveContacts(db, owner, company, found) {
  const named = new Set((check(await db.from('creative_os_contacts').select('name').eq('owner_id', owner).eq('company_id', company.id)) || []).map(c => String(c.name).toLowerCase()).filter(Boolean));
  const rows = found.filter(c => c.email || (c.name && !named.has(c.name.toLowerCase())));
  if (rows.length) check(await db.from('creative_os_contacts').upsert(rows.map(c => ({...c, owner_id: owner, company_id: company.id})), {onConflict: 'owner_id,email', ignoreDuplicates: true}));
  return check(await db.from('creative_os_contacts').select(CONTACT_FIELDS).eq('owner_id', owner).eq('company_id', company.id)) || [];
}

// Looks up contacts once when the company has a domain but nobody with an email: first the company's own
// site (free), then Hunter when a key is set and the site gave no address. Lookup problems become warnings.
async function ensureContacts(db, owner, company, contacts, env, fetcher, people = findOnSite) {
  if (contacts.some(c => c.email) || !company.domain) return {contacts, warnings: []};
  const warnings = [];
  let site = [];
  try { site = await people(company.domain, fetcher); } catch { warnings.push('Could not read ' + company.domain + ' for names.'); }
  if (site.some(c => c.email) || !hunterKeys(env).length) {
    if (!site.length) return {contacts, warnings: [...warnings, 'The company site names nobody we can write to. Add a contact by hand or set HUNTER_API_KEY.']};
    return {contacts: await saveContacts(db, owner, company, site), warnings};
  }
  try {
    const found = [...site, ...await hunterSearch(company.domain, env, fetcher)];
    return {contacts: found.length ? await saveContacts(db, owner, company, found) : contacts,
      warnings: found.length ? warnings : [...warnings, 'Hunter found no named contacts for ' + company.domain + '.']};
  } catch (e) { return {contacts: site.length ? await saveContacts(db, owner, company, site) : contacts, warnings: [...warnings, messages[e.message] || 'Contact lookup failed.']}; }
}

async function liveSignals(db, keys) {
  let query = db.from('creative_os_signals').select(SIGNAL_FIELDS).order('last_seen', {ascending: false}).limit(3000);
  if (keys) query = query.in('company_key', keys);
  return check(await query) || [];
}

export function createLeadsHandler({env = process.env, makeDb = serverDb, fetcher = fetch, now = () => Date.now(), drafter = claudeDrafter, screenDeps = {}, verify = checkEmail, site = readSite, emailVerifier = hunterVerify, people = findOnSite} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    let origin;
    try {
      origin = new URL(env.APP_URL).origin;
      if (origin !== env.APP_URL || !env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) throw Error();
    } catch { return json(res, 503, {error: 'Server setup is incomplete.'}); }
    const action = req.query?.action;
    const reads = ['prospects', 'companies', 'sources', 'results'], writes = ['review', 'contact', 'find-contacts', 'prepare', 'screen'];
    if (![...reads, ...writes].includes(action)) return json(res, 404, {error: 'Not found.'});
    if (req.method !== (reads.includes(action) ? 'GET' : 'POST')) return json(res, 405, {error: 'Method not allowed.'});
    if (req.method === 'POST' && req.headers.origin !== origin) return json(res, 403, {error: 'Open this action from Creative OS.'});
    const db = makeDb(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY);
    const owner = await requireOwner(req, res, db); if (!owner) return;
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    try {
      if (action === 'prospects') {
        const {signals, reviews, queue: all} = await ownerQueue(db, owner, now());
        const filter = parseFilter(req.query);
        const filtered = filter.must.length || filter.not.length || filter.min;
        const arranged = arrangeQueue(all, await ownerScreens(db, owner));
        const keep = list => filtered ? list.filter(i => matchesFilter(i, filter)) : list;
        const [picks, queue, screenedOut] = [keep(arranged.picks), keep(arranged.queue), keep(arranged.screenedOut)];
        const dismissed = reviews.filter(r => r.decision === 'dismissed').sort((a, b) => b.decided_at.localeCompare(a.decided_at)).slice(0, 100)
          .map(r => ({companyKey: r.company_key, company: signals.find(s => s.company_key === r.company_key)?.company || r.company_key, reason: r.reason, decidedAt: r.decided_at}));
        const runs = check(await db.from('creative_os_discovery_runs').select('*').order('started_at', {ascending: false}).limit(30));
        return json(res, 200, {picks, queue: queue.slice(0, 200), total: all.length, ...(filtered ? {filter, matched: picks.length + queue.length + screenedOut.length} : {}), screenedOut: screenedOut.slice(0, 100), dismissed, runs});
      }
      if (action === 'screen') {
        try { return json(res, 200, await screenOwner(db, owner, env, now(), screenDeps)); }
        catch (e) { return json(res, e.message === 'not_configured' ? 503 : 502, {error: e.message === 'not_configured' ? 'Connect Claude in Connections to screen prospects.' : 'Screening did not finish. Try again later.'}); }
      }
      if (action === 'results') {
        const {signals, reviews, leads, outcomes, weights} = await ownerQueue(db, owner, now());
        const input = {leads, signals, reviews, ...outcomes};
        return json(res, 200, {sources: resultsBy('platform', input).map(r => ({...r, rankAdjustment: weights.get(r.key)?.bonus || 0})),
          offers: resultsBy('offer', input), weekly: weeklyReport({...input, now: now()})});
      }
      if (action === 'sources') {
        const [signals, reviews] = await Promise.all([liveSignals(db), db.from('creative_os_prospect_reviews').select('company_key,decision').eq('owner_id', owner).then(check)]);
        return json(res, 200, {sources: sourceStats(signals, reviews || [])});
      }
      if (action === 'companies') {
        const companies = check(await db.from('creative_os_companies').select('*').eq('owner_id', owner).order('updated_at', {ascending: false}).limit(500)) || [];
        const contacts = companies.length ? check(await db.from('creative_os_contacts').select(CONTACT_FIELDS).eq('owner_id', owner).in('company_id', companies.map(c => c.id))) || [] : [];
        return json(res, 200, {companies: companies.map(c => ({...c, contacts: contacts.filter(p => p.company_id === c.id)}))});
      }
      if (action === 'review') {
        const key = keyOf(body.companyKey);
        if (!key || !['accepted', 'dismissed', 'snoozed'].includes(body.decision)) return json(res, 400, {error: messages.invalid});
        if (body.decision !== 'accepted') {
          const days = Math.max(1, Math.min(90, Number(body.days) || 14));
          check(await db.from('creative_os_prospect_reviews').upsert({owner_id: owner, company_key: key, decision: body.decision,
            reason: String(body.reason || '').slice(0, 300), decided_at: new Date(now()).toISOString(),
            snoozed_until: body.decision === 'snoozed' ? new Date(now() + days * 86400000).toISOString() : null}, {onConflict: 'owner_id,company_key'}));
          return json(res, 200, {companyKey: key, decision: body.decision});
        }
        const signals = await liveSignals(db, [key]);
        if (!signals.length) return json(res, 404, {error: messages.company_missing});
        // Signals that start with the company's website (the YC directory) fill the domain when none was given.
        const listed = signals.map(s => /^(https?:\/\/\S+) · /.exec(s.excerpt || '')?.[1]).find(Boolean);
        const domain = domainOf(body.website || listed || '');
        const id = check(await db.rpc('accept_creative_os_prospect', {p_owner: owner, p_key: key, p_name: signals[0].company, p_domain: domain, p_source: 'Discover'}));
        if (domain) check(await db.from('creative_os_companies').update({domain, updated_at: new Date(now()).toISOString()}).eq('id', id).eq('owner_id', owner).eq('domain', ''));
        const company = check(await db.from('creative_os_companies').select('*').eq('id', id).eq('owner_id', owner).single());
        let contacts = check(await db.from('creative_os_contacts').select(CONTACT_FIELDS).eq('owner_id', owner).eq('company_id', id)) || [];
        const have = new Set(contacts.map(c => String(c.name).toLowerCase()));
        const filed = signals.flatMap(s => (s.people || []).map(p => ({...p, url: s.url})))
          .filter(p => p.name && !have.has(p.name.toLowerCase()) && have.add(p.name.toLowerCase()));
        if (filed.length) {
          check(await db.from('creative_os_contacts').insert(filed.slice(0, 5).map(p => ({owner_id: owner, company_id: id, name: p.name, role: p.role || '',
            email: null, linkedin: '', source: 'SEC Form D', source_url: p.url, email_status: 'unverified'}))));
          contacts = check(await db.from('creative_os_contacts').select(CONTACT_FIELDS).eq('owner_id', owner).eq('company_id', id)) || [];
        }
        const looked = await ensureContacts(db, owner, company, contacts, env, fetcher, people);
        const base = withSite(leadFor(company, signals, looked.contacts, randomUUID()), company.domain ? await site(company.domain, fetcher) : null);
        const prep = await prepareLead({lead: base, contacts: looked.contacts,
          document: await workspaceDoc(db, owner), draft: drafter(db, owner, env), verify, confirm: confirmer(db, owner, env, fetcher, emailVerifier)});
        return json(res, 200, {company: {...company, contacts: looked.contacts}, lead: prep.lead,
          prepared: {kind: prep.kind, fit: prep.fit, warnings: [...looked.warnings, ...prep.warnings]}});
      }
      if (action === 'prepare') {
        const document = await workspaceDoc(db, owner);
        const lead = (document.leads || []).find(l => l.id === body.leadId && !String(l.id).startsWith('sample-'));
        if (!lead) return json(res, 404, {error: 'Lead not found.'});
        if (['Won', 'Lost', 'Skipped', 'Replied', 'Call booked'].includes(lead.status) || ['Sent', 'Replied', 'Unsubscribed', 'Bounced'].includes(lead.emailStage))
          return json(res, 409, {error: 'This lead is past the first email.'});
        const found = lead.companyId && check(await db.from('creative_os_companies').select('*').eq('id', lead.companyId).eq('owner_id', owner).maybeSingle());
        let looked = {contacts: [], warnings: []};
        if (found) looked = await ensureContacts(db, owner, found, check(await db.from('creative_os_contacts').select(CONTACT_FIELDS).eq('owner_id', owner).eq('company_id', found.id)) || [], env, fetcher, people);
        const domain = found?.domain || domainOf(lead.website || '');
        const prep = await prepareLead({lead: withSite(lead, domain ? await site(domain, fetcher) : null), contacts: looked.contacts, document, draft: drafter(db, owner, env), verify, confirm: confirmer(db, owner, env, fetcher, emailVerifier)});
        return json(res, 200, {lead: prep.lead, prepared: {kind: prep.kind, fit: prep.fit, warnings: [...looked.warnings, ...prep.warnings]}});
      }
      const company = check(await db.from('creative_os_companies').select('*').eq('id', String(body.companyId || '')).eq('owner_id', owner).maybeSingle());
      if (!company) return json(res, 404, {error: messages.company_missing});
      if (action === 'find-contacts') {
        const domain = domainOf(body.website || '') || company.domain;
        if (!domain) return json(res, 400, {error: messages.domain_required});
        if (domain !== company.domain) check(await db.from('creative_os_companies').update({domain, updated_at: new Date(now()).toISOString()}).eq('id', company.id).eq('owner_id', owner));
        let site = [];
        try { site = await people(domain, fetcher); } catch {}
        if (!site.length && !hunterKeys(env).length) throw Error('hunter_setup');
        const found = [...site, ...(hunterKeys(env).length ? await hunterSearch(domain, env, fetcher) : [])];
        const contacts = await saveContacts(db, owner, company, found);
        return json(res, 200, {found: found.length, contacts});
      }
      if (action === 'contact') {
        const email = String(body.email || '').trim().toLowerCase() || null;
        const linkedin = String(body.linkedin || '').trim();
        const row = {owner_id: owner, company_id: company.id, name: String(body.name || '').trim().slice(0, 200), role: String(body.role || '').trim().slice(0, 200),
          email, linkedin, source: 'manual', email_status: 'unverified'};
        if ((email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) || (linkedin && !/^https:\/\//.test(linkedin)) || (!row.name && !email))
          return json(res, 400, {error: messages.invalid});
        if (email) {
          const result = await verify(email);
          if (!result.ok) return json(res, 400, {error: result.note});
          if (result.status === 'personal') row.email_status = 'risky';
        }
        const {data: saved, error} = await db.from('creative_os_contacts').insert(row).select(CONTACT_FIELDS).single();
        if (error?.code === '23505') return json(res, 409, {error: 'This email is already saved as a contact.'});
        if (error) throw Error('storage');
        return json(res, 200, {contact: saved});
      }
    } catch (e) {
      const known = messages[e.message];
      if (!known) console.error('leads_error', action, e.message);
      return json(res, e.message === 'hunter_setup' || e.message === 'storage' ? 503 : e.message === 'hunter_error' ? 502 : 500, {error: known || 'Something went wrong. Try again.'});
    }
  };
}
