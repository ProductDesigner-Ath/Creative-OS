import test from 'node:test';
import assert from 'node:assert/strict';
import {assess,postUrl,forecast,rankedNotes} from '../lib/signals.mjs';
import {scanPosts} from '../lib/public-posts.mjs';
import {classifyReply,domainHealth} from '../lib/intelligence.mjs';

test('score direct requests, filter solicitations and reject unsafe URLs',()=>{
 const date=new Date().toISOString();
 assert.equal(assess('Looking for a freelance web designer',date).score,100);
 for(const text of ['For hire, looking for a logo designer','Motion design jobs hiring now','Looking for ways to create a landing page','I need time. A product designer spoke.'])assert.equal(assess(text,date).eligible,false);
 assert.equal(postUrl('javascript:alert(1)'),'');
 assert.equal(postUrl('https://example.org/post?utm_source=ad&id=1'),'https://example.org/post?id=1');
});
test('partial source outage deduplicates posts and excludes private material',async()=>{
 const p={visibility:'public',created_at:new Date().toISOString(),content:'Looking for a brand designer',url:'https://example.org/status/1'};
 const r=await scanPosts(async u=>({ok:u.includes('mastodon'),json:async()=>[p,{...p,visibility:'private',url:p.url+'2'}]}));
 assert.equal(r.posts.length,1);
 assert.deepEqual(r.failed,['Hacker News','HN freelancer thread']);
});
test('negative and automatic replies take precedence',()=>{
 assert.equal(classifyReply('Not interested'),'Declined');
 assert.equal(classifyReply('Out of office, interested'),'Out of office');
 assert.match(classifyReply('Please unsubscribe me'),/Opt-out/);
 assert.equal(classifyReply('Send me your portfolio'),'Interested');
});
test('DNS reports absence separately from resolver failures',async()=>{
 const result=await domainHealth('example.org',async n=>{if(n.startsWith('_'))throw Error();return [['v=spf1 ','-all']];});
 assert.equal(result.spf,'Present');assert.equal(result.dmarc,'Check unavailable');
});
test('forecast counts one deal per company and portfolio matching ignores archives',()=>{
 const lead={company:'Acme',status:'Proposal',valueUsd:'1000',industry:'Fintech'};
 assert.equal(forecast([lead,lead]).weighted,600);
 assert.equal(rankedNotes([{active:true,text:'Fintech onboarding'},{active:false,text:'Fintech'}],lead).length,1);
});

import {currentBriefs,researchRecord} from '../lib/briefs.mjs'
test('proposal deadlines expire and recipients stay outside campaign fields',()=>{
 const active=currentBriefs(Date.parse('2026-12-10'))
 assert.equal(active.length,5)
 assert.equal(currentBriefs(Date.parse('2027-01-04T15:00Z')).length,1)
 assert.equal(currentBriefs(Date.parse('2026-12-20')).length,3)
 for(const b of active) assert.equal(researchRecord(b).email,undefined)
})
test('distinguishes partnership requests from launches and DIY',()=>{
 const date=new Date().toISOString()
 assert.equal(assess('We are seeking a white-label design partner for overflow',date).eligible,true)
 for(const s of ['Show HN: Demo tool. We need a motion designer','I need to build a website from scratch'])assert.equal(assess(s,date).eligible,false)
})
import {briefs,countdown} from '../lib/briefs.mjs'
test('proposal timeline uses IST dates and exact cutoff when known',()=>{
 const now=Date.parse('2026-12-10T10:00:00+05:30')
 assert.deepEqual(briefs.slice(0,2).map(b=>countdown(b,now).label),['8 days left','25 days left'])
 assert.equal(countdown(briefs[0],Date.parse('2026-12-17T18:30Z')).label,'Due today')
 assert.equal(countdown(briefs[1],Date.parse('2027-01-04T14:59Z')).label,'1 min left')
 assert.equal(countdown(briefs[1],Date.parse('2027-01-04T15:00Z')).label,'Closed')
 assert.equal(researchRecord(briefs[0]).due,'2026-12-18')
})
