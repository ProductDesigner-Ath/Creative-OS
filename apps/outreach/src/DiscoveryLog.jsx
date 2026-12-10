import React from 'react'
import {Card} from '@/components/ui/card'
import tenders from './tenders.json'
import market from './market.json'
import {briefs} from '../lib/briefs.mjs'
const grouped=Map.groupBy(market.rows,r=>r.company)
function outcome(row){
  if(row.company==='City of Piedmont')return 'Excluded · US or Canadian headquarters required'
  if(row.due<new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'}))return 'Past listed deadline'
  if(briefs.some(b=>b.company===row.company || (b.company==='CDCPDA' && row.company.startsWith('Central District Community'))))return 'Reviewed · see Buyers for requirements and contacts'
  return 'Needs review · confirm the original deadline, contact and vendor eligibility'
}
export default function Research(){
  return <Card className="panel research-log">
    <h2>Research log</h2>
    <p>10 Dec 2026 · Source checks, results and outstanding questions</p>
    <details open><summary>Procurement directory · {tenders.rows.length} notices</summary>
      <p><a href={tenders.source} target="_blank" rel="noreferrer">CriticalWP ↗</a> · Checked {new Date(tenders.checkedAt).toLocaleString()} · Directory dates need source confirmation.</p>
      {tenders.rows.map(r=><article key={r.url}><time>{r.due}</time><div><a href={r.url} target="_blank" rel="noreferrer">{r.company} ↗</a><p>{r.title}</p><small>{outcome(r)}</small></div></article>)}
    </details>
    <details><summary>Direct buyer research · Other sources</summary>
      <p>Lund · Reviewed separately. See Buyers for its two submission contacts.</p>
      <p><a href="https://www.hillsdalefarmersmarket.com/open-positions">Hillsdale Farmers’ Market ↗</a> · Excluded. US only, no generative AI in proposals or designs.</p>
      <p>Nevada Health Centers · Closed 30 Nov. Montgomery County · Closed 17 Sep.</p>
    </details>
    <details><summary>Hiring boards · {market.boards} checked · {grouped.size} companies with matches</summary>
      <p>Ashby, Greenhouse and Lever · {market.rows.length} listings. Verify agency interest and identify the hiring owner before outreach.</p>
      {[...grouped].map(([company,rows])=><details key={company}><summary>{company} · {rows.length}</summary>{rows.map(r=><p key={r.source}><a href={r.source} target="_blank" rel="noreferrer">{r.title} ↗</a> · {r.location} · {r.priority}</p>)}</details>)}
    </details>
    <details><summary>Public requests · 16 searches · 0 qualified</summary>
      <p>Hacker News and Mastodon · 30-day window. Two product launches and one DIY website post were rejected. No confirmed external design request remained after retesting.</p>
      <p>Still needed · an explicit brief, a buyer identity and a permitted contact route.</p>
    </details>
  </Card>
}
