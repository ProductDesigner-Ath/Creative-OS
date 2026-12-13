// Cheap email checks before spending a lookup credit or approving outreach: format, throwaway domains
// (CC0 list in data/disposable-domains.txt), personal mailbox providers, and whether the domain receives mail.
// Uses DNS only. It never connects to a mail server, so it cannot tell whether one person's mailbox exists.
import {readFileSync} from 'node:fs';
import {resolveMx} from 'node:dns/promises';

let disposable;
export function disposableDomains() {
  if (!disposable) {
    let text = '';
    try { text = readFileSync(new URL('../data/disposable-domains.txt', import.meta.url), 'utf8'); } catch {}
    disposable = new Set(text.split('\n').map(l => l.trim().toLowerCase()).filter(l => /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(l)));
  }
  return disposable;
}

const PERSONAL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'msn.com',
  'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'gmx.com', 'gmx.de', 'gmx.net', 'web.de', 'yandex.com', 'yandex.ru', 'mail.ru', 'qq.com', '163.com']);

const FORMAT = /^[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/;

// Returns {ok, status, note}. status: 'invalid' | 'disposable' | 'no_mail' | 'personal' | 'ok' | 'unknown'.
export async function checkEmail(value, {lookup = resolveMx, timeout = 4000} = {}) {
  const email = String(value || '').trim().toLowerCase();
  if (!FORMAT.test(email)) return {ok: false, status: 'invalid', note: 'This is not a valid email address.'};
  const domain = email.split('@')[1];
  const parts = domain.split('.');
  if (parts.some((_, i) => disposableDomains().has(parts.slice(i).join('.')))) return {ok: false, status: 'disposable', note: 'This is a throwaway email address.'};
  let records;
  try { records = await Promise.race([lookup(domain), new Promise((_, no) => setTimeout(() => no(Error('timeout')), timeout))]); }
  catch (e) {
    if (['ENOTFOUND', 'ENODATA', 'NXDOMAIN'].includes(e.code)) return {ok: false, status: 'no_mail', note: domain + ' does not receive email.'};
    return {ok: true, status: 'unknown', note: 'Could not check whether ' + domain + ' receives email.'};
  }
  if (!records?.length || records.every(r => !r.exchange || r.exchange === '.')) return {ok: false, status: 'no_mail', note: domain + ' does not receive email.'};
  if (PERSONAL.has(domain)) return {ok: true, status: 'personal', note: 'Personal mailbox, not a company address.'};
  return {ok: true, status: 'ok', note: ''};
}
