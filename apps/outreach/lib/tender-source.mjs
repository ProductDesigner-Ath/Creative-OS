export const source='https://criticalwp.com/rfp/'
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
