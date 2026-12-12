import Timeline from './Timeline.jsx'
import {researchRecord} from '../lib/briefs.mjs'
import React,{useState} from 'react'
import {Card} from '@/components/ui/card'
import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {companyKey} from '../lib/pipeline.mjs'
import snapshot from './market.json'

export default function Market({feed,known,add,buyers}){
  const [query,setQuery]=useState('')
  const [limit,setLimit]=useState(6)
  const [pending,setPending]=useState(false)
  const [error,setError]=useState('')
  const rows=(feed?.history?.length?feed.jobs:snapshot.rows).filter(row=>[row.company,row.title,row.location,row.priority].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  async function save(row){
    setPending(true)
    setError('')
    try {
      await add(row.deadline?researchRecord(row):{company:row.company,people:[],listing:row.source,source:'Hiring board',opportunity:row.title,location:row.location,
        notes:[row.priority,'Agency eligibility unknown',snapshot.checkedAt,row.source].join(' · ')})
    } catch {setError('Could not save this company. Check Lead Desk before retrying.')}
    finally{setPending(false)}
  }

  return <Card className="panel">
    {buyers ? <Timeline known={known} pending={pending} save={save}/> : <>
    <h2>Design hiring signals</h2>
    <p>{feed?.history?.[0]?.boards??snapshot.boards} boards checked {new Date(feed?.history?.[0]?.at||snapshot.checkedAt).toLocaleString()} · {rows.length} matching listings. Confirm eligibility and agency interest before outreach.</p>
    <Input aria-label="Search hiring signals" placeholder="Company, role, location or restriction" value={query} onChange={e=>{setQuery(e.target.value);setLimit(6)}}/>

    {rows.slice(0,limit).map(row=>{
      const saved=known.has(companyKey(row))
      return <div key={row.source} className="pipe-controls">
        <strong>{row.company}</strong>
        <a href={row.source} target="_blank" rel="noopener noreferrer">{row.title} ↗</a>
        <span>{row.location || 'Location unknown'} · {row.priority} {row.lastSeen && '· Seen '+new Date(row.lastSeen).toLocaleDateString()}</span>
        <Button variant="outline" disabled={pending||saved} onClick={()=>save(row)}>{saved?'In Lead Desk':'Add for research'}</Button>
      </div>
    })}
    {rows.length>limit && <Button variant="outline" onClick={()=>setLimit(limit+10)}>Show more</Button>}
    </>}
    {error && <p role="alert">{error}</p>}
  </Card>
}
