// Finds who decides from a company's own website, and works out their email address from the company's
// address pattern. No paid lookup: the homepage plus up to five of the site's own team, about and contact pages.
// Our own implementation of ideas described by Sellbird (AGPL); none of its code was copied.
import {fetchPage} from './site-signals.mjs';
import {domainOf} from './prospects.mjs';

const MAX_PAGES = 6, MAX_PEOPLE = 2;
const PAGE = /\b(team|about|people|leadership|founders?|our[- ]story|who[- ]we[- ]are|company|contact|meet)\b/i;
const TITLE = /\b(co-?founder|founder|ceo|cto|coo|cmo|cpo|chief [a-z]+ officer|president|owner|proprietor|managing (?:director|partner)|principal|partner|head of [a-z]+|director|vp|vice president|creative director|design lead|marketing (?:lead|manager))\b/i;
const OWNER = /founder|ceo|owner|proprietor|president|managing|principal/i;
const NOT_CURRENT = /\b(former|past|late|ex-|retired|emeritus)\b/i;
const STOP = new Set(['team', 'our', 'meet', 'the', 'experts', 'about', 'contact', 'us', 'get', 'in', 'touch', 'services', 'leadership', 'company', 'story', 'who', 'we', 'are', 'read', 'more', 'learn', 'view', 'all', 'home', 'work', 'careers', 'blog', 'news', 'privacy', 'policy', 'terms', 'founder', 'ceo', 'director', 'head', 'of', 'and', 'board', 'advisors', 'investors', 'customers', 'case', 'studies', 'product', 'design', 'new', 'york', 'san', 'francisco', 'los', 'angeles']);
const GENERIC = /^(owner|office|info|hello|hi|contact|team|founders|admin|studio|enquiries|inquiries)$/;
const NAME = /^[A-Z][a-zA-Z'’-]+(?: [A-Z]\.)?(?: [A-Z][a-zA-Z'’-]+){1,2}$/;

const isName = s => NAME.test(s) && s.split(/\s+/).every(w => !STOP.has(w.toLowerCase().replace(/\.$/, '')));
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const entities = s => s.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function textLines(html) {
  return entities(String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, ' ')
    .replace(/<br\s*\/?>|<\/(?:p|div|h\d|li|dt|dd|td|th|figcaption|section|article|header|footer)>|<(?:p|div|h\d|li|dt|dd|figcaption)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')).split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// Same-site links whose address or text suggests people are named there.
export function peoplePages(html, base) {
  const home = new URL(base), host = home.hostname.replace(/^www\./, '');
  const found = new Set();
  for (const [, href, text] of String(html || '').matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url;
    try { url = new URL(href, base); } catch { continue; }
    if (url.protocol !== 'https:' || url.hostname.replace(/^www\./, '') !== host || url.pathname === '/' || url.pathname === home.pathname) continue;
    if (!PAGE.test(url.pathname) && !PAGE.test(text.replace(/<[^>]+>/g, ' '))) continue;
    url.hash = ''; url.search = '';
    found.add(url.href);
  }
  return [...found].slice(0, MAX_PAGES - 1);
}

// The organisation's own founder and employee entries in schema.org data. A blog post's author is not staff.
function schemaPeople(html) {
  const people = [];
  const walk = node => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node['@graph']) walk(node['@graph']);
    if (/Organization|Corporation|LocalBusiness/i.test([].concat(node['@type'] || []).join(' '))) {
      for (const [key, role] of [['founder', 'Founder'], ['founders', 'Founder'], ['employee', ''], ['employees', '']])
        for (const p of [].concat(node[key] || [])) if (p?.name && isName(String(p.name).trim())) people.push({name: String(p.name).trim(), role: String(p.jobTitle || role).trim()});
    }
  };
  for (const [, json] of String(html || '').matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(json)); } catch {}
  }
  return people;
}

// Named people with a current title: cards (name, then title), "Name, Title" lines, "founded by Name" sentences
// and schema.org data. Testimonials ("Founder at Quillnest") and former owners are left out.
export function peopleFrom(html) {
  const lines = textLines(html);
  const people = schemaPeople(html);
  const goodTitle = t => t.length <= 80 && TITLE.test(t) && !NOT_CURRENT.test(t) && !/\b(at|@)\s+[A-Z]/.test(t) && !/[“"”]/.test(t);
  lines.forEach((line, i) => {
    if (isName(line) && lines[i + 1] && goodTitle(lines[i + 1])) people.push({name: line, role: lines[i + 1]});
    const same = /^([A-Z][\w'’.-]+(?: [A-Z][\w'’.-]+){1,2})\s*[,–—|-]\s*(.{2,80})$/.exec(line);
    if (same && isName(same[1]) && goodTitle(same[2])) people.push({name: same[1], role: same[2]});
    for (const m of line.matchAll(/\b(co-founded|founded|started|owned(?: and operated)?|led)\s+(?:today\s+)?by\s+(?:(?:CEO|President|founder)\s+)?([A-Z][a-z'’-]+(?: [A-Z][a-z'’-]+){1,2})/g))
      if (isName(m[2]) && !NOT_CURRENT.test(line.slice(Math.max(0, m.index - 20), m.index))) people.push({name: m[2], role: /owned/.test(m[1]) ? 'Owner' : /led/.test(m[1]) ? 'Leader' : 'Founder'});
  });
  const seen = new Map();
  for (const p of people) { const key = p.name.toLowerCase(); if (!seen.has(key) || (!seen.get(key).role && p.role)) seen.set(key, p); }
  return [...seen.values()];
}

// Addresses printed on the page, including the usual hiding tricks: Cloudflare email protection,
// data-user/data-domain links and "name [at] domain [dot] com". Never invented from other text.
export function emailsFrom(html) {
  const page = String(html || '');
  const found = new Set((entities(page).toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/g) || []));
  for (const [, hex] of page.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
    const key = parseInt(hex.slice(0, 2), 16);
    let out = '';
    for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
    found.add(out.toLowerCase());
  }
  for (const [, user, domain] of page.matchAll(/data-user=["']([\w.+-]+)["'][^>]*data-domain=["']([\w.-]+\.[a-z]{2,})["']/gi)) found.add((user + '@' + domain).toLowerCase());
  for (const [, user, host, tld] of page.matchAll(/\b([\w.+-]+)\s*[[(]\s*at\s*[\])]\s*([\w-]+(?:\s*[[(]\s*dot\s*[\])]\s*[\w-]+)*)\s*[[(]\s*dot\s*[\])]\s*([a-z]{2,})\b/gi))
    found.add((user + '@' + host.replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, '.') + '.' + tld).toLowerCase());
  return [...found].filter(e => /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) && !/\.(png|jpe?g|gif|svg|webp)$/.test(e));
}

export const FORMATS = {
  'first.last': (f, l) => f + '.' + l, first: f => f, flast: (f, l) => f[0] + l, firstlast: (f, l) => f + l,
  'f.last': (f, l) => f[0] + '.' + l, first_last: (f, l) => f + '_' + l, firstl: (f, l) => f + l[0], last: (f, l) => l
};
const parts = name => { const words = name.split(/\s+/).filter(w => !/^[A-Z]\.$/.test(w)).map(plain).filter(Boolean); return [words[0], words.at(-1)]; };
const owners = (local, people) => Object.entries(FORMATS).flatMap(([format, make]) =>
  people.filter(p => { const [f, l] = parts(p.name); return f && l && make(f, l) === local; }).map(p => ({format, person: p})));

// Learns the company's address format from published addresses that exactly one named person could own.
export function learnPattern(emails, people, domain) {
  for (const email of emails) {
    const [local, host] = email.split('@');
    if (host !== domain) continue;
    const matches = owners(local, people);
    if (matches.length && new Set(matches.map(m => m.person.name)).size === 1) return matches[0].format;
  }
  return '';
}

// Up to two contacts from the site: owners first. A person's own published address is used as is; otherwise
// the learned pattern, or first.last with no evidence, marked as a guess. A guess that another named person could
// own is not made. With nobody reachable, a general inbox the site prints (info@, hello@) is used instead.
export function siteContacts({people, emails, domain, pages = {}}) {
  const ranked = [...people].sort((a, b) => Number(OWNER.test(b.role)) - Number(OWNER.test(a.role)));
  const pattern = learnPattern(emails, people, domain);
  const own = emails.filter(e => e.endsWith('@' + domain));
  const contacts = [];
  for (const p of ranked.slice(0, MAX_PEOPLE)) {
    const [f, l] = parts(p.name);
    const published = own.find(e => { const m = owners(e.split('@')[0], people); return m.length && m.every(x => x.person === p); });
    const format = pattern || 'first.last';
    const guess = f && l ? FORMATS[format](f, l) + '@' + domain : '';
    const clash = guess && people.some(o => o !== p && (() => { const [of, ol] = parts(o.name); return of && ol && FORMATS[format](of, ol) + '@' + domain === guess; })());
    const email = published || (clash ? null : guess || null);
    contacts.push({name: p.name.slice(0, 200), role: p.role.slice(0, 200), email, email_status: 'unverified', linkedin: '',
      source: published ? 'Company website' : email ? 'Company website · guessed ' + format + (pattern ? ' (learned)' : '') : 'Company website',
      source_url: pages[p.name] || '', confidence: published ? 70 : pattern ? 50 : 20});
  }
  if (!contacts.some(c => c.email)) {
    const inbox = own.find(e => GENERIC.test(e.split('@')[0]));
    if (inbox) contacts.push({name: '', role: 'General inbox', email: inbox, email_status: 'unverified', linkedin: '', source: 'Company website', source_url: pages[inbox] || '', confidence: 40});
  }
  return contacts;
}

export const isGuess = contact => /guessed/.test(contact?.source || '');

// Reads the homepage and up to five people pages, then returns site contacts. Empty when the site cannot be read.
export async function findOnSite(domainValue, get = fetch) {
  const domain = domainOf(domainValue);
  if (!domain) return [];
  const home = await fetchPage('https://' + domain + '/', get);
  if (!home) return [];
  const pages = [home];
  for (const url of peoplePages(home.html, home.url)) { const page = await fetchPage(url, get); if (page) pages.push(page); }
  const people = [], emails = [], where = {};
  for (const page of pages) {
    for (const p of peopleFrom(page.html)) if (!people.some(o => o.name.toLowerCase() === p.name.toLowerCase())) { people.push(p); where[p.name] = page.url; }
    for (const e of emailsFrom(page.html)) if (!emails.includes(e)) { emails.push(e); where[e] = page.url; }
  }
  return siteContacts({people, emails, domain, pages: where});
}
