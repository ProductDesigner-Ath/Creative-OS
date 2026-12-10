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

async function listings(provider,slug,get) {
  const base = {
    ashby:'https://api.ashbyhq.com/posting-api/job-board/',
    greenhouse:'https://boards-api.greenhouse.io/v1/boards/',
    lever:'https://api.lever.co/v0/postings/'
  }
  if (!Object.hasOwn(base,provider)) throw Error('Unknown provider')
  const jobs = []
  for (let page=0;page<20;page++) {
    const suffix = provider==='lever' ? '?mode=json&limit=100&skip='+(page*100) :
      provider==='greenhouse' ? '/jobs?content=true' : ''
    const response = await get(base[provider]+slug+suffix,{
      signal:AbortSignal.timeout(20000),redirect:'error',credentials:'omit'
    })
    if (!response.ok) throw Error('HTTP '+response.status)
    const data = await response.json()
    if (provider!=='lever') return data.jobs
    if (!Array.isArray(data)) throw Error('Invalid Lever response')
    for (const row of data) {
      const url = URL.parse(row.hostedUrl)
      if (url?.origin!=='https://jobs.lever.co' || !url.pathname.startsWith('/'+slug+'/')) continue
      jobs.push({id:row.id,title:row.text,jobUrl:url.href,
        descriptionPlain:row.descriptionPlain,employmentType:row.categories?.commitment})
    }
    if (data.length<100) return jobs
  }
  throw Error('Lever pagination limit')
}

export async function scan(boards, get=fetch) {
  const companies = new Map(), errors = []
  for (const [company,provider,slug] of boards) {
    try {
      if (!/^[a-z0-9_-]+$/i.test(slug)) throw Error('Invalid board')
      const jobs = await listings(provider,slug,get)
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
  const boards = [['Spotify','lever','spotify'],['Notion','ashby','notion'],['Linear','ashby','linear'],['Figma','greenhouse','figma'],['Stripe','greenhouse','stripe']]
  const report = await scan(boards)
  const dir = new URL('./runs/',import.meta.url)
  await mkdir(dir,{recursive:true,mode:0o700})
  const file = new URL(Date.now()+'.json',dir)
  await writeFile(new URL(file+'.tmp'),JSON.stringify(report,null,2),{mode:0o600})
  await rename(new URL(file+'.tmp'),file)
  console.log(file.pathname,report.errors,report.companies.map(g=>[g[0].company,g.length]))
  if (report.errors.length) process.exitCode=1
}
