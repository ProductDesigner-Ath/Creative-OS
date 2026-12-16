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

// Agencies credit themselves in the footer. A labelled credit ("Website by") is 0.9 confidence, a verb credit
// ("Built by") 0.75; anything weaker, such as "Powered by", is not recorded. Platforms are never agencies.
const PLATFORMS = /^(webflow|framer|wordpress|wix|squarespace|shopify|hubspot|bubble|carrd|notion|ghost|hostinger|godaddy|vercel|netlify|love|hand|us|the team|our team)\b/i;
export function agencyCredit(html) {
  const page = String(html || '');
  const tail = page.slice(Math.floor(page.length * 0.6));
  const hit = /\b(website|site|web design|design(?:ed)?|built|developed|made|crafted|created)\s+(?:with\s+\S+\s+)?by\s*(?:<a\b[^>]*>\s*)?(?:<[^>]+>\s*)*([A-Za-z0-9][\w&.' -]{1,40}?)\s*(?:<|$|\.|\||,)/i.exec(tail);
  if (!hit || PLATFORMS.test(hit[2].trim())) return null;
  return {name: hit[2].trim(), confidence: /website|site|design/i.test(hit[1]) ? 0.9 : 0.75};
}

const PROGRAMS = 'y ?combinator|yc|techstars|500 (?:global|startups)|antler|entrepreneur first|south park commons|pioneer|ai grant|plug and play|a16z speedrun|neo';
// What a startup says about itself: an accelerator, a raise, a hosted careers board. Customer lines such as
// "trusted by YC-backed startups" do not match.
export function selfClaims(html) {
  const text = String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const notes = [];
  const program = new RegExp('\\b(?:we(?:\'re| are)? (?:backed|funded) by|backed by|went through|graduated from|alumni of|part of)\\s+(' + PROGRAMS + ')\\b', 'i').exec(text)
    || /\((?:yc|y combinator)\s*[ws]\d{2}\)|\byc [ws]\d{2}\b/i.exec(text);
  if (program) notes.push('Says it is backed by ' + (/yc|y ?combinator/i.test(program[1] || program[0]) ? 'Y Combinator' : program[1]));
  const raise = /\bwe(?:'ve| have)? (?:just )?(?:raised|closed) (?:a |an |our )?(?:[$€£]\s?\d[\d.,]*\s?(?:m|mm|million|k|b|bn)?\b\s*)?(pre-seed|seed|series [a-d])?(?: round)?/i.exec(text);
  if (raise && (raise[1] || /[$€£]/.test(raise[0]))) notes.push('Announces a raise: "' + raise[0].trim() + '"');
  const board = /https:\/\/(?:boards\.|job-boards\.)?(greenhouse)\.io|https:\/\/jobs\.(lever)\.co|https:\/\/jobs\.(ashby)hq\.com|https:\/\/apply\.(workable)\.com|https:\/\/[\w-]+\.(recruitee)\.com/i.exec(String(html || ''));
  if (board) { const name = board.slice(1).find(Boolean); notes.push('Careers board on ' + name[0].toUpperCase() + name.slice(1).toLowerCase()); }
  return notes;
}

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
  const agency = agencyCredit(page);
  if (agency) notes.push('Site credits ' + agency.name + ' (' + (agency.confidence === 0.9 ? 'labelled' : 'likely') + ' current agency)');
  notes.push(...selfClaims(page));
  return {builder, dated, notes};
}

// Fetches one public https page with a short timeout and size cap, following at most two redirects
// that stay on public https hosts. Returns {url, html} or null when the page cannot be read.
export async function fetchPage(start, get = fetch) {
  let url = start;
  for (let hop = 0; hop < 3; hop++) {
    let host;
    try { host = new URL(url).hostname; } catch { return null; }
    if (!url.startsWith('https://') || /^[\d.]+$|^\[|localhost|\.local$|\.internal$/i.test(host)) return null;
    let r;
    try { r = await get(url, {redirect: 'manual', signal: AbortSignal.timeout(8000), headers: {Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; CreativeOS site check)'}}); }
    catch { return null; }
    if (r.status >= 300 && r.status < 400) {
      const next = r.headers?.get?.('location');
      if (!next) return null;
      url = new URL(next, url).toString();
      continue;
    }
    if (!r.ok || !/html/i.test(r.headers?.get?.('content-type') || 'text/html')) return null;
    return {url, html: (await r.text()).slice(0, 600000)};
  }
  return null;
}

// Reads https://<domain>/ once. Returns null when the site cannot be read.
export async function readSite(domain, get = fetch, now = Date.now()) {
  const host = domainOf(domain);
  if (!host) return null;
  const page = await fetchPage('https://' + host + '/', get);
  return page ? siteSignals(page.html, now) : null;
}
