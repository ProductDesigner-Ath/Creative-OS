// Government tenders for design, web and video work: UK Contracts Finder, EU TED and US SAM.gov.
const DAY = 86400000;
export const DESIGN_CPV = ['72413', '79822', '79930', '92111', '79342', '79341', '72212'];
export const DESIGN_NAICS = ['541430', '541810', '512110', '541613'];
const DESIGN_TITLE = /\b(website|web ?site|web design|redesign|branding|brand identity|rebrand|logo|graphic design|creative services|design services|video production|animation|motion graphics|ux|user experience|digital design|marketing materials|campaign creative)\b/i;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const firstText = v => typeof v === 'string' ? v : Array.isArray(v) ? firstText(v[0]) : v && typeof v === 'object' ? firstText(v.eng || v.ENG || Object.values(v)[0]) : '';

export function parseContractsFinder(data) {
  return (data?.releases || []).map(r => {
    const t = r.tender || {};
    const cpv = [t.classification, ...(t.additionalClassifications || [])].map(c => String(c?.id || ''));
    const url = (t.documents || []).find(d => d.documentType === 'tenderNotice')?.url || '';
    if (!(cpv.some(c => DESIGN_CPV.some(p => c.startsWith(p))) || DESIGN_TITLE.test(t.title || '')) || !/^https:\/\//.test(url)) return null;
    const due = String(t.tenderPeriod?.endDate || '').slice(0, 10);
    return {company: clip(r.buyer?.name || r.parties?.find(p => p.roles?.includes('buyer'))?.name, 200), title: clip(t.title, 500),
      due: /^\d{4}-\d\d-\d\d$/.test(due) ? due : null, url, region: 'UK', platform: 'Contracts Finder',
      value: t.value?.amount ? t.value.currency + ' ' + Math.round(t.value.amount).toLocaleString('en-GB') : '', excerpt: clip(t.description, 600)};
  }).filter(r => r?.company && r.due);
}

export function parseTed(data) {
  return (data?.notices || []).map(n => {
    const id = String(n['publication-number'] || '');
    const due = String(firstText(n['deadline-receipt-tender-date-lot']) || '').slice(0, 10);
    const title = clip(firstText(n['notice-title']), 500);
    const url = n.links?.html?.ENG || (id ? 'https://ted.europa.eu/en/notice/-/detail/' + id : '');
    return {company: clip(firstText(n['buyer-name']), 200), title: title || 'EU tender ' + id, due: /^\d{4}-\d\d-\d\d$/.test(due) ? due : null,
      url, region: 'EU' + (n['buyer-country'] ? ' · ' + firstText(n['buyer-country']) : ''), platform: 'EU TED', value: '', excerpt: ''};
  }).filter(r => r.company && r.due && /^https:\/\//.test(r.url));
}

export function parseSam(data) {
  return (data?.opportunitiesData || []).map(o => ({
    company: clip(String(o.fullParentPathName || o.department || '').split('.').filter(Boolean).at(-1), 200), title: clip(o.title, 500),
    due: /^\d{4}-\d\d-\d\d/.test(o.responseDeadLine || '') ? o.responseDeadLine.slice(0, 10) : null,
    url: /^https:\/\//.test(o.uiLink || '') ? o.uiLink : '', region: 'USA', platform: 'SAM.gov', value: '', excerpt: clip(o.naicsCode ? 'NAICS ' + o.naicsCode : '', 600)
  })).filter(r => r.company && r.due && r.url && (DESIGN_NAICS.includes(String(r.excerpt).slice(6)) || DESIGN_TITLE.test(r.title)));
}

const usDate = d => { const x = new Date(d); return String(x.getUTCMonth() + 1).padStart(2, '0') + '/' + String(x.getUTCDate()).padStart(2, '0') + '/' + x.getUTCFullYear(); };

export async function scanTenders(get, env = {}, now = Date.now()) {
  const found = [], failed = [];
  const since = new Date(now - 7 * DAY);
  const run = async (name, fn) => { try { found.push(...await fn()); } catch { failed.push(name); } };
  await Promise.all([
    run('Contracts Finder', async () => {
      const out = [];
      for (const keyword of ['website', 'design', 'branding', 'video']) {
        const r = await get('https://www.contractsfinder.service.gov.uk/Published/Notices/OCDS/Search?stages=tender&limit=100&keyword=' + keyword + '&publishedFrom=' + since.toISOString().slice(0, 19) + 'Z',
          {redirect: 'error', signal: AbortSignal.timeout(12000), headers: {Accept: 'application/json'}});
        if (!r.ok) throw Error();
        out.push(...parseContractsFinder(await r.json()));
      }
      return out;
    }),
    run('EU TED', async () => {
      const ymd = since.toISOString().slice(0, 10).replace(/-/g, '');
      const r = await get('https://api.ted.europa.eu/v3/notices/search', {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
        headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({query: 'classification-cpv IN (72413000 79822500 79930000 92111000 79342000 79341000) AND publication-date>=' + ymd,
          fields: ['notice-title', 'buyer-name', 'buyer-country', 'deadline-receipt-tender-date-lot', 'publication-number', 'links'], limit: 100, page: 1, scope: 'ACTIVE'})});
      if (!r.ok) throw Error();
      return parseTed(await r.json());
    }),
    env.SAM_API_KEY ? run('SAM.gov', async () => {
      const out = [];
      for (const code of DESIGN_NAICS) {
        const params = new URLSearchParams({api_key: env.SAM_API_KEY, postedFrom: usDate(since), postedTo: usDate(now), ncode: code, ptype: 'o,k,p', limit: '100'});
        const r = await get('https://api.sam.gov/opportunities/v2/search?' + params, {redirect: 'error', signal: AbortSignal.timeout(12000)});
        if (!r.ok) throw Error();
        out.push(...parseSam(await r.json()).map(t => ({...t, excerpt: 'NAICS ' + code})));
      }
      return out;
    }) : (failed.push('SAM.gov (set SAM_API_KEY)'), null)
  ]);
  const unique = new Map(found.filter(t => Date.parse(t.due) + DAY > now).map(t => [t.url, t]));
  return {tenders: [...unique.values()], failed};
}
