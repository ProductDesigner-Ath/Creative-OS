import {assess,postUrl} from './signals.mjs';
const plain=s=>String(s||'').slice(0,6000).replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#x27;/g,"'").replace(/\s+/g,' ').trim().slice(0,900);
export async function scanPosts(fetcher=fetch,now=Date.now()){
 const since=Math.floor((now-30*86400000)/1000);
 const feeds=[
  ...['webdesigner','graphicdesign','motiondesign','designhelp','designbrief','rfp','webdesign'].map(tag=>['Mastodon','https://mastodon.social/api/v1/timelines/tag/'+tag+'?limit=40']),
  ...['designer','landing page','animator','design partner','design agency','white label design','website redesign','motion designer','branding agency'].map(q=>['Hacker News','https://hn.algolia.com/api/v1/search_by_date?hitsPerPage=100&numericFilters=created_at_i%3E'+since+'&query='+encodeURIComponent(q)])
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
 return {posts:[...found.values()].sort((a,b)=>b.score-a.score||Date.parse(b.date)-Date.parse(a.date)).slice(0,40),failed:[...new Set(failed)],available:feeds.length-failed.length};
}

export async function publicFeed(db,force=false){
 const table=db.from('creative_os_public_requests');
 const {data,error}=await table.select('scanned_at,feed').eq('id',true).maybeSingle();
 if(error)throw Error('discovery_storage');
 if(data && Date.now()-Date.parse(data.scanned_at)<(force?900000:86400000))return {...data.feed,scanned:data.scanned_at};
 const feed=await scanPosts();
 if(!feed.available)return {...feed,posts:data?.feed.posts||[],scanned:data?.scanned_at};
 const scanned=new Date().toISOString();
 const saved=await table.upsert({id:true,feed,scanned_at:scanned});
 if(saved.error)throw Error('discovery_storage');
 return {...feed,scanned};
}
