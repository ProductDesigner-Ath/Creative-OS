// Automation up to the send: after a prospect is accepted, find the best contact, guess their time zone
// and write a first draft from the signal that surfaced them. Nothing here sends; a person approves every email.
import {draftEvidence} from './draft-generator.mjs';
import {claudeDraft} from './claude-drafts.mjs';

// Country, region and city words mapped to a representative IANA zone. First match wins.
const ZONES = [
  [/\b(uk|united kingdom|england|scotland|wales|london|manchester|leeds|bristol|edinburgh|glasgow)\b/i, 'Europe/London'],
  [/\b(ireland|dublin)\b/i, 'Europe/Dublin'],
  [/\b(portugal|lisbon|porto)\b/i, 'Europe/Lisbon'],
  [/\b(germany|berlin|munich|hamburg|france|paris|lyon|spain|madrid|barcelona|italy|milan|rome|netherlands|amsterdam|rotterdam|belgium|brussels|austria|vienna|switzerland|zurich|geneva|sweden|stockholm|denmark|copenhagen|norway|oslo|poland|warsaw|czech|prague|hungary|budapest|croatia|slovenia|slovakia|luxembourg|malta|fra|deu|esp|ita|nld|bel|aut|che|swe|dnk|nor|pol)\b/i, 'Europe/Berlin'],
  [/\b(finland|helsinki|estonia|tallinn|latvia|riga|lithuania|vilnius|greece|athens|romania|bucharest|bulgaria|sofia|cyprus)\b/i, 'Europe/Helsinki'],
  [/\b(uae|united arab emirates|dubai|abu dhabi|oman|muscat)\b/i, 'Asia/Dubai'],
  [/\b(saudi|riyadh|jeddah|qatar|doha|bahrain|kuwait)\b/i, 'Asia/Riyadh'],
  [/\b(egypt|cairo)\b/i, 'Africa/Cairo'],
  [/\b(jordan|amman|lebanon|beirut)\b/i, 'Asia/Amman'],
  [/\b(israel|tel aviv)\b/i, 'Asia/Jerusalem'],
  [/\b(india|bangalore|bengaluru|mumbai|delhi|pune|hyderabad)\b/i, 'Asia/Kolkata'],
  [/\b(california|san francisco|bay area|los angeles|seattle|portland|oregon|washington state|nevada|las vegas|\bca\b|\bwa\b|\bor\b)\b/i, 'America/Los_Angeles'],
  [/\b(colorado|denver|utah|salt lake|arizona|phoenix|\bco\b|\but\b|\baz\b)\b/i, 'America/Denver'],
  [/\b(texas|austin|dallas|houston|illinois|chicago|minnesota|minneapolis|missouri|wisconsin|tennessee|nashville|\btx\b|\bil\b|\bmn\b)\b/i, 'America/Chicago'],
  [/\b(new york|nyc|brooklyn|boston|massachusetts|florida|miami|georgia|atlanta|north carolina|virginia|pennsylvania|philadelphia|new jersey|washington,? dc|maryland|ohio|michigan|detroit|\bny\b|\bma\b|\bfl\b|\bnj\b|\bga\b|\bpa\b)\b/i, 'America/New_York'],
  [/\b(toronto|ontario|montreal|ottawa)\b/i, 'America/Toronto'],
  [/\b(vancouver|british columbia)\b/i, 'America/Vancouver'],
  [/\b(usa|united states|us\b|remote \(us\))\b/i, 'America/New_York'],
  [/\b(eu\b|europe)\b/i, 'Europe/Berlin'],
  [/\b(middle east|mena|gcc)\b/i, 'Asia/Dubai']
];

// Best guess of the recipient's time zone from the lead's location fields. '' when unknown.
export function zoneFor(lead = {}) {
  const text = [lead.location, lead.city, lead.country].filter(Boolean).join(' ');
  return ZONES.find(([pattern]) => pattern.test(text))?.[1] || '';
}

const DECIDER = /founder|ceo|chief|head|director|vp\b|vice president|owner|president/i;
// Best person to write to: verified before risky, decision makers before others. Null when nobody has an email.
export function bestContact(contacts = []) {
  const rank = c => (c.email_status === 'verified' ? 4 : c.email_status === 'risky' ? 2 : 0) + (DECIDER.test(c.role || '') ? 1 : 0) - (/guessed/.test(c.source || '') ? 1 : 0);
  return contacts.filter(c => c.email).sort((a, b) => rank(b) - rank(a) || (b.confidence || 0) - (a.confidence || 0))[0] || null;
}

// Public requests found on community boards get a proposal to post there, not a cold email.
export function draftKind(lead) {
  return /^Public request · /.test(lead.source || '') && !lead.email ? 'proposal' : 'email';
}

// What the first message should do, by offer track and kind. Never prices, savings or invented claims.
export function directionFor(lead, kind) {
  if (kind === 'proposal') return 'Write a short reply to their public request, as a proposal to post on that board. Restate what they asked for in one line, say how Satavue would handle it, and offer a rough quote after a short call. No email greeting or sign-off formalities.';
  if (lead.offer === 'project') return 'They have a specific one-time need. Name it, explain in one line how Satavue would deliver it, and offer a rough quote after a short call.';
  return 'Offer Satavue as their embedded design team on a monthly subscription, tied to the reason they surfaced (funding, hiring or growth). Invite a short call. Do not mention prices or savings.';
}

const FIT = 'Also judge fit: if the evidence does not show a funded software company or a clear design need, start reply with "Weak fit:" and the reason.';

// Fills contact, time zone and a first draft on a lead. Failures become warnings; the lead is always returned.
export async function prepareLead({lead, contacts = [], document = {}, draft, verify = null, confirm = null}) {
  const next = {...lead};
  const warnings = [];
  let pool = contacts;
  // With a checker, skip people whose address is throwaway or whose domain takes no mail.
  if (verify) {
    const usable = [];
    for (const c of contacts.filter(c => c.email)) {
      const result = await verify(c.email);
      if (result.ok) usable.push(c); else warnings.push(c.email + ': ' + result.note);
      if (result.status === 'personal') warnings.push(c.email + ' is a personal mailbox.');
    }
    pool = usable;
  }
  // With a confirmer, check the chosen address with Hunter unless it is already verified; try up to three people.
  let person = bestContact(pool);
  for (let tries = 0; confirm && person && person.email_status !== 'verified' && tries < 3; tries++) {
    let status;
    try { status = await confirm(person); } catch { warnings.push('Could not verify ' + person.email + ' with Hunter.'); break; }
    if (status !== 'invalid') { person = {...person, email_status: status}; break; }
    warnings.push(person.email + ' failed Hunter verification.');
    pool = pool.filter(c => c !== person);
    person = bestContact(pool);
  }
  if (person) Object.assign(next, {contact: person.name, role: person.role, email: person.email,
    verification: person.email_status === 'verified' ? 'Verified' : /guessed/.test(person.source || '') ? 'Guess' : 'Unverified'});
  else if (lead.email) warnings.push('Kept the saved email; no stored contact matched.');
  const zone = zoneFor(next);
  if (zone) next.timezone = zone; else warnings.push('Recipient time zone unknown. Your own time zone will be used for the send slot.');
  const kind = draftKind(next);
  if (kind === 'email' && !next.email) {
    warnings.push('No email found yet. Add the website and look up contacts, or add one by hand.');
    return {lead: {...next, nextAction: 'Find decision makers'}, kind, fit: '', warnings};
  }
  let generated;
  try { generated = await draft(draftEvidence(next), document, directionFor(next, kind) + ' ' + FIT); }
  catch (e) {
    warnings.push(/not_configured|anthropic|connection/i.test(e.message) ? 'Connect Claude in Connections to write drafts automatically.' : 'Draft not written: ' + String(e.message).slice(0, 200));
    return {lead: {...next, nextAction: 'Write first email'}, kind, fit: '', warnings};
  }
  const weak = generated.warnings.find(w => /^weak fit:/i.test(w));
  const fit = weak ? 'weak' : 'good';
  return {
    lead: {...next, subject: generated.subject, body: generated.body, draftWarnings: generated.warnings,
      emailStage: kind === 'proposal' ? next.emailStage : 'Ready for review',
      nextAction: kind === 'proposal' ? 'Review and post the proposal on ' + (next.source.split(' · ')[1] || 'the board') : weak ? 'Check fit, then review the draft' : 'Review and approve the draft'},
    kind, fit, warnings: [...warnings, ...generated.warnings]
  };
}

// Default drafter: the owner's Claude connection with the offer-aware direction.
export const claudeDrafter = (db, owner, env) => (evidence, document, direction) => claudeDraft(db, owner, env, evidence, document, 0, undefined, direction);
