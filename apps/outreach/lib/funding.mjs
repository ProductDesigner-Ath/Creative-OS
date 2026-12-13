// Funding signals: SEC Form D filings (US) and startup funding news feeds (US, EU, Middle East).
// A funding round is a reason to research a company, not proof that it buys design services.
import {scanYc} from './yc.mjs';
const DAY = 86400000;
const decode = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&lsquo;|&#8217;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"')
  .replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => decode(xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'))?.[1]);

export const NEWS_FEEDS = [
  ['TechCrunch', 'https://techcrunch.com/category/venture/feed/', 'USA'],
  ['EU-Startups', 'https://www.eu-startups.com/feed/', 'EU'],
  ['Wamda', 'https://www.wamda.com/feed', 'Middle East']
];

const VERB = /\s(?:raises|raised|secures|secured|closes|closed|lands|landed|bags|nabs|snags|gets|scores|picks up)\s/i;
const SOFTWARE = /\b(saas|software|platform|app|ai\b|b2b|api|cloud|fintech|healthtech|edtech|proptech|marketplace|data|analytics|developer|automation|startup)\b/i;
const NOT_SOFTWARE = /\b(fund (?:i|ii|iii|iv|v)\b|real estate|reit|mining|oil|gas|restaurant|brewery|biotech|clinical|drug|therapeutics)\b/i;

// Company name from a headline such as "Lebanese-founded Burger Index raises $4 million in seed funding".
export function companyFromHeadline(title) {
  const head = String(title || '').split(VERB)[0];
  if (head === title) return '';
  const words = head.replace(/[’']s\b/g, '').split(/\s+/).filter(Boolean);
  const kept = [];
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i];
    if (/-(?:based|founded|headquartered|born|led)$/i.test(w) || !/^[A-Z0-9]/.test(w)) break;
    kept.unshift(w);
  }
  const name = kept.join(' ').replace(/[,:;]+$/, '').trim();
  return name.length >= 2 && name.length <= 80 ? name : '';
}

export function roundOf(text) {
  const t = String(text);
  const m = t.match(/\b(pre-seed|seed|series [a-e]|growth|bridge)\b/i);
  return m ? m[1].replace(/\b\w/g, c => c.toUpperCase()).replace('Pre-Seed', 'Pre-seed') : '';
}

export function amountOf(text) {
  const m = String(text).match(/([$€£])\s?(\d+(?:[.,]\d+)?)\s?(million|m|billion|bn|b|k)?\b/i);
  if (!m) return null;
  const n = Number(m[2].replace(',', '.')) * ({million: 1e6, m: 1e6, billion: 1e9, bn: 1e9, b: 1e9, k: 1e3}[String(m[3] || '').toLowerCase()] || 1);
  return {currency: {'$': 'USD', '€': 'EUR', '£': 'GBP'}[m[1]], amount: n, label: m[0].trim()};
}

// Score a funding round for the funded-SaaS ideal client: Seed to Series B, software, recent.
export function fundingScore({round, amount, software, published}, now = Date.now()) {
  const reasons = [[40, 'Recently funded']];
  if (software) reasons.push([15, 'Software company']);
  if (/seed|series a|series b/i.test(round)) reasons.push([15, round + ' round']);
  else if (amount && amount.amount >= 5e5 && amount.amount <= 5e7) reasons.push([10, 'Seed to Series B size']);
  const age = now - Date.parse(published);
  if (age >= 0 && age < 14 * DAY) reasons.push([10, 'Announced in the last two weeks']);
  if (/series [c-e]|growth/i.test(round) || (amount && amount.amount > 1e8)) reasons.push([-20, 'Later stage']);
  return {score: Math.max(0, Math.min(85, reasons.reduce((n, [p]) => n + p, 0))), reasons: reasons.map(([p, l]) => l + ' ' + (p > 0 ? '+' : '') + p).join(' · ')};
}

export function parseNewsFeed(xml, source, region, now = Date.now()) {
  const items = [];
  for (const [, item] of String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = tag(item, 'title'), link = tag(item, 'link'), description = tag(item, 'description').slice(0, 1500);
    const published = new Date(tag(item, 'pubDate') || now).toISOString();
    const company = companyFromHeadline(title);
    if (!company || !/^https:\/\//.test(link) || now - Date.parse(published) > 45 * DAY) continue;
    const text = title + ' ' + description;
    const software = SOFTWARE.test(text) && !NOT_SOFTWARE.test(text);
    const round = roundOf(text), amount = amountOf(title) || amountOf(description);
    items.push({company, title, url: link, excerpt: description.slice(0, 600), published, region, source, round, amount, software});
  }
  return items;
}

// --- SEC Form D -----------------------------------------------------------
export const TECH_INDUSTRIES = ['Computers', 'Telecommunications', 'Other Technology'];
const FUND_NAME = /\b(fund|l\.?p\.?|trust|capital|partners|holdings|properties|realty|real estate|reit|series [a-z0-9]+|spv|investors?|ventures|opportunit(?:y|ies)|note issuer|warehouse|master|feeder|co-invest|acquisition)\b/i;

// Picks likely startups from an EDGAR full-text search result page.
export function formDCandidates(search) {
  return (search?.hits?.hits || []).map(h => h._source || {}).filter(s =>
    s.form === 'D' && (s.items || []).some(i => /^06[BC]$/i.test(i)) && !(s.items || []).some(i => /^3C/i.test(i)) &&
    s.ciks?.[0] && s.adsh && !FUND_NAME.test(s.display_names?.[0] || ''))
    .map(s => ({cik: String(Number(s.ciks[0])), adsh: s.adsh, name: String(s.display_names[0]).replace(/\s*\(CIK \d+\)\s*$/, '').trim(),
      filed: s.file_date, location: s.biz_locations?.[0] || ''}));
}

export function formDUrl({cik, adsh}) {
  return 'https://www.sec.gov/Archives/edgar/data/' + cik + '/' + adsh.replace(/-/g, '') + '/primary_doc.xml';
}

// Reads a Form D primary document. Returns null for funds, amendments and non-tech issuers.
export function parseFormD(xml) {
  const industry = tag(xml, 'industryGroupType');
  if (!TECH_INDUSTRIES.includes(industry) || /<isAmendment>true</i.test(xml) || /<isPooledInvestmentFundType>true</i.test(xml)) return null;
  const sold = Number(tag(xml, 'totalAmountSold')) || 0, offered = Number(tag(xml, 'totalOfferingAmount')) || 0;
  const people = [...String(xml).matchAll(/<relatedPersonInfo>([\s\S]*?)<\/relatedPersonInfo>/gi)].map(([, p]) => ({
    name: [tag(p, 'firstName'), tag(p, 'lastName')].filter(Boolean).join(' '),
    role: [...p.matchAll(/<relationship>([^<]*)<\/relationship>/gi)].map(m => m[1]).join(', ')
  })).filter(p => p.name && /executive officer|director/i.test(p.role)).slice(0, 5);
  return {company: tag(xml.match(/<primaryIssuer>[\s\S]*?<\/primaryIssuer>/i)?.[0] || '', 'entityName'), industry,
    city: tag(xml, 'city'), state: tag(xml, 'stateOrCountryDescription'), firstSale: tag(xml, 'dateOfFirstSale') || null,
    sold, offered, people, yearOfInc: Number(tag(xml.match(/<yearOfInc>[\s\S]*?<\/yearOfInc>/i)?.[0] || '', 'value')) || null};
}

export function formDScore(d, now = Date.now()) {
  const reasons = [[40, 'Form D filed']];
  if (d.industry !== 'Telecommunications') reasons.push([15, d.industry]);
  const raised = Math.max(d.sold, d.offered);
  if (raised >= 5e5 && raised <= 5e7) reasons.push([15, 'Seed to Series B size']);
  else if (raised > 1e8) reasons.push([-20, 'Later stage']);
  if (d.yearOfInc && new Date(now).getUTCFullYear() - d.yearOfInc <= 6) reasons.push([10, 'Founded in the last six years']);
  return {score: Math.max(0, Math.min(85, reasons.reduce((n, [p]) => n + p, 0))), reasons: reasons.map(([p, l]) => l + ' ' + (p > 0 ? '+' : '') + p).join(' · ')};
}

// Runs both funding sources. SEC asks automated clients to send a contact address.
export async function scanFunding(get, env = {}, now = Date.now()) {
  const results = [], failed = [];
  await Promise.all(NEWS_FEEDS.map(async ([source, url, region]) => {
    try {
      const r = await get(url, {redirect: 'error', signal: AbortSignal.timeout(12000), headers: {Accept: 'application/rss+xml, application/xml'}});
      if (!r.ok) throw Error();
      for (const item of parseNewsFeed(await r.text(), source, region, now)) {
        const {score, reasons} = fundingScore(item, now);
        if (!item.software) continue;
        results.push({kind: 'funding', platform: source, url: item.url, company: item.company, title: item.title,
          excerpt: item.excerpt, service: '', location: item.region, score, reasons, published_at: item.published, deadline: null, offer: 'subscription', people: []});
      }
    } catch { failed.push(source); }
  }));
  const contact = String(env.SEC_CONTACT_EMAIL || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(contact)) failed.push('SEC Form D (set SEC_CONTACT_EMAIL)');
  else try {
    const headers = {'User-Agent': 'Creative OS lead research ' + contact, Accept: 'application/json'};
    const day = d => new Date(d).toISOString().slice(0, 10);
    const r = await get('https://efts.sec.gov/LATEST/search-index?forms=D&dateRange=custom&startdt=' + day(now - 2 * DAY) + '&enddt=' + day(now),
      {redirect: 'error', signal: AbortSignal.timeout(12000), headers});
    if (!r.ok) throw Error();
    const candidates = formDCandidates(await r.json()).slice(0, 40);
    for (let i = 0; i < candidates.length; i += 8) {
      await Promise.all(candidates.slice(i, i + 8).map(async c => {
        try {
          const doc = await get(formDUrl(c), {redirect: 'error', signal: AbortSignal.timeout(8000), headers: {...headers, Accept: 'application/xml'}});
          if (!doc.ok) return;
          const d = parseFormD(await doc.text());
          if (!d) return;
          const {score, reasons} = formDScore(d, now);
          const raised = Math.max(d.sold, d.offered);
          results.push({kind: 'funding', platform: 'SEC Form D', url: 'https://www.sec.gov/Archives/edgar/data/' + c.cik + '/' + c.adsh.replace(/-/g, '') + '/' + c.adsh + '-index.htm',
            company: d.company || c.name, title: 'Form D' + (raised ? ' · $' + Math.round(raised).toLocaleString('en-US') + ' offering' : '') + ' · ' + d.industry,
            excerpt: [d.city, d.state].filter(Boolean).join(', ') + (d.people.length ? ' · ' + d.people.map(p => p.name + ' (' + p.role + ')').join(', ') : ''),
            service: '', location: [d.city, d.state].filter(Boolean).join(', '), score, reasons,
            published_at: new Date(c.filed || now).toISOString(), deadline: null, offer: 'subscription', people: d.people});
        } catch {}
      }));
      if (i + 8 < candidates.length) await new Promise(r => setTimeout(r, 1100));
    }
  } catch { failed.push('SEC Form D'); }
  try { const yc = await scanYc(get, now); results.push(...yc.funding); failed.push(...yc.failed); } catch { failed.push('Y Combinator'); }
  return {funding: results, failed};
}
