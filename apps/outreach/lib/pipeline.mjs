export const companyKey = lead => lead.company.trim().replace(/\s+/g,' ').toLowerCase();

export function companies(leads) {
  const groups = new Map();
  for (const lead of leads) {
    const key = companyKey(lead);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(lead);
  }
  return [...groups.values()];
}

export function attentionReason(lead) {
  if (lead.status === 'Won' && lead.offer === 'project') return 'Offer the design subscription';
  if (['Won','Skipped','Lost'].includes(lead.status) || lead.emailStage === 'Unsubscribed') return '';
  if (lead.status === 'Call booked') return lead.meetingAt ? '' : 'Add meeting time';
  if (lead.emailStage === 'Bounced') return 'Review bounced email';
  if (lead.status === 'Replied' || lead.emailStage === 'Replied') return 'Review reply';
  if (lead.emailStage === 'Follow-up due') return 'Follow up';
  if (['Draft','Ready for review'].includes(lead.emailStage)) return 'Review draft';
  if (!lead.owner || !lead.nextAction) return 'Assign owner or next action';
  return '';
}

export function upcoming(leads, now = Date.now()) {
  return leads.filter(l => l.status === 'Call booked' && Date.parse(l.meetingAt) >= now)
    .sort((a,b) => Date.parse(a.meetingAt) - Date.parse(b.meetingAt));
}

export function localTime(iso) {
  const time = new Date(iso);
  if (!iso || !Number.isFinite(time.getTime())) return '';
  return new Date(time.getTime()-time.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

// The 15-minute event was renamed from sataview to satavue; a saved old link is read as the new one.
export const BOOKING_LINK='https://cal.com/satavue/15min';
export function bookingLink(document={}){
  const saved=document.outreachLinks?.booking;
  return !saved||/^https:\/\/cal\.com\/sataview\//.test(saved)?BOOKING_LINK:saved;
}
