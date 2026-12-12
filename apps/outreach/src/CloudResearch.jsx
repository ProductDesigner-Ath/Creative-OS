import React,{useState,useEffect} from 'react'
import {queueRequest} from './queue-request.mjs'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {briefs} from '../lib/briefs.mjs'
export function useResearch(client){
 const [feed,set]=useState(null)
 useEffect(()=>{
   if(!client)return
   let active=true
   const read=()=>queueRequest(client,'signals',{}).then(r=>{if(active)set(r)}).catch(()=>{if(active)set({error:true})})
   read()
   const id=setInterval(read,300000)
   return ()=>{active=false;clearInterval(id)}
 },[client])
 return feed
}
export function ResearchSummary({client,open}){
 const feed=useResearch(client)
 if(!client)return null
 const run=feed?.history?.[0]
 return <Card className="panel"><div className="pipe-controls"><strong>Cloud discovery</strong>
 <span>{run?new Date(run.at).toLocaleString()+' · '+run.jobs+' hiring signals · '+(run.tenders??'Unavailable')+' directory notices · '+run.posts+' public requests':feed?.error?'Could not load run history':'Awaiting run data'}</span>
 <Button variant="outline" onClick={open}>Review discoveries</Button></div></Card>
}
export function CloudResearch({feed,add}){
 if(!feed)return null
 if(feed.error)return <p role="alert">Cloud discovery unavailable. Showing reviewed snapshots.</p>
 const run=feed.history?.[0]
 if(!run)return <p>Waiting for the first cloud scan.</p>
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
 const rows=feed.tenders.filter(r=>r.due>=today && !briefs.some(b=>b.listing===r.url||b.company===r.company||b.company==='CDCPDA'&&r.company.startsWith('Central District Community')) && r.company!=='City of Piedmont')
 return <Card className="panel research-log">
 <details><summary>Cloud history · {feed.history.length} runs · Latest {new Date(run.at).toLocaleString()}</summary>
 {feed.history.map(r=><p key={r.at}>{new Date(r.at).toLocaleString()} · {r.boards} boards · {r.jobs} roles · {r.searches} searches · {r.posts} requests · {r.tenders??'Unavailable'} notices {r.errors.map(e=>e.company+' '+e.error).join(', ')} {r.failed.join(', ')}</p>)}</details>
 <details open><summary>Unverified proposal notices · {rows.length}</summary>
 {rows.sort((a,b)=>a.due.localeCompare(b.due)).map(r=><article key={r.url}><time>{r.due}</time><div>
 <a href={r.url} target="_blank" rel="noreferrer">{r.company} · {r.title} ↗</a>
 <p>Last seen {new Date(r.lastSeen).toLocaleString()} · Check deadline and eligibility</p>
 {add && <Button variant="outline" onClick={()=>add(r)}>Add for research</Button>}</div></article>)}</details></Card>
}
