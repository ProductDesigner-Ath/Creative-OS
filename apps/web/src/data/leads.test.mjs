import test from 'node:test'
import assert from 'node:assert/strict'
import {snapshot, key, legacyKey, previewCSV, demo, addLeads} from './leads.mjs'

test('workspace and demo use separate keys and sample-free snapshot projections',()=>{
 assert.notEqual(key,legacyKey)
 const raw=JSON.stringify({version:1,leads:[{id:'1',company:'Example',body:'Draft',meetingAt:'2026-12-10'}],systems:[],tags:[],events:[]})
 const view=snapshot(raw)
 assert.equal(view.leads.length,1)
 assert.equal(view.outreach[0].draft,'Draft')
 assert.equal(view.meetings.length,1)
 assert.equal(view.discover.length,0)
 assert.throws(()=>snapshot('{}'))
})
test('CSV preview keeps original fields and skips duplicates without editing existing leads',()=>{
 const data=demo()
 const before=structuredClone(data)
 const {added,skipped}=previewCSV('Company,Email,Notes\nExample,a@example.com,"one,two"\nExample,a@example.com,three',data.leads)
 assert.equal(skipped,1)
 assert.equal(added[0].original.Notes,'one,two')
 const next=addLeads(data,added)
 assert.equal(next.companies.length,before.companies.length+1)
 assert.deepEqual(data,before)
})
