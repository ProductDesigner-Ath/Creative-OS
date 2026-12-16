import test from 'node:test';
import assert from 'node:assert/strict';
import {peopleFrom, emailsFrom, learnPattern, siteContacts, findOnSite, peoplePages} from '../lib/site-people.mjs';
import {siteSignals, agencyCredit} from '../lib/site-signals.mjs';
import {sendGate, allowList} from '../lib/send-gate.mjs';
import {classifyReply} from '../lib/intelligence.mjs';
import {matchesFilter, parseFilter} from '../lib/prospects.mjs';
import {bestContact} from '../lib/prepare.mjs';

const cf = (email, key = 0x42) => key.toString(16) + [...email].map(c => (c.charCodeAt(0) ^ key).toString(16).padStart(2, '0')).join('');
const team = `<h1>Meet the team</h1><div><h3>Nora Vale</h3><p>Co-founder &amp; CEO</p></div><div><h3>Sam Ortiz</h3><span>Head of Product</span></div>
<blockquote>“Great work” <p>Jane Roe</p><p>Founder at Quillnest</p></blockquote><p>Harold Smith</p><p>Former President</p>
<a href="mailto:nvale@acme.io">Email Nora</a> <a data-cfemail="${cf('hello@acme.io')}">[email]</a>`;

test('people on the company site: cards, sentences and schema, never testimonials or former owners', () => {
  assert.deepEqual(peopleFrom(team).map(p => p.name), ['Nora Vale', 'Sam Ortiz']);
  assert.deepEqual(peopleFrom('<p>Countwise was founded by Ines Varga in 2019.</p>'), [{name: 'Ines Varga', role: 'Founder'}]);
  const schema = '<script type="application/ld+json">{"@type":"Organization","founder":{"@type":"Person","name":"Ilan Brooks","jobTitle":"CEO"}}</script>';
  assert.deepEqual(peopleFrom(schema), [{name: 'Ilan Brooks', role: 'CEO'}]);
  assert.deepEqual(peopleFrom('<script type="application/ld+json">{"@type":"BlogPosting","author":{"@type":"Person","name":"Pat Lee"}}</script>'), []);
  assert.deepEqual(peopleFrom('<h2>Team of Experts</h2><p>Founder led</p>'), []);
});

test('published addresses are decoded and teach the pattern; guesses are marked', () => {
  assert.deepEqual(emailsFrom(team).sort(), ['hello@acme.io', 'nvale@acme.io']);
  assert.deepEqual(emailsFrom('write to jo [at] acme [dot] io'), ['jo@acme.io']);
  const people = peopleFrom(team);
  assert.equal(learnPattern(['nvale@acme.io'], people, 'acme.io'), 'flast');
  assert.equal(learnPattern(['jsmith@acme.io'], [{name: 'John Smith', role: ''}, {name: 'Jane Smith', role: ''}], 'acme.io'), '', 'an address two people could own teaches nothing');
  const [nora, sam] = siteContacts({people, emails: emailsFrom(team), domain: 'acme.io'});
  assert.equal(nora.email, 'nvale@acme.io'); assert.equal(nora.source, 'Company website');
  assert.equal(sam.email, 'sortiz@acme.io'); assert.match(sam.source, /guessed flast \(learned\)/);
  const twins = siteContacts({people: [{name: 'John Smith', role: 'CEO'}, {name: 'Jane Smith', role: 'CTO'}], emails: [], domain: 'acme.io', pages: {}});
  assert.deepEqual(twins.map(c => c.email), ['john.smith@acme.io', 'jane.smith@acme.io']);
  const clash = siteContacts({people: [{name: 'John Smith', role: 'CEO'}, {name: 'Jane Smith', role: 'CTO'}], emails: ['bob@acme.io', 'jsmith@acme.io'], domain: 'acme.io'});
  assert.equal(clash.every(c => c.email === null || !c.email.startsWith('jsmith')), true);
  assert.deepEqual(siteContacts({people: [], emails: ['info@acme.io'], domain: 'acme.io'}).map(c => [c.role, c.email]), [['General inbox', 'info@acme.io']]);
  assert.equal(bestContact([{...sam, role: 'CEO'}, {...nora, role: 'Designer'}]).email, 'nvale@acme.io', 'a published address beats a guess');
});

test('the site reader follows only same-site people pages', async () => {
  assert.deepEqual(peoplePages('<a href="/about-us">About</a><a href="https://other.com/team">t</a><a href="/pricing">Pricing</a><a href="/x">Our team</a>', 'https://acme.io/'), ['https://acme.io/about-us', 'https://acme.io/x']);
  const pages = {'https://acme.io/': '<a href="/team">Team</a>', 'https://acme.io/team': team};
  const seen = [];
  const get = async url => { seen.push(url); return {ok: true, status: 200, headers: {get: () => 'text/html'}, text: async () => pages[url] || ''}; };
  const contacts = await findOnSite('https://www.acme.io/path', get);
  assert.deepEqual(seen, ['https://acme.io/', 'https://acme.io/team']);
  assert.equal(contacts[0].source_url, 'https://acme.io/team');
  assert.deepEqual(await findOnSite('', get), []);
});

test('site signals: current agency, self-declared backing and raise, hosted careers board', () => {
  assert.deepEqual(agencyCredit('<body>' + 'x'.repeat(100) + '<footer>Website by <a href="#">Pixel Barn</a></footer>'), {name: 'Pixel Barn', confidence: 0.9});
  assert.equal(agencyCredit('<footer>' + 'x'.repeat(50) + 'Powered by Webflow</footer>'), null);
  assert.equal(agencyCredit('<footer>' + 'x'.repeat(50) + 'Made with love by <a>Webflow</a></footer>'), null);
  const {notes} = siteSignals('<meta name="viewport"><p>We are backed by Y Combinator. We just raised a $4M seed round.</p><a href="https://jobs.ashbyhq.com/acme">Jobs</a>', Date.parse('2026-12-01'));
  assert.deepEqual(notes, ['Says it is backed by Y Combinator', 'Announces a raise: "We just raised a $4M seed round"', 'Careers board on Ashby']);
  assert.deepEqual(siteSignals('<meta name="viewport"><p>Trusted by YC-backed startups. We help founders raise their seed round.</p>').notes, []);
});

test('the send gate blocks placeholders, spam, foreign links, phones, payment asks and guessed addresses', () => {
  const allow = allowList({links: {portfolio: 'https://satavue.com/', booking: 'https://cal.com/sataview/15min'}, domains: ['satavue.com'], recipient: 'nora@acme.io', phones: '+1 555 010 2000'});
  const clean = 'Hi Nora, saw the launch on acme.io. See https://satavue.com/ or book https://cal.com/sataview/15min. Call +1 555 010 2000.';
  assert.deepEqual(sendGate({subject: 'Your launch', body: clean}, allow), []);
  const bad = sendGate({subject: 'Re: hi', body: 'Hi {{first_name}}, we guarantee savings. Visit evil.com or https://cal.com/someoneelse. Call 415 555 0199. Pay by wire transfer.', verification: 'Guess'}, allow);
  assert.equal(bad.length, 7);
  assert.match(bad.join(' '), /evil\.com/); assert.match(bad.join(' '), /cal\.com/);
  assert.deepEqual(sendGate({subject: 'Re: hi', body: 'Following up.', followUp: true}, allow), []);
  assert.match(sendGate({body: 'word '.repeat(201)}, allow)[0], /Shorten/);
});

test('reply sorting ignores quoted text, keeps opt-outs and flags complaints', () => {
  assert.equal(classifyReply('Sounds interesting, send your portfolio\n> Stop outreach emails: https://x'), 'Interested');
  assert.equal(classifyReply('STOP'), 'Opt-out · suppress contact');
  assert.equal(classifyReply('Stop spamming me or my lawyer will be in touch'), 'Opt-out + complaint · suppress contact, handle yourself');
  assert.equal(classifyReply('Reporting this to the FTC.'), 'Complaint · handle yourself, no draft');
  assert.equal(classifyReply('Thanks!\nOn Mon, Dec 14, Satavue wrote:\n> please unsubscribe here'), 'Needs review');
});

test('prospect filters: must have, must not have and a minimum score', () => {
  const item = {score: 72, offer: 'subscription', kind: 'funding', signals: [{kind: 'funding', platform: 'SEC Form D'}, {kind: 'hiring', platform: 'Greenhouse', service: 'Brand identity'}], screen: {verdict: 'pick'}};
  assert.equal(matchesFilter(item, parseFilter({must: 'funding,verdict:pick', min: '70'})), true);
  assert.equal(matchesFilter(item, parseFilter({must: 'kind:funding', not: 'brand identity'})), false);
  assert.equal(matchesFilter(item, parseFilter({min: '80'})), false);
  assert.equal(matchesFilter(item, parseFilter({not: 'offer:project'})), true);
});
