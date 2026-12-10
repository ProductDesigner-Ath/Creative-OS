import {writeFile,rename} from 'node:fs/promises'
import {source,parse} from '../../apps/outreach/lib/tender-source.mjs'
export {parse}
if(import.meta.main){
  const r=await fetch(source,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Directory HTTP '+r.status)
  const rows=parse(await r.text())
  const file=new URL('../../apps/outreach/src/tenders.json',import.meta.url)
  await writeFile(new URL(file+'.tmp'),JSON.stringify({source,checkedAt:new Date().toISOString(),rows},null,2)+'\n')
  await rename(new URL(file+'.tmp'),file)
  console.log(rows.length,'directory records')
}
