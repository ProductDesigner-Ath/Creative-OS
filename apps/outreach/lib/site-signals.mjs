// Reads a prospect's public homepage once and notes what it is built on and whether it looks dated.
// These are hooks for a website or rebrand offer, never proof of need. Our own small fingerprint list;
// the GPL-licensed Wappalyzer data was not copied.
import {domainOf} from './prospects.mjs';

const BUILDERS = [
  ['Webflow', /data-wf-page|webflow\.js|content="Webflow"/i],
  ['Framer', /framerusercontent\.com|content="Framer/i],
  ['WordPress', /\/wp-content\/|\/wp-includes\/|content="WordPress/i],
  ['Wix', /static\.wixstatic\.com|content="Wix\.com/i],
  ['Squarespace', /static1\.squarespace\.com|squarespace-cdn\.com/i],
  ['Shopify', /cdn\.shopify\.com|Shopify\.theme/i],
  ['Bubble', /cdn\.bubble\.io|bubble_page_load_data/i],
  ['HubSpot CMS', /hs-sites\.com|hubspot\.net\/hub\//i],
  ['Next.js', /__NEXT_DATA__|\/_next\/static\//i],
  ['Notion site', /notion\.site|super\.so/i],
  ['Carrd', /carrd\.co/i]
];

export function siteSignals(html, now = Date.now()) {
  const page = String(html || '').slice(0, 600000);
  const builder = BUILDERS.find(([, pattern]) => pattern.test(page))?.[0] || '';
  const notes = [];
  if (builder) notes.push('Built on ' + builder);
  const years = [...page.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?((?:19|20)\d{2})/gi)].map(m => Number(m[1]));
  const year = new Date(now).getUTCFullYear();
  if (years.length && Math.max(...years) <= year - 2) notes.push('Footer copyright says ' + Math.max(...years));
  if (!/<meta[^>]+name=["']viewport["']/i.test(page)) notes.push('No mobile viewport tag');
  if (/jquery[.-]?(?:1|2)\.\d+(?:\.\d+)?(?:\.min)?\.js/i.test(page)) notes.push('Uses an old jQuery');
  if (/bootstrap(?:\.min)?\.css\?ver=3|bootstrap\/3\.\d/i.test(page)) notes.push('Uses Bootstrap 3');
  const dated = notes.some(n => /copyright|viewport|jQuery|Bootstrap 3/.test(n));
  return {builder, dated, notes};
}

// Fetches https://<domain>/ with a short timeout and size cap, following at most two redirects
// that stay on public https hosts. Returns null when the site cannot be read.
export async function readSite(domain, get = fetch, now = Date.now()) {
  let url = 'https://' + domainOf(domain) + '/';
  if (url === 'https:///') return null;
  for (let hop = 0; hop < 3; hop++) {
    const host = new URL(url).hostname;
    if (/^[\d.]+$|^\[|localhost|\.local$|\.internal$/i.test(host)) return null;
    let r;
    try { r = await get(url, {redirect: 'manual', signal: AbortSignal.timeout(8000), headers: {Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; CreativeOS site check)'}}); }
    catch { return null; }
    if (r.status >= 300 && r.status < 400) {
      const next = r.headers?.get?.('location');
      if (!next) return null;
      url = new URL(next, url).toString();
      if (!url.startsWith('https://')) return null;
      continue;
    }
    if (!r.ok || !/html/i.test(r.headers?.get?.('content-type') || 'text/html')) return null;
    const html = (await r.text()).slice(0, 600000);
    return siteSignals(html, now);
  }
  return null;
}
