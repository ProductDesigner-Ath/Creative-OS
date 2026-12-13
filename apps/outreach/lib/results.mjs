// Learn from results: how each lead source and offer track turns into accepted prospects, emails,
// replies, meetings and wins, and a small ranking nudge for sources that convert. Read-only.
const DAY = 86400000;
const CONTACTED_STAGES = ['Sent', 'Follow-up due', 'Replied', 'Bounced'];
const REPLIED_STATUS = ['Replied', 'Call booked', 'Proposal', 'Won'];
const MEETING_STATUS = ['Call booked', 'Proposal', 'Won'];

// "Funding signal · Y Combinator" -> "Y Combinator"; "Lead Desk CSV" -> "Lead Desk CSV".
export function platformOfLead(lead) {
  const parts = String(lead?.source || 'Manual').split(' · ');
  return (parts[1] || parts[0] || 'Manual').trim();
}

export function outcomeOf(lead, sent = new Set(), replies = new Set()) {
  const replied = replies.has(lead.id) || REPLIED_STATUS.includes(lead.status) || lead.emailStage === 'Replied';
  const contacted = replied || sent.has(lead.id) || CONTACTED_STAGES.includes(lead.emailStage) || lead.status === 'Pitched';
  const meeting = MEETING_STATUS.includes(lead.status) || !!lead.meetingAt;
  return {contacted, replied, meeting, won: lead.status === 'Won', lost: lead.status === 'Lost'};
}

const rate = (hit, total) => total ? Math.round(hit / total * 100) : null;

// One row per key (platform or offer): prospects found and decided, then lead outcomes.
export function resultsBy(key, {leads = [], signals = [], reviews = [], sent = new Set(), replies = new Set()}) {
  const rows = new Map();
  const row = k => { if (!rows.has(k)) rows.set(k, {key: k, found: new Set(), accepted: new Set(), dismissed: new Set(), leads: 0, contacted: 0, replied: 0, meetings: 0, won: 0, lost: 0}); return rows.get(k); };
  const decided = new Map(reviews.map(r => [r.company_key, r.decision]));
  for (const s of signals) {
    const r = row(key === 'offer' ? s.offer || 'subscription' : s.platform);
    r.found.add(s.company_key);
    if (decided.get(s.company_key) === 'accepted') r.accepted.add(s.company_key);
    if (decided.get(s.company_key) === 'dismissed') r.dismissed.add(s.company_key);
  }
  for (const lead of leads) {
    if (String(lead.id).startsWith('sample-')) continue;
    const r = row(key === 'offer' ? lead.offer || 'unset' : platformOfLead(lead));
    const o = outcomeOf(lead, sent, replies);
    r.leads++; r.contacted += o.contacted; r.replied += o.replied; r.meetings += o.meeting; r.won += o.won; r.lost += o.lost;
  }
  return [...rows.values()].map(r => {
    const decidedCount = r.accepted.size + r.dismissed.size;
    return {key: r.key, found: r.found.size, accepted: r.accepted.size, dismissed: r.dismissed.size, leads: r.leads, contacted: r.contacted,
      replied: r.replied, meetings: r.meetings, won: r.won, lost: r.lost,
      acceptRate: rate(r.accepted.size, decidedCount), replyRate: rate(r.replied, r.contacted), winRate: rate(r.won, r.contacted)};
  }).sort((a, b) => b.won - a.won || b.replied - a.replied || b.accepted - a.accepted || b.found - a.found);
}

export const MIN_DECIDED = 10, MIN_CONTACTED = 8;
// Score nudge per platform, from -15 to +15, only once a source has enough decisions or emails behind it.
// Smoothed rates compare each source with the average of all sources.
export function sourceWeights(rows) {
  const total = rows.reduce((t, r) => ({accepted: t.accepted + r.accepted, decided: t.decided + r.accepted + r.dismissed, replied: t.replied + r.replied, contacted: t.contacted + r.contacted}),
    {accepted: 0, decided: 0, replied: 0, contacted: 0});
  const baseAccept = (total.accepted + 1) / (total.decided + 2), baseReply = (total.replied + 1) / (total.contacted + 2);
  const weights = new Map();
  for (const r of rows) {
    let bonus = 0; const parts = [];
    const decided = r.accepted + r.dismissed;
    if (decided >= MIN_DECIDED) {
      const lift = Math.max(-1, Math.min(1, ((r.accepted + 1) / (decided + 2)) / baseAccept - 1));
      const points = Math.round(lift * 8);
      if (points) { bonus += points; parts.push((points > 0 ? 'You accept this source often ' : 'You often dismiss this source ') + (points > 0 ? '+' : '') + points); }
    }
    if (r.contacted >= MIN_CONTACTED) {
      const lift = Math.max(-1, Math.min(1, ((r.replied + 1) / (r.contacted + 2)) / baseReply - 1));
      const points = Math.round(lift * 10);
      if (points) { bonus += points; parts.push((points > 0 ? 'Replies above average ' : 'Replies below average ') + (points > 0 ? '+' : '') + points); }
    }
    bonus = Math.max(-15, Math.min(15, bonus));
    if (bonus) weights.set(r.key, {bonus, label: parts.join(' · ')});
  }
  return weights;
}

// Last 7 days against the 7 before: prospects found, decisions and emails sent; outcome totals to date.
export function weeklyReport({signals = [], reviews = [], history = [], leads = [], sent = new Set(), replies = new Set(), now = Date.now()}) {
  const window = (start, end) => {
    const inside = t => { const at = Date.parse(t); return at >= start && at < end; };
    return {
      found: new Set(signals.filter(s => inside(s.first_seen)).map(s => s.company_key)).size,
      accepted: reviews.filter(r => r.decision === 'accepted' && inside(r.decided_at)).length,
      dismissed: reviews.filter(r => r.decision === 'dismissed' && inside(r.decided_at)).length,
      emailsSent: history.filter(h => h.status === 'sent' && inside(h.attempted_at)).length
    };
  };
  const outcomes = leads.filter(l => !String(l.id).startsWith('sample-')).map(l => outcomeOf(l, sent, replies));
  const sources = resultsBy('platform', {leads, signals, reviews, sent, replies});
  const best = sources.filter(r => r.contacted >= 3).sort((a, b) => (b.replyRate ?? 0) - (a.replyRate ?? 0))[0];
  return {
    thisWeek: window(now - 7 * DAY, now), lastWeek: window(now - 14 * DAY, now - 7 * DAY),
    toDate: {contacted: outcomes.filter(o => o.contacted).length, replied: outcomes.filter(o => o.replied).length,
      meetings: outcomes.filter(o => o.meeting).length, won: outcomes.filter(o => o.won).length},
    bestSource: best ? {key: best.key, replyRate: best.replyRate, contacted: best.contacted} : null
  };
}
