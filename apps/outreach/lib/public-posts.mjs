import {assess,postUrl} from './signals.mjs';
// Monthly Hacker News "Freelancer? Seeking freelancer?" thread: keep SEEKING FREELANCER posts that ask for design work.
export async function scanFreelancerThread(fetcher=fetch,now=Date.now()){
 const opts={redirect:'error',signal:AbortSignal.timeout(10000)};
 const r=await fetcher('https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=10&query='+encodeURIComponent('Freelancer? Seeking freelancer?'),opts);
 if(!r.ok)throw Error();
 const story=(await r.json()).hits?.find(h=>/freelancer\? seeking freelancer/i.test(h.title||'')&&now-Date.parse(h.created_at)<40*86400000);
 if(!story)return [];
 const c=await fetcher('https://hn.algolia.com/api/v1/search?tags=comment,story_'+encodeURIComponent(story.objectID)+'&hitsPerPage=500',opts);
 if(!c.ok)throw Error();
 const posts=[];
 for(const p of (await c.json()).hits||[]){
  const text=plain(p.comment_text);
  if(!/^seeking freelancer/i.test(text)||p.parent_id!=Number(story.objectID))continue;
  const match=assess('Looking for '+text.replace(/^seeking freelancer\W*/i,''),p.created_at,now);
  const listing=postUrl('https://news.ycombinator.com/item?id='+encodeURIComponent(p.objectID));
  if(!match.service||!listing)continue;
  posts.push({source:'Hacker News',listing,text,date:p.created_at,channel:'Freelance request',author:String(p.author||'').slice(0,100),...match,eligible:true,score:Math.max(match.score,65),why:'Seeking freelancer post · '+match.why});
 }
 return posts;
}
const plain=s=>String(s||'').slice(0,6000).replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#x27;/g,"'").replace(/\s+/g,' ').trim().slice(0,900);
export async function scanPosts(fetcher=fetch,now=Date.now()){
 const since=Math.floor((now-30*86400000)/1000);
 const feeds=[
  ...['webdesigner','graphicdesign','motiondesign','designhelp','designbrief','rfp','webdesign'].map(tag=>['Mastodon','https://mastodon.social/api/v1/timelines/tag/'+tag+'?limit=40']),
  ...['designer','landing page','animator','design partner','design agency','white label design','website redesign','motion designer','branding agency','pitch deck designer','rebrand','webflow','framer developer','ux audit','logo design','app redesign'].map(q=>['Hacker News','https://hn.algolia.com/api/v1/search_by_date?hitsPerPage=100&numericFilters=created_at_i%3E'+since+'&query='+encodeURIComponent(q)])
 ];
 const found=new Map(),failed=[];
 await Promise.all(feeds.map(async([source,url])=>{
  try{
   const r=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error();
   const data=await r.json();
   for(const p of data.hits||data){
    const hn=source==='Hacker News';
    if(!hn&&(p.visibility!=='public'||p.sensitive||p.reblog))continue;
    if(hn&&/who is hiring|who wants to be hired|freelancer\? seeking/i.test(p.story_title||p.title))continue;
    const listing=postUrl(hn?'https://news.ycombinator.com/item?id='+encodeURIComponent(p.objectID):p.url);
    const text=plain(hn?p.comment_text||[p.title,p.story_text].join(' '):p.content);
    const date=p.created_at,at=Date.parse(date);
    const match=assess(text,date,now);
    if(!listing||!match.eligible||!(at>=since*1000&&at<=now))continue;
    const channel=/white[- ]label|overflow|subcontract|production partner/i.test(text)?'Agency partnership':
      /request for proposals?|\brfp\b/i.test(text)?'Proposal request':'Public request';
    const author=String(hn?p.author||'':p.account?.acct||'').slice(0,100);
    found.set(listing,{source,listing,text,date,channel,author,...match});
   }
  }catch{failed.push(source);}
 }));
 try{for(const post of await scanFreelancerThread(fetcher,now))found.set(post.listing,post);}catch{failed.push('HN freelancer thread');}
 return {posts:[...found.values()].sort((a,b)=>b.score-a.score||Date.parse(b.date)-Date.parse(a.date)).slice(0,40),failed:[...new Set(failed)],available:feeds.length-failed.length};
}

import {scan,registry} from './boards.mjs'
import {parse,source} from './tender-source.mjs'
import {scanFunding} from './funding.mjs'
import {scanTenders} from './public-tenders.mjs'
import {scanLaunches} from './launches.mjs'

export function mergeScan(previous, fresh, key, at, limit=1000){
 const rows=new Map(previous.map(r=>[r[key],r]))
 for(const item of fresh){
   const id=item[key]
   rows.set(id,{...item,firstSeen:rows.get(id)?.firstSeen||at,lastSeen:at})
 }
 return [...rows.values()].sort((a,b)=>String(b.lastSeen).localeCompare(String(a.lastSeen))).slice(0,limit)
}

export async function cloudScan(previous={},get=fetch,env=process.env){
 const stop=AbortSignal.timeout(40000)
 const request=(url,opts)=>get(url,{...opts,signal:AbortSignal.any([stop,opts.signal])})
 const [social,boards,tenders,funding,government,launches]=await Promise.all([
   scanPosts(request),scan(registry(),request),
   request(source,{redirect:'error',signal:AbortSignal.timeout(12000)}).then(async r=>{
     if(!r.ok)throw Error('directory')
     return parse(await r.text())
   }).catch(()=>null),
   scanFunding(request,env).catch(()=>({funding:[],failed:['Funding sources']})),
   scanTenders(request,env).catch(()=>({tenders:[],failed:['Government tenders']})),
   scanLaunches(request)
 ])
 const at=new Date().toISOString()
 const jobs=boards.companies.flat().map(({publishedEmailsForReview,...row})=>row)
 const run={at,boards:boards.boards-boards.errors.length,errors:boards.errors,posts:social.posts.length,
   searches:social.available,failed:[...social.failed,...funding.failed,...government.failed,...launches.failed],jobs:jobs.length,tenders:tenders?.length??null,
   funding:funding.funding.length,governmentTenders:government.tenders.length,launches:launches.launches.length}
 const fresh={posts:social.posts,jobs,tenders:tenders||[],funding:funding.funding,governmentTenders:government.tenders,launches:launches.launches,history:[run]}
 return {fresh,...social,posts:mergeScan(previous.posts||[],social.posts,'listing',at,300),
   jobs:mergeScan(previous.jobs||[],jobs,'source',at),
   tenders:mergeScan(previous.tenders||[],tenders||[],'url',at),
   history:[run,...(previous.history||[])].slice(0,180)}
}

export async function publicFeed(db,force=false,scheduled=false){
 const table=db.from('creative_os_public_requests');
 const {data,error}=await table.select('scanned_at,feed').eq('id',true).maybeSingle();
 if(error)throw Error('discovery_storage');
 if(!scheduled && !force)return {...(data?.feed||{posts:[],failed:[]}),scanned:data?.scanned_at}
 if(data && Date.now()-Date.parse(data.scanned_at)<900000 && (!scheduled||data.feed.history?.length))return {...data.feed,scanned:data.scanned_at}
 const previous=data?.feed||{}
 const feed=scheduled?await cloudScan(previous):await scanPosts()
 if(!scheduled)return {...previous,...feed,posts:mergeScan(previous.posts||[],feed.posts,'listing',new Date().toISOString(),300),scanned:new Date().toISOString()}
 const scanned=new Date().toISOString();
 const {fresh,...stored}=feed;
 const saved=await table.upsert({id:true,feed:stored,scanned_at:scanned});
 if(saved.error)throw Error('discovery_storage');
 return {...stored,fresh,scanned};
}
