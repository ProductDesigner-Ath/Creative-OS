import seed from './leads.json' with { type: 'json' };
import { normalizeLead, parseCSV, mergeLeads } from '../../../outreach/model.mjs';

export const key = 'creative-os-revamp-demo-v1';
export const legacyKey = 'creative-os-outreach-v1';
export const stages = ['New', 'Replied', 'Call booked', 'Proposal', 'Won', 'Not now', 'Lost'];
export function demo() {
  const rows = {
    discover: [...seed.picks, ...seed.queue],
    leads: seed.leads,
    companies: [
      ...seed.companies,
      { name: 'Kestrel Labs Ltd', info: 'Funded startup · Dublin', status: 'Duplicate candidate', people: 2 },
    ],
    outreach: [
      ...seed.mail,
      { name: 'Tidepool Apps', kind: 'First email', group: 'Blocked', details: ['Address bounced'] },
      { name: 'Sable Logistics', kind: 'First email', group: 'Sent', details: ['Follow-up pending'] },
    ],
    meetings: [
      ...seed.meetings,
      {
        name: 'Discovery call · Nordlicht Studio',
        day: 'Today',
        time: '10:30',
        info: '41 min · Add your notes',
        group: 'Needs notes',
      },
    ],
  };
  return Object.fromEntries(
    Object.entries(rows).map(([k, list]) => [k, list.map((r, i) => ({ ...r, id: k + i }))]),
  );
}
export const money = (v) => (Number(v) ? '$' + Number(v).toLocaleString('en-US') : '—');
export function fromLead(l) {
  if (typeof l.company !== 'string' || !l.company.trim()) throw Error('Missing company name.');
  return {
    id: l.id,
    name: l.company,
    info: [l.industry || l.market, l.city || l.location].filter(Boolean).join(' · '),
    contact: l.contact,
    address: l.email,
    stage: l.status || 'New',
    email: l.emailStage,
    next: l.nextAction,
    owner: l.owner,
    fit: l.score,
    value: money(l.valueUsd),
    note: l.notes,
    draft: [l.subject, l.body].filter(Boolean).join('\n'),
    needs: l.emailStage === 'Ready for review' || l.emailStage === 'Follow-up due',
  };
}
export function snapshot(raw) {
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !['leads', 'events', 'systems', 'tags'].every((k) => Array.isArray(data[k])))
    throw Error('Choose a Creative OS v1 JSON backup.');
  const leads = data.leads.map((l, i) => ({ ...fromLead(l), id: 'view' + i }));
  if (leads.some((l) => Object.values(l).some((v) => v != null && typeof v === 'object')))
    throw Error('Unexpected lead fields. Original data unchanged.');
  return {
    leads,
    companies: leads.map((l) => ({ ...l, status: l.stage })),
    discover: [],
    outreach: leads
      .filter((l) => l.draft)
      .map((l) => ({
        ...l,
        group: l.email === 'Sent' ? 'Sent' : 'Needs review',
        kind: l.email,
        details: [l.address, l.draft],
      })),
    meetings: data.leads.flatMap((l, i) =>
      l.meetingAt
        ? [
            {
              ...leads[i],
              day: String(l.meetingAt),
              group: Date.parse(l.meetingAt) < Date.now() ? 'Past' : 'Upcoming',
            },
          ]
        : [],
    ),
  };
}
export function previewCSV(text, rows) {
  const existing = rows.map((l) => ({ company: l.name, email: l.address, contact: l.contact }));
  const incoming = parseCSV(text).map((r) => ({ ...normalizeLead(r, crypto.randomUUID()), original: r }));
  const result = mergeLeads(existing, incoming);
  return {
    skipped: result.skipped,
    added: result.leads.slice(existing.length).map((l) => ({ ...fromLead(l), original: l.original })),
  };
}
export function addLeads(data, rows) {
  const seen = new Set(data.companies.map((c) => c.name.toLowerCase()));
  const companies = [];
  for (const r of rows)
    if (!seen.has(r.name.toLowerCase())) {
      seen.add(r.name.toLowerCase());
      companies.push({ ...r, status: r.stage, people: r.contact ? 1 : 0, touch: 'Today', label: 'Open deal' });
    }
  return { ...data, leads: [...rows, ...data.leads], companies: [...companies, ...data.companies] };
}
