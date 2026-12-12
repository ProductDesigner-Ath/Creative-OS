import { mkdir, writeFile, rename } from 'node:fs/promises'
import {registry,scan} from '../../apps/outreach/lib/boards.mjs'
export {collect,scan} from '../../apps/outreach/lib/boards.mjs'
if (import.meta.main) {
  const boards=registry()
  const report = await scan(boards)
  const dir = new URL('./runs/',import.meta.url)
  await mkdir(dir,{recursive:true,mode:0o700})
  const file = new URL(Date.now()+'.json',dir)
  await writeFile(new URL(file+'.tmp'),JSON.stringify(report,null,2),{mode:0o600})
  await rename(new URL(file+'.tmp'),file)
  console.log(file.pathname,report.errors,report.companies.map(g=>[g[0].company,g.length]))
  if (report.errors.length) process.exitCode=1
}
