// Y Combinator startups as funding signals, read from the yc-oss/api data files on GitHub
// (github.com/yc-oss/api, refreshed daily from YC's public company directory). Only the JSON data
// is read; none of that project's code runs here. Every YC company has raised at least a seed round.
const DAY = 86400000;
const SEASONS = [['winter', 0], ['spring', 3], ['summer', 5], ['fall', 8]];
export const YC_BASE = 'https://raw.githubusercontent.com/yc-oss/api/main/batches/';
export const YC_LIMIT = 60;
const SOFTWARE = /\b(saas|b2b|developer tools|api|infrastructure|analytics|productivity|fintech|ai|machine learning|marketplace|security|devops|enterprise|sales|marketing|hr tech|legal tech|edtech|healthtech|insurtech|proptech)\b/i;
const REGION = /\b(united states|america|canada|united kingdom|europe|germany|france|netherlands|spain|sweden|ireland|middle east|united arab emirates|saudi|israel|remote)\b/i;

// The batches announced in the current and previous year, newest first, e.g. "fall-2026".
export function recentBatches(now = Date.now()) {
  const year = new Date(now).getUTCFullYear();
  return [year, year - 1].flatMap(y => [...SEASONS].reverse().map(([s, month]) => ({slug: s + '-' + y, starts: Date.UTC(y, month, 1)})))
    .filter(b => b.starts <= now);
}

export function ycScore(company, batchStart, now = Date.now()) {
  const text = [company.industry, company.subindustry, ...(company.tags || []), ...(company.industries || [])].join(' ');
  const reasons = [[45, 'YC-backed']];
  if (now - batchStart < 365 * DAY) reasons.push([15, 'Batch in the last year']);
  if (company.isHiring) reasons.push([10, 'Hiring']);
  if (SOFTWARE.test(text)) reasons.push([10, 'Software']);
  if (company.team_size >= 2 && company.team_size <= 50) reasons.push([5, 'Small team']);
  return {score: Math.min(85, reasons.reduce((n, [p]) => n + p, 0)), reasons: reasons.map(([p, l]) => l + ' +' + p).join(' · ')};
}

// Keeps active, early-stage software companies in the target regions with a website and a YC page.
export function parseYcBatch(companies, batchStart, now = Date.now()) {
  return (Array.isArray(companies) ? companies : []).filter(c =>
    c && c.status === 'Active' && c.stage !== 'Growth' && !c.nonprofit &&
    /^https:\/\/www\.ycombinator\.com\/companies\//.test(c.url || '') && /^https?:\/\//.test(c.website || '') &&
    REGION.test([...(c.regions || []), c.all_locations].join(' ')) &&
    (SOFTWARE.test([c.industry, c.subindustry, ...(c.tags || [])].join(' ')) || c.industry === 'B2B'))
    .map(c => {
      const {score, reasons} = ycScore(c, batchStart, now);
      return {kind: 'funding', platform: 'Y Combinator', url: c.url, company: String(c.name).slice(0, 200),
        title: (c.batch + ' · ' + (c.one_liner || '')).slice(0, 500), excerpt: (c.website + ' · ' + String(c.long_description || '')).slice(0, 600),
        service: '', location: String(c.all_locations || '').slice(0, 200), score, reasons, published_at: null, deadline: null,
        offer: 'subscription', people: []};
    });
}

// Reads recent batches and returns the strongest YC_LIMIT companies. Missing batches are skipped.
export async function scanYc(get, now = Date.now()) {
  const found = [], failed = [];
  for (const batch of recentBatches(now)) {
    try {
      const r = await get(YC_BASE + batch.slug + '.json', {redirect: 'error', signal: AbortSignal.timeout(12000)});
      if (r.status === 404) continue;
      if (!r.ok) throw Error();
      found.push(...parseYcBatch(await r.json(), batch.starts, now));
    } catch { failed.push('Y Combinator ' + batch.slug); }
  }
  const unique = new Map(found.map(f => [f.url, f]));
  return {funding: [...unique.values()].sort((a, b) => b.score - a.score).slice(0, YC_LIMIT), failed: failed.length ? ['Y Combinator'] : []};
}
