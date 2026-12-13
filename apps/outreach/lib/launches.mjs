// Startup launches from Show HN (Hacker News search API, public). A new launch is a moment when a team
// often needs a landing page, brand or product polish. It is a reason to research, not proof of need.
const DAY = 86400000;
const SOFTWARE = /\b(saas|b2b|platform|api|app|dashboard|ai|agent|analytics|crm|workflow|automation|startup|for teams|for developers|tool)\b/i;
const NOT_PRODUCT = /\b(open[- ]source|library|cli|npm|crate|package|dotfiles|my (?:blog|weekend|side) project|toy|game jam|written in rust|in \d+ lines)\b/i;
const CODE_HOSTS = /^(?:www\.)?(?:github\.com|gitlab\.com|codeberg\.org|bitbucket\.org|news\.ycombinator\.com|npmjs\.com|pypi\.org|crates\.io|huggingface\.co)$/i;

// "Show HN: Acme – AI notes for sales calls" -> {name: 'Acme', pitch: 'AI notes for sales calls'}
export function launchTitle(title) {
  const rest = String(title || '').replace(/^show hn:\s*/i, '').trim();
  const m = rest.match(/^(.{2,60}?)\s+[–—-]\s+(.+)$/) || rest.match(/^(.{2,60}?):\s+(.+)$/);
  return m ? {name: m[1].trim(), pitch: m[2].trim()} : {name: '', pitch: rest};
}

export function launchScore(hit, now = Date.now()) {
  const reasons = [[45, 'New launch']];
  if (hit.points >= 20) reasons.push([10, hit.points + ' points']);
  if (hit.points >= 100) reasons.push([10, 'Front page']);
  if (SOFTWARE.test(hit.title)) reasons.push([10, 'Software product']);
  if (now - Date.parse(hit.created_at) < 3 * DAY) reasons.push([5, 'Launched this week']);
  return {score: Math.min(80, reasons.reduce((n, [p]) => n + p, 0)), reasons: reasons.map(([p, l]) => l + ' +' + p).join(' · ')};
}

// Keeps launches of named products with their own https website; drops code libraries and hobby projects.
export function parseShowHn(data, now = Date.now()) {
  return (data?.hits || []).flatMap(hit => {
    const {name, pitch} = launchTitle(hit.title);
    let host = '';
    try { host = new URL(hit.url).hostname; } catch {}
    if (!name || !/^https:\/\//.test(hit.url || '') || CODE_HOSTS.test(host) || NOT_PRODUCT.test(hit.title) || !/^\d+$/.test(String(hit.objectID))) return [];
    const {score, reasons} = launchScore(hit, now);
    return [{kind: 'launch', platform: 'Show HN', url: 'https://news.ycombinator.com/item?id=' + hit.objectID, company: name.slice(0, 200),
      title: ('Show HN: ' + name + ' – ' + pitch).slice(0, 500), excerpt: (hit.url + ' · ' + pitch).slice(0, 600), service: '', location: '',
      score, reasons, published_at: hit.created_at, deadline: null, offer: 'project', people: []}];
  });
}

export async function scanLaunches(get, now = Date.now()) {
  const since = Math.floor((now - 14 * DAY) / 1000);
  try {
    const r = await get('https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&hitsPerPage=200&numericFilters=' + encodeURIComponent('created_at_i>' + since + ',points>=5'),
      {redirect: 'error', signal: AbortSignal.timeout(12000)});
    if (!r.ok) throw Error();
    return {launches: parseShowHn(await r.json(), now), failed: []};
  } catch { return {launches: [], failed: ['Show HN']}; }
}
