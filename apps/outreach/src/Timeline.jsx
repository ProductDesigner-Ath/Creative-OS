import React,{useEffect,useState} from 'react'
import {Button} from '@/components/ui/button'
import {briefs,countdown} from '../lib/briefs.mjs'
import {companyKey} from '../lib/pipeline.mjs'
import './timeline.css'

export default function Timeline({known,pending,save}){
  const [now,setNow]=useState(Date.now)
  const [closed,setClosed]=useState(false)
  useEffect(()=>{
    const refresh=()=>setNow(Date.now())
    const id=setInterval(refresh,30000)
    window.addEventListener('focus',refresh)
    return ()=>{clearInterval(id);window.removeEventListener('focus',refresh)}
  },[])
  const all=briefs.slice().sort((a,b)=>Date.parse(a.expires)-Date.parse(b.expires))
  const rows=all.filter(b=>(Date.parse(b.expires)<=now)===closed)
  return <section className="proposal-track" aria-label="Proposal timeline">
    <div className="pipe-controls"><h2>Proposal timeline</h2>
      {[false,true].map(flag=><Button key={String(flag)} variant={closed===flag?'secondary':'ghost'} aria-pressed={closed===flag} onClick={()=>setClosed(flag)}>
        {flag?'Closed':'Open'} · {all.filter(b=>(Date.parse(b.expires)<=now)===flag).length}
      </Button>)}
    </div>
    <small>Calendar days in India · Reviewed 10 Dec 2026 · Confirm amendments and eligibility before bidding.</small>
    {!rows.length && <p>No {closed?'closed':'open'} proposals.</p>}
    {rows.map(b=>{
      const timer=countdown(b,now)
      const saved=known.has(companyKey(b))
      return <article key={b.listing} data-level={timer.level}>
        <div className="proposal-date"><time dateTime={b.due}>{b.deadline.split(' · ')[0]}</time>
          <strong>{timer.label}</strong>
          <small>{b.exact?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(Date.parse(b.expires))+' IST':'Time unspecified'}</small>
        </div>
        <div className="proposal-details">
          <h3>{b.company} · {b.opportunity}</h3>
          <small>RFP contact · {b.contact}</small>
          <details open={rows[0]===b}><summary>Submission details and next steps</summary><p>{b.notes}</p><small>Budget and agency eligibility require confirmation · {b.deadline}</small></details>
          <div className="pipe-controls">
            {!closed && <Button disabled={pending||saved} onClick={()=>save(b)}>{saved?'In Lead Desk':'Add to Lead Desk'}</Button>}
            <a href={b.listing} target="_blank" rel="noreferrer">Read original proposal request ↗</a>
          </div>
        </div>
      </article>
    })}
  </section>
}
