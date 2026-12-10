import {writeFile,rename} from 'node:fs/promises'
const source='https://criticalwp.com/rfp/'
export function parse(html){
  const seen=new Map()
  for(const [block,due] of html.matchAll(/<article [^>]*data-deadline="(\d{4}-\d\d-\d\d)"[^>]*>[\s\S]*?<\/article>/g)){
    const field=name=>block.split('class="'+name+'">')[1]?.split('<')[0].replaceAll('&amp;','&').trim()
    const company=field('rfp-card-org'),title=field('blog-card-title')
    const link=URL.parse(block.match(/href="([^"]+)" class="rfp-view-btn"/)?.[1])
    if(!company||!title||!link||!['http:','https:'].includes(link.protocol)||link.username||link.password||!Number.isFinite(Date.parse(due)))continue
    link.protocol='https:'
    seen.set(link.href,{company,title,due,url:link.href})
  }
  if(!seen.size)throw Error('No usable tenders. Previous snapshot retained.')
  return [...seen.values()].sort((a,b)=>a.due.localeCompare(b.due))
}
if(import.meta.main){
  const r=await fetch(source,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Directory HTTP '+r.status)
  const rows=parse(await r.text())
  const file=new URL('../../apps/outreach/src/tenders.json',import.meta.url)
  await writeFile(new URL(file+'.tmp'),JSON.stringify({source,checkedAt:new Date().toISOString(),rows},null,2)+'\n')
  await rename(new URL(file+'.tmp'),file)
  console.log(rows.length,'directory records')
}
