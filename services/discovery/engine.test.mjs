import test from 'node:test'
import assert from 'node:assert/strict'
import {collect,scan} from './engine.mjs'
const job={title:'Contract Brand Designer',absolute_url:'https://example.org/job',content:'privacy@example.org Team@example.org team@example.org'}
test('keeps source and unverified contacts for review',()=>{
  const [item]=collect('Example',[job,job])
  assert.deepEqual(item.publishedEmailsForReview,['team@example.org'])
  assert.equal(item.agencyFit,'unknown')
  assert.equal(item.priority,'Review first')
})
test('excludes unrelated roles, unsafe links and explicit exclusions',()=>{
  for (const change of [{title:'Engineer'},{absolute_url:'javascript:void(0)'},{content:'No agencies'}])
    assert.deepEqual(collect('Example',[{...job,...change}]),[])
})
test('one failed board does not lose results and repeated URLs collapse',async()=>{
  const result=await scan([['X','ashby','bad'],['A','greenhouse','a'],['a','greenhouse','a']],async url=>
    url.endsWith('bad')?{ok:false,status:404}:{ok:true,json:async()=>({jobs:[job]})})
  assert.equal(result.errors.length,1)
  assert.equal(result.companies.flat().length,1)
})
