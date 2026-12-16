// Turns discovery scans into stored signals and builds the prospect review queue.
// Ranking follows DISCOVERY.md: direct requests first, then public tenders, then hiring
// signals, which are research leads only and never treated as purchasing intent.
import {postUrl} from './signals.mjs';

export const HIRING_CAP = 50;
export const CONTRACT_CAP = 65;
const ONGOING = /\b(ongoing|retainer|long[- ]term|monthly|design partner|fractional|embedded|full design team|design team)\b/i;
const DAY = 86400000;
const clip = (value, n) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const keyOf = name => clip(name, 200).toLowerCase();

export function domainOf(value) {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? host : '';
  } catch { return ''; }
}

function hiringScore(job, now) {
  const reasons = [[20, 'Creative role open']];
  if (job.priority === 'Review first') reasons.push([15, 'Contract or freelance']);
  const age = now - Date.parse(job.published);
  if (age >= 0 && age < 14 * DAY) reasons.push([10, 'Posted in the last two weeks']);
  if (/remote|global|worldwide|anywhere/i.test(job.location)) reasons.push([5, 'Remote friendly']);
  if (job.priority === 'Check restrictions') reasons.push([-15, 'Location or eligibility limits']);
  const contract = job.priority === 'Review first';
  const score = Math.max(0, Math.min(contract ? CONTRACT_CAP : HIRING_CAP, reasons.reduce((n, [p]) => n + p, 0)));
  return {score, offer: contract ? 'project' : 'subscription',
    reasons: [contract ? 'Contract role' : 'Hiring signal only', ...reasons.map(([p, l]) => l + ' ' + (p > 0 ? '+' : '') + p)].join(' · ')};
}

function tenderScore(tender, now) {
  if (!tender.due) return {score: 60, reasons: 'Public request for proposals · No deadline listed'};
  const days = Math.floor((Date.parse(tender.due) - now) / DAY);
  if (!(days >= 0)) return {score: 0, reasons: 'Deadline passed'};
  return {score: days < 3 ? 55 : 70, reasons: 'Public request for proposals · ' + (days < 3 ? 'Under 3 days left' : days + ' days left')};
}

// Normalises one cloud scan ({posts, jobs, tenders}) into signal rows.
export function toSignals(feed, now = Date.now()) {
  const rows = new Map();
  const add = row => {
    const url = postUrl(row.url);
    const company = clip(row.company, 200);
    if (!url || !company) return;
    rows.set(url, {...row, url, company, company_key: keyOf(company),
      title: clip(row.title, 500), excerpt: clip(row.excerpt, 2000), service: clip(row.service, 80),
      location: clip(row.location, 200), reasons: clip(row.reasons, 500),
      score: Math.max(0, Math.min(100, Math.round(Number(row.score) || 0))),
      offer: row.offer === 'subscription' ? 'subscription' : 'project',
      people: (row.people || []).slice(0, 5).map(p => ({name: clip(p.name, 200), role: clip(p.role, 200)})).filter(p => p.name)});
  };
  for (const post of feed.posts || []) {
    if (!post.eligible) continue;
    add({kind: 'request', platform: clip(post.source, 60) || 'Public post', url: post.listing,
      company: post.author ? post.author + ' (' + post.source + ')' : post.source, title: post.channel,
      excerpt: post.text, service: post.service, score: post.score, reasons: post.why,
      published_at: post.date || null, deadline: null, location: '',
      offer: post.channel === 'Agency partnership' || ONGOING.test(post.text) ? 'subscription' : 'project'});
  }
  for (const job of feed.jobs || []) {
    const {score, reasons, offer} = hiringScore(job, now);
    add({kind: 'hiring', platform: platformOf(job.source), url: job.source, company: job.company,
      title: job.title, excerpt: '', service: '', location: job.location, score, reasons, offer,
      published_at: job.published || null, deadline: null});
  }
  for (const tender of feed.tenders || []) {
    const {score, reasons} = tenderScore(tender, now);
    add({kind: 'tender', platform: 'Public tender', url: tender.url, company: tender.company,
      title: tender.title, excerpt: '', service: 'Web design', location: '', score, reasons,
      published_at: null, deadline: tender.due, offer: 'project'});
  }
  for (const tender of feed.governmentTenders || []) {
    const {score, reasons} = tenderScore(tender, now);
    add({kind: 'tender', platform: tender.platform, url: tender.url, company: tender.company, title: tender.title,
      excerpt: [tender.value, tender.excerpt].filter(Boolean).join(' · '), service: '', location: tender.region,
      score, reasons: tender.region + ' government · ' + reasons, published_at: null, deadline: tender.due, offer: 'project'});
  }
  for (const item of feed.funding || []) add({...item, kind: 'funding', offer: 'subscription'});
  for (const item of feed.launches || []) add({...item, kind: 'launch', offer: 'project'});
  return [...rows.values()];
}

export function platformOf(url) {
  const host = domainOf(url);
  if (host.endsWith('lever.co')) return 'Lever';
  if (host.endsWith('greenhouse.io')) return 'Greenhouse';
  if (host.endsWith('ashbyhq.com')) return 'Ashby';
  return host || 'Job board';
}

// A signal is live while its source still lists it (hiring) or before its deadline (tender).
export function isLive(signal, now = Date.now()) {
  if (signal.kind === 'tender') return signal.deadline ? Date.parse(signal.deadline) + DAY > now : now - Date.parse(signal.first_seen) < 30 * DAY;
  if (signal.kind === 'hiring') return now - Date.parse(signal.last_seen) < 3 * DAY;
  if (signal.kind === 'launch') return now - Date.parse(signal.published_at || signal.first_seen) < 21 * DAY;
  if (signal.kind === 'funding') return now - Date.parse(signal.published_at || signal.first_seen) < 45 * DAY;
  return now - Date.parse(signal.published_at || signal.first_seen) < 30 * DAY;
}

const kindRank = {request: 5, launch: 4, funding: 3, tender: 2, hiring: 1};
const capOf = s => s.kind === 'hiring' ? (s.offer === 'project' ? CONTRACT_CAP : HIRING_CAP) : 100;

// Groups live signals by company and hides companies already handled.
// reviews: rows of creative_os_prospect_reviews; known: Set of company keys already in Lead desk.
export function reviewQueue(signals, reviews = [], known = new Set(), now = Date.now(), weights = new Map()) {
  const decided = new Map(reviews.map(r => [r.company_key, r]));
  const groups = new Map();
  for (const s of signals) {
    if (!isLive(s, now) || known.has(s.company_key)) continue;
    const review = decided.get(s.company_key);
    if (review?.decision === 'accepted') continue;
    if (review?.decision === 'snoozed' && Date.parse(review.snoozed_until) > now) continue;
    if (review?.decision === 'dismissed' && Date.parse(s.first_seen) <= Date.parse(review.decided_at)) continue;
    if (!groups.has(s.company_key)) groups.set(s.company_key, []);
    groups.get(s.company_key).push(s);
  }
  return [...groups.entries()].map(([key, items]) => {
    items.sort((a, b) => kindRank[b.kind] - kindRank[a.kind] || b.score - a.score);
    const top = items[0];
    const roles = items.filter(s => s.kind === 'hiring').length;
    const bonus = roles > 1 ? Math.min(15, (roles - 1) * 5) : 0;
    const funded = items.some(s => s.kind === 'funding');
    const learned = weights.get(top.platform);
    const score = Math.max(0, Math.min(top.kind === 'hiring' ? capOf(top) + 10 : 100, top.score + bonus + (funded && top.kind !== 'funding' ? 10 : 0) + (learned?.bonus || 0)));
    return {companyKey: key, company: top.company, kind: top.kind, score,
      offer: items.some(s => s.offer === 'project' && s.kind !== 'hiring') ? 'project' : top.offer || 'subscription',
      why: [top.reasons, bonus ? roles + ' creative roles open +' + bonus : '', funded && top.kind !== 'funding' ? 'Recently funded +10' : '', learned?.label || ''].filter(Boolean).join(' · '),
      deadline: items.find(s => s.deadline)?.deadline || null,
      firstSeen: items.map(s => s.first_seen).sort()[0],
      signals: items.map(({id, kind, platform, url, title, excerpt, service, location, score, reasons, offer, people, published_at, deadline, first_seen, last_seen}) =>
        ({id, kind, platform, url, title, excerpt, service, location, score, reasons, offer, people, published_at, deadline, first_seen, last_seen}))};
  }).sort((a, b) => kindRank[b.kind] - kindRank[a.kind] || b.score - a.score || String(b.firstSeen).localeCompare(String(a.firstSeen)));
}

// Filters the queue like a saved search: every "must" term present, no "not" term present, score at least "min".
// Terms match a prospect's labels, written "kind:funding", "platform:yc", "offer:project", "service:brand identity",
// "verdict:pick", or just the value ("funding").
export function prospectLabels(item) {
  const labels = new Set(['offer:' + item.offer, 'kind:' + item.kind]);
  for (const s of item.signals || []) for (const [k, v] of [['kind', s.kind], ['platform', s.platform], ['service', s.service], ['offer', s.offer]]) if (v) labels.add(k + ':' + v);
  if (item.screen?.verdict) labels.add('verdict:' + item.screen.verdict);
  return [...labels].map(l => l.toLowerCase());
}
export function parseFilter(query = {}) {
  const terms = v => String(v || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  return {must: terms(query.must), not: terms(query.not), min: Math.max(0, Math.min(100, Number(query.min) || 0))};
}
export function matchesFilter(item, {must = [], not = [], min = 0} = {}) {
  const labels = prospectLabels(item);
  const has = t => labels.some(l => l === t || l.split(':').slice(1).join(':') === t);
  return item.score >= min && must.every(has) && !not.some(has);
}

// Builds a Lead desk record for an accepted company. Stages stay manual labels.
export function leadFor(company, signals, contacts, id) {
  const top = [...signals].sort((a, b) => kindRank[b.kind] - kindRank[a.kind] || b.score - a.score)[0];
  const person = contacts.find(c => c.email) || contacts[0];
  const evidence = signals.slice(0, 8).map(s =>
    [s.platform, s.title, s.published_at ? 'posted ' + s.published_at.slice(0, 10) : '', s.deadline ? 'due ' + s.deadline : '', s.url].filter(Boolean).join(' · '));
  return {
    id, companyId: company.id, company: company.name, contact: person?.name || '', role: person?.role || '',
    email: person?.email || '', linkedin: person?.linkedin || '', website: company.domain ? 'https://' + company.domain : '',
    verification: person ? (person.email_status === 'verified' ? 'Verified' : /guessed/.test(person.source || '') ? 'Guess' : 'Unverified') : '',
    source: top ? ({request: 'Public request', tender: 'Public tender', hiring: 'Hiring signal', funding: 'Funding signal', launch: 'Product launch'})[top.kind] + ' · ' + top.platform : 'Manual',
    offer: signals.some(s => s.offer === 'project' && s.kind !== 'hiring') || top?.offer === 'project' ? 'project' : 'subscription',
    listing: top?.url || '', opportunity: top?.title || '', market: top?.service || 'Unsorted',
    score: top ? Math.min(capOf(top), top.score) : 0,
    status: 'New', emailStage: 'Researching',
    nextAction: person?.email ? 'Review evidence and draft first email' : 'Find decision makers',
    notes: ['Accepted from Discover.', top?.kind === 'hiring' && top.offer !== 'project' ? 'Hiring signal only: confirm they would use an external partner before outreach.' : '',
      top?.kind === 'funding' ? 'Funding signal: check their current design setup before outreach.' : '',
      top?.kind === 'launch' ? 'Product launch: look at the launch page and website; offer help that fits what they just shipped.' : '', ...evidence].filter(Boolean).join('\n'),
    due: top?.deadline || '', tags: [], subject: '', body: '', raw: {}
  };
}

const ROLE = /founder|co-founder|ceo|chief|cmo|cpo|head|director|vp\b|vice president|lead|manager|design|brand|creative|marketing|product/i;
// Picks up to `limit` professional contacts from a Hunter domain search response.
export function pickContacts(data, limit = 5) {
  const domain = data?.domain || '';
  return (data?.emails || [])
    .filter(e => e.value && e.first_name && e.type !== 'generic' && e.verification?.status !== 'invalid' && (e.decision_maker || ROLE.test(e.position || '')))
    .map(e => ({
      name: clip([e.first_name, e.last_name].filter(Boolean).join(' '), 200), role: clip(e.position, 200),
      email: String(e.value).toLowerCase(), email_status: e.verification?.status === 'valid' ? 'verified' : e.verification?.status === 'accept_all' ? 'risky' : 'unverified',
      linkedin: /^https:\/\//.test(e.linkedin || '') ? e.linkedin : (e.linkedin ? 'https://www.linkedin.com/in/' + encodeURIComponent(e.linkedin) : ''),
      source: 'Hunter', source_url: /^https:\/\//.test(e.sources?.[0]?.uri || '') ? e.sources[0].uri : '',
      confidence: Number.isFinite(e.confidence) ? Math.max(0, Math.min(100, e.confidence)) : null,
      rank: (e.decision_maker ? 2 : 0) + (/founder|ceo|chief|head|director|vp\b/i.test(e.position || '') ? 1 : 0), domain
    }))
    .sort((a, b) => b.rank - a.rank || (b.confidence || 0) - (a.confidence || 0))
    .slice(0, limit).map(({rank, domain, ...c}) => c);
}

// Per-source performance from signals and owner decisions.
export function sourceStats(signals, reviews) {
  const decided = new Map(reviews.map(r => [r.company_key, r.decision]));
  const stats = new Map();
  for (const s of signals) {
    const k = s.kind + '|' + s.platform;
    const row = stats.get(k) || {kind: s.kind, platform: s.platform, signals: 0, companies: new Set(), accepted: new Set(), dismissed: new Set()};
    row.signals++; row.companies.add(s.company_key);
    if (decided.get(s.company_key) === 'accepted') row.accepted.add(s.company_key);
    if (decided.get(s.company_key) === 'dismissed') row.dismissed.add(s.company_key);
    stats.set(k, row);
  }
  return [...stats.values()].map(r => ({kind: r.kind, platform: r.platform, signals: r.signals, companies: r.companies.size, accepted: r.accepted.size, dismissed: r.dismissed.size}))
    .sort((a, b) => b.accepted - a.accepted || b.companies - a.companies);
}
