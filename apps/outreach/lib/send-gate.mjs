// Fixed checks on an email before it can be approved for sending. No model involved, so text planted in a
// prospect's website or reply cannot talk its way past them. Returns a list of problems; empty means clear.
// Our own implementation of the idea in Sellbird's pre-send gate (AGPL); none of its code was copied.

const SHARED_HOSTS = /^(cal\.com|calendly\.com|zcal\.co|savvycal\.com)$/;
const PLACEHOLDER = /\{\{[^}]*\}\}|\{\s*(?:first_?name|name|company|role)\s*\}|\[\s*(?:first ?name|name|company|your name|insert[^\]]*|link|date|portfolio link|booking link)\s*\]|<\s*(?:first ?name|company)\s*>/i;
const BANNED = /\b(save you|savings|guarantee[ds]?|risk[- ]free|no obligation|act now|limited time|100% free|click here|i hope this (?:email|message) finds you well|just checking in|as per my last email)\b/i;
const PAYMENT = /\b(wire transfer|bank transfer|routing number|account number|iban|swift code|bitcoin|btc|ethereum|usdt|crypto(?:currency)? wallet|gift ?cards?|zelle|venmo|western union|paypal\.me)\b/i;
export const DEFAULT_LINKS = {portfolio: 'https://satavue.com/', booking: 'https://cal.com/sataview/15min'};
export const OUR_DOMAINS = ['satavue.com', 'satavuestudio.com'];
const MAX_WORDS = 200, MAX_LINKS = 3;

const host = value => { try { return new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const digits = s => String(s || '').replace(/\D/g, '');

// What counts as ours: our domains, the recipient's domain and our saved links (a shared booking host such as
// cal.com only through our exact link, since it hosts everyone's pages).
export function allowList({links = {}, domains = [], recipient = '', phones = ''} = {}) {
  const urls = Object.values(links).filter(v => typeof v === 'string' && /^https:\/\//.test(v));
  const own = new Set([...domains, ...urls.map(host).filter(h => !SHARED_HOSTS.test(h)), recipient.split('@')[1] || ''].map(d => String(d).toLowerCase().replace(/^www\./, '')).filter(Boolean));
  return {domains: own, urls: urls.map(u => u.replace(/\/$/, '').toLowerCase()), phones: digits(phones)};
}

const ours = (found, allow) => {
  const h = host(found);
  if (!h) return true;
  if ([...allow.domains].some(d => h === d || h.endsWith('.' + d))) return true;
  const url = found.toLowerCase().replace(/^(?!https?:\/\/)/, 'https://').replace(/^http:/, 'https:').replace(/\/\/www\./, '//');
  return allow.urls.some(u => url.startsWith(u.replace(/\/\/www\./, '//')));
};

export function sendGate({subject = '', body = '', verification = '', followUp = false}, allow = allowList()) {
  const problems = [];
  const text = subject + '\n' + body;
  if (PLACEHOLDER.test(text)) problems.push('Fill in the placeholder: ' + PLACEHOLDER.exec(text)[0] + '.');
  if (BANNED.test(text)) problems.push('Remove "' + BANNED.exec(text)[0] + '". It reads as spam or promises something we do not.');
  if (!followUp && /^\s*(re|fwd?)\s*:/i.test(subject)) problems.push('A first email cannot start its subject with "Re:" or "Fwd:".');
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  if (words > MAX_WORDS) problems.push('Shorten the email to ' + MAX_WORDS + ' words or fewer (it has ' + words + ').');
  const links = [...body.matchAll(/https?:\/\/[^\s<>()"']+/gi)].map(m => m[0].replace(/[.,;:!?]+$/, ''));
  if (links.length > MAX_LINKS) problems.push('Use at most ' + MAX_LINKS + ' links (it has ' + links.length + ').');
  const bare = [...body.replace(/https?:\/\/[^\s<>()"']+/gi, ' ').matchAll(/\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|co|net|org|ai|app|dev|xyz|me|info|biz|ru|cn|top|link)\b(?:\/[^\s<>()"']*)?/gi)].map(m => m[0]);
  const dotted = [...body.matchAll(/\b([a-z0-9-]+)\s*[[(]?\s*dot\s*[\])]?\s*(com|io|net|org|ai|co)\b/gi)].map(m => m[1] + '.' + m[2]);
  const foreign = [...new Set([...links, ...bare, ...dotted].filter(f => !ours(f, allow)).map(host))];
  if (foreign.length) problems.push('Links or addresses that are not ours: ' + foreign.join(', ') + '.');
  const phones = [...body.matchAll(/(?:\+?\d[\d\s().-]{7,}\d)/g)].map(m => digits(m[0])).filter(d => d.length >= 9 && d.length <= 15 && !/^(19|20)\d{6}$/.test(d));
  if (phones.some(d => !allow.phones.includes(d))) problems.push('Remove the phone number that is not ours.');
  if (PAYMENT.test(text)) problems.push('Remove the payment request ("' + PAYMENT.exec(text)[0] + '").');
  if (/^guess/i.test(verification)) problems.push('This address is a guess from the company\'s email pattern. Verify it or replace it, then set Verification to match.');
  return problems;
}
