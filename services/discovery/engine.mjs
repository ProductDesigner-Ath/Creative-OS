import { mkdir, writeFile, rename } from 'node:fs/promises'
import { companyKey } from '../../apps/outreach/lib/pipeline.mjs'

export function collect(company, jobs) {
  const results = new Map()
  for (const job of jobs) {
    const title = job.title || ''
    if (!/\b(product|visual|brand|marketing|motion|web|graphic|growth|ux|ui|digital|communication|creative) (?:designers?|design)\b|\bvideo editor\b/i.test(title)) continue
    const url = URL.parse(job.jobUrl || job.absolute_url)
    if (!url || url.protocol !== 'https:' || url.username || url.password) continue
    const body = (job.descriptionPlain || job.content || '').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ')
    if (/no (?:recruitment )?agencies|do not accept agency|internship|\bintern\b/i.test(title+' '+body)) continue
    const emails = [...new Set(body.toLowerCase().match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/g)||[])]
      .filter(e=>!/^((no-?reply|privacy|accessibility|accommodations?|support|security|legal|dpo)@)/.test(e))
    const contract = /contract|freelance/i.test(title+' '+job.employmentType)
    results.set(String(job.id || url.href), {
      company, title, source:url.href, published:job.publishedAt || null,
      priority:contract?'Review first':'Hiring signal only',
      agencyFit:'unknown', publishedEmailsForReview:emails
    })
  }
  return [...results.values()]
}

export async function scan(boards, get=fetch) {
  const companies = new Map(), errors = []
  for (const [company,provider,slug] of boards) {
    try {
      if (!/^[a-z0-9_-]+$/i.test(slug)) throw Error('Invalid board')
      const endpoint = provider==='ashby' ? 'https://api.ashbyhq.com/posting-api/job-board/'+slug :
        'https://boards-api.greenhouse.io/v1/boards/'+slug+'/jobs?content=true'
      const response = await get(endpoint,{signal:AbortSignal.timeout(20000)})
      if (!response.ok) throw Error('HTTP '+response.status)
      const {jobs} = await response.json()
      if (!Array.isArray(jobs)) throw Error('Invalid jobs')
      for (const item of collect(company,jobs)) {
        const key = companyKey(item)
        if (!companies.has(key)) companies.set(key,new Map())
        companies.get(key).set(item.source,item)
      }
    } catch (e) { errors.push({company,error:e.message}) }
  }
  return {checkedAt:new Date().toISOString(),errors,companies:[...companies.values()].map(group=>[...group.values()])}
}

if (import.meta.main) {
  const boards = [['Notion','ashby','notion'],['Linear','ashby','linear'],['Figma','greenhouse','figma'],['Stripe','greenhouse','stripe']]
  const report = await scan(boards)
  const dir = new URL('./runs/',import.meta.url)
  await mkdir(dir,{recursive:true,mode:0o700})
  const file = new URL(Date.now()+'.json',dir)
  await writeFile(new URL(file+'.tmp'),JSON.stringify(report,null,2),{mode:0o600})
  await rename(new URL(file+'.tmp'),file)
  console.log(file.pathname,report.errors,report.companies.map(g=>[g[0].company,g.length]))
  if (report.errors.length) process.exitCode=1
}
