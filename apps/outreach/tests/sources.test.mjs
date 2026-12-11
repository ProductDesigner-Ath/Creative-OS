import test from 'node:test';
import assert from 'node:assert/strict';
import {companyFromHeadline, parseNewsFeed, fundingScore, formDCandidates, parseFormD, formDScore, scanFunding} from '../lib/funding.mjs';
import {parseContractsFinder, parseTed, parseSam, scanTenders} from '../lib/public-tenders.mjs';
import {scanFreelancerThread} from '../lib/public-posts.mjs';

const now = Date.parse('2026-12-11T12:00:00Z');
const reply = (body, ok = true) => ({ok, json: async () => body, text: async () => body});

test('funding headlines give the company and drop place words', () => {
  assert.equal(companyFromHeadline('Lebanese-founded Burger Index raises $4 million in seed funding'), 'Burger Index');
  assert.equal(companyFromHeadline('Nimbus Labs secures €3M Series A to automate invoices'), 'Nimbus Labs');
  assert.equal(companyFromHeadline('Why founders should raise less'), '');
});

test('news feeds keep recent software rounds and score Seed to Series B highest', () => {
  const xml = `<rss><channel>
    <item><title>Nimbus Labs raises $6M seed round for its B2B SaaS platform</title><link>https://example.com/nimbus</link><pubDate>Tue, 09 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>The software startup will hire.</p>]]></description></item>
    <item><title>Old Co raises $2M</title><link>https://example.com/old</link><pubDate>Mon, 01 Sep 2026 10:00:00 GMT</pubDate><description>software</description></item>
    <item><title>Bad Link raises $1M</title><link>http://example.com/bad</link><pubDate>Tue, 09 Dec 2026 10:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const items = parseNewsFeed(xml, 'TechCrunch', 'USA', now);
  assert.equal(items.length, 1);
  assert.equal(items[0].company, 'Nimbus Labs');
  assert.equal(items[0].round, 'Seed');
  assert.equal(items[0].amount.amount, 6e6);
  assert(items[0].software);
  const early = fundingScore(items[0], now).score, late = fundingScore({...items[0], round: 'Series D'}, now).score;
  assert(early > late && early <= 85);
});

test('Form D keeps new tech issuers with named officers and skips funds and amendments', () => {
  const hits = {hits: {hits: [
    {_source: {form: 'D', items: ['06b'], ciks: ['0001234567'], adsh: '0001234567-26-000001', display_names: ['Nimbus Labs Inc (CIK 0001234567)'], file_date: '2026-12-10'}},
    {_source: {form: 'D', items: ['06b'], ciks: ['1'], adsh: 'x', display_names: ['Acme Growth Fund II LP']}},
    {_source: {form: 'D', items: ['06b', '3C.7'], ciks: ['2'], adsh: 'y', display_names: ['Pooled Co']}}
  ]}};
  const picked = formDCandidates(hits);
  assert.deepEqual(picked.map(p => [p.cik, p.name]), [['1234567', 'Nimbus Labs Inc']]);
  const doc = `<edgarSubmission><primaryIssuer><entityName>Nimbus Labs Inc</entityName><yearOfInc><value>2023</value></yearOfInc></primaryIssuer>
    <issuerAddress><city>Austin</city><stateOrCountryDescription>TEXAS</stateOrCountryDescription></issuerAddress>
    <relatedPersonInfo><relatedPersonName><firstName>Jo</firstName><lastName>Park</lastName></relatedPersonName><relatedPersonRelationshipList><relationship>Executive Officer</relationship><relationship>Director</relationship></relatedPersonRelationshipList></relatedPersonInfo>
    <relatedPersonInfo><relatedPersonName><firstName>Sam</firstName><lastName>Promoter</lastName></relatedPersonName><relatedPersonRelationshipList><relationship>Promoter</relationship></relatedPersonRelationshipList></relatedPersonInfo>
    <industryGroup><industryGroupType>Other Technology</industryGroupType></industryGroup>
    <offeringSalesAmounts><totalOfferingAmount>3000000</totalOfferingAmount><totalAmountSold>2500000</totalAmountSold></offeringSalesAmounts></edgarSubmission>`;
  const d = parseFormD(doc);
  assert.equal(d.company, 'Nimbus Labs Inc');
  assert.deepEqual(d.people, [{name: 'Jo Park', role: 'Executive Officer, Director'}]);
  assert.equal(formDScore(d, now).score, 80);
  assert.equal(parseFormD(doc.replace('Other Technology', 'Pooled Investment Fund')), null);
  assert.equal(parseFormD(doc.replace('<industryGroup>', '<isAmendment>true</isAmendment><industryGroup>')), null);
});

test('funding scan skips SEC until a contact address is set and sends it when it is', async () => {
  const calls = [];
  const get = async (url, opts) => { calls.push([url, opts.headers?.['User-Agent']]); return url.includes('efts') ? reply({hits: {hits: []}}) : reply('<rss></rss>'); };
  let out = await scanFunding(get, {}, now);
  assert(out.failed.includes('SEC Form D (set SEC_CONTACT_EMAIL)'));
  assert(!calls.some(([u]) => u.includes('sec.gov')));
  out = await scanFunding(get, {SEC_CONTACT_EMAIL: 'ops@example.com'}, now);
  assert.deepEqual(out.failed, []);
  assert.equal(calls.find(([u]) => u.includes('efts.sec.gov'))[1], 'Creative OS lead research ops@example.com');
});

test('government tenders keep design work with an open deadline and a source link', async () => {
  const cf = {releases: [
    {buyer: {name: 'Leeds City Council'}, tender: {title: 'Website redesign and hosting', classification: {id: '72000000'}, tenderPeriod: {endDate: '2026-12-28T12:00:00Z'},
      value: {amount: 40000, currency: 'GBP'}, documents: [{documentType: 'tenderNotice', url: 'https://www.contractsfinder.service.gov.uk/Notice/1'}]}},
    {buyer: {name: 'Road Co'}, tender: {title: 'Road resurfacing', classification: {id: '45233'}, tenderPeriod: {endDate: '2026-12-28'}, documents: [{documentType: 'tenderNotice', url: 'https://x.gov.uk/2'}]}}
  ]};
  const uk = parseContractsFinder(cf);
  assert.deepEqual(uk.map(t => [t.company, t.due, t.value]), [['Leeds City Council', '2026-12-28', 'GBP 40,000']]);
  const ted = parseTed({notices: [{'publication-number': '123-2026', 'notice-title': {fra: 'Identité visuelle'}, 'buyer-name': {fra: ['Ville de Lyon']}, 'buyer-country': ['FRA'],
    'deadline-receipt-tender-date-lot': ['2027-01-05+01:00'], links: {html: {ENG: 'https://ted.europa.eu/en/notice/-/detail/123-2026'}}}]});
  assert.deepEqual(ted.map(t => [t.company, t.due, t.region]), [['Ville de Lyon', '2027-01-05', 'EU · FRA']]);
  const sam = parseSam({opportunitiesData: [{title: 'Graphic design services', fullParentPathName: 'DEPT OF X.AGENCY Y', responseDeadLine: '2026-12-20T17:00:00-05:00', uiLink: 'https://sam.gov/opp/1/view'}]});
  assert.equal(sam[0].company, 'AGENCY Y');

  const get = async url => url.includes('contractsfinder') ? reply(cf) : reply({notices: []});
  const out = await scanTenders(get, {}, now);
  assert.equal(out.tenders.length, 1, 'the same notice from several keywords is kept once');
  assert.deepEqual(out.failed, ['SAM.gov (set SAM_API_KEY)']);
});

test('the HN freelancer thread yields only top-level Seeking freelancer posts with a design need', async () => {
  const get = async url => url.includes('author_whoishiring')
    ? reply({hits: [{objectID: '500', title: 'Ask HN: Freelancer? Seeking freelancer? (December 2026)', created_at: '2026-12-01T16:00:00Z'}]})
    : reply({hits: [
      {objectID: '501', parent_id: 500, author: 'cto', created_at: '2026-12-05T00:00:00Z', comment_text: 'SEEKING FREELANCER | Remote | Product designer for our SaaS onboarding redesign'},
      {objectID: '502', parent_id: 500, author: 'dev', created_at: '2026-12-05T00:00:00Z', comment_text: 'SEEKING WORK | designer for hire'},
      {objectID: '503', parent_id: 501, author: 'x', created_at: '2026-12-05T00:00:00Z', comment_text: 'SEEKING FREELANCER | reply with a logo design'},
      {objectID: '504', parent_id: 500, author: 'y', created_at: '2026-12-05T00:00:00Z', comment_text: 'SEEKING FREELANCER | Rust backend engineer'}]});
  const posts = await scanFreelancerThread(get, now);
  assert.deepEqual(posts.map(p => p.listing), ['https://news.ycombinator.com/item?id=501']);
  assert.equal(posts[0].channel, 'Freelance request');
  assert(posts[0].score >= 65);
});
