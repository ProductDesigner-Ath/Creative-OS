import React,{useEffect,useState} from 'react';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {assess,postUrl} from '../lib/signals.mjs';
import {normalizeLead,mergeLeads} from '../model.mjs';
import {queueRequest} from './queue-request.mjs';
import Feedback from './Feedback.jsx';

export default function PublicRequests({client,data,commit}){
 const [feed,setFeed]=useState(null),[term,setTerm]=useState('looking for a designer');
 const [draft,setDraft]=useState(null),[limit,setLimit]=useState(3),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  let live=true;
  if(client)queueRequest(client,'signals',{}).then(r=>{if(live)setFeed(r);}).catch(()=>{if(live)setError('Could not load public posts. You can still add a link.');});
  return ()=>{live=false;};
 },[client]);
 async function refresh(){
  setBusy(true);setError('');
  try{setFeed(await queueRequest(client,'signals',{refresh:true}));}
  catch{setError('Search unavailable. Try again later.');}finally{setBusy(false);}
 }
 const saved=data.socialSearches||[];
 const q=encodeURIComponent(term.trim());
 const saveSearch=()=>commit({...data,socialSearches:[term.trim(),...saved].slice(0,20)},'Saved social search');
 const links={LinkedIn:'https://www.linkedin.com/search/results/content/?sortBy=%22date_posted%22&keywords='+q,
  X:'https://x.com/search?f=live&q='+q,Reddit:'https://www.reddit.com/search/?sort=new&q='+q,
  Bluesky:'https://bsky.app/search?q='+q};
 const seen=new Set(data.leads.map(l=>postUrl(l.listing)));
 const posts=(feed?.posts||[]).filter(p=>postUrl(p.listing)&&!seen.has(postUrl(p.listing)));
 const match=assess(draft?.text||'',draft?.date);
 async function save(e){
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.currentTarget));
  const listing=postUrl(values.listing);
  if(!listing||!values.company.trim()||!draft.text.trim())return setError('Enter a company or person, an HTTPS post link and the request.');
  if(seen.has(listing))return setError('This post is already in Lead desk.');
  const lead=normalizeLead({company:values.company,location:values.location,contact:values.contact,listing,source:new URL(listing).hostname,
   whatTheyWant:draft.text,whatWeOffer:match.service||'',score:match.score,verification:'Unverified',
   notes:[draft.channel,draft.author,draft.date,match.why,listing].filter(Boolean).join(' · '),nextAction:'Confirm the request is open and check preferred contact method'},crypto.randomUUID());
  const merged=mergeLeads(data.leads,[lead]);
  if(!merged.added)return setError('This contact already exists. Review the existing record.');
  setBusy(true);
  try{if(await commit({...data,leads:merged.leads},'Saved public request for review')){setDraft(null);setError('');}}
  finally{setBusy(false);}
 }
 return <Card className="panel">
  <div className="section-head"><h2>Public requests</h2>
   {client&&<Button disabled={busy||!!draft} variant="outline" onClick={refresh}>Refresh posts</Button>}
  </div>
  <div className="pipe-form">
   <small>{client?'Mastodon and Hacker News · Global · Last 30 days · Refreshes daily, cached for 15 minutes':'Sign in for the daily public feed. Search and save links here.'}</small>
   {feed?.scanned&&<small>Last checked {new Date(feed.scanned).toLocaleString()}</small>}
   {!!feed?.failed.length&&<Feedback tone="warning">Some searches failed on {feed.failed.join(', ')}. Results may be incomplete.</Feedback>}
   {feed&&!posts.length&&<small>No new matching requests. Try a direct platform search below.</small>}
   {!draft&&posts.slice(0,limit).map(p=><div className="pipe-form" key={p.listing}>
    <strong>{p.channel || 'Public request'} · {p.service} · {p.score}/100</strong><small>{p.why}</small>
    <small>{p.author && 'Posted by '+p.author+' · '}Verify buyer role on the original post</small><p>{p.text.slice(0,240)}</p><div className="pipe-controls"><a href={p.listing} target="_blank" rel="noreferrer">{p.source} · {new Date(p.date).toLocaleDateString()} ↗</a>
    <Button variant="outline" onClick={()=>setDraft(p)}>Review</Button></div>
   </div>)}
   {!draft&&posts.length>limit&&<Button variant="ghost" onClick={()=>setLimit(limit+5)}>Show more</Button>}
   {!draft&&<><div className="pipe-controls">
   <Input aria-label="Search social posts" maxLength={150} value={term} onChange={e=>setTerm(e.target.value)}/>
   <Button variant="outline" disabled={!term.trim()||saved.includes(term.trim())||saved.length>=20} onClick={saveSearch}>Save search</Button></div>
   <small>Open a platform to search its posts, then paste the link and excerpt here. Saved searches are shortcuts.</small>
   {!!saved.length&&<details><summary>Saved searches · {saved.length}</summary>{saved.map(t=><div key={t} className="pipe-controls"><Button variant="outline" onClick={()=>setTerm(t)}>{t}</Button><Button variant="ghost" onClick={()=>commit({...data,socialSearches:saved.filter(v=>v!==t)},'Removed saved search')}>Remove</Button></div>)}</details>}
   <div className="pipe-controls">{Object.entries(links).map(([label,url])=><a key={label} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}
   <Button onClick={()=>setDraft({text:'',listing:''})}>Add post link</Button></div></>}
   {draft&&<form className="pipe-form" onSubmit={save}>
    <label>Public post URL<Input type="url" name="listing" required defaultValue={draft.listing} readOnly={!!draft.listing}/></label>
    <label>Company or public name<Input name="company" maxLength={150} required/></label>
    <label>Contact, if known<Input name="contact" maxLength={150}/></label>
    <label>City or region, if stated<Input name="location" maxLength={100}/></label>
    {!draft.listing&&<label>Post date, if known<Input type="date" max={new Date().toISOString().slice(0,10)} value={draft.date||''} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>}
    <label>Request excerpt<Textarea required rows={4} maxLength={1200} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})}/></label>
    <small>Fit {match.score}/100 · {match.why||'No clear service match'} · Verify before contacting</small>
    <div className="pipe-controls"><Button disabled={busy}>Save for research</Button><Button type="button" variant="ghost" onClick={()=>{setDraft(null);setError('');}}>Cancel</Button></div>
   </form>}
   {error&&<Feedback tone="error">{error}</Feedback>}
  </div>
 </Card>;
}
