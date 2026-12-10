import {readFile,writeFile} from 'node:fs/promises'
const {checkedAt,boards,errors,companies}=JSON.parse(await readFile(process.argv[2],'utf8'))
if(errors.length || !companies.length) throw Error('Refusing incomplete scan')
const rows=companies.flat().map(({company,title,source,location,priority})=>{
  const url=new URL(source)
  if(url.protocol!=='https:' || url.username || url.password || source.includes('@')) throw Error('Unsafe source')
  if(url.pathname==='/velir/jobs/5348990008') priority='Check US work authorization and Eastern time overlap'
  return {company,title,source,location,priority}
}).sort((a,b)=>Number(b.priority==='Review first')-Number(a.priority==='Review first') || a.company.localeCompare(b.company))
await writeFile(new URL('../../apps/outreach/src/market.json',import.meta.url),JSON.stringify({checkedAt,boards,rows},null,2)+'\n')
