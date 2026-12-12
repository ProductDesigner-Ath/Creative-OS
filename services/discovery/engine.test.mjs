import test from 'node:test'
import assert from 'node:assert/strict'
import {collect,scan} from './engine.mjs'
const job={title:'Contract Brand Designer',absolute_url:'https://example.org/job',content:'privacy@example.org Team@example.org team@example.org'}
test('keeps source and unverified contacts for review',()=>{
  const [item]=collect('Example',[job,job])
  assert.deepEqual(item.publishedEmailsForReview,['team@example.org'])
  assert.equal(item.agencyFit,'unknown')
  assert.equal(item.priority,'Check restrictions')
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
test('Lever pagination disallows redirects, credentials and off-site links',async()=>{
  const row={text:'Product Designer',hostedUrl:'https://jobs.lever.co/test/abc',categories:{commitment:'Contract',location:'Global'}}
  let calls=0
  const r=await scan([['Test','lever','test']],async(url,opts)=>{
    assert.equal(opts.redirect,'error')
    assert.equal(opts.credentials,'omit')
    assert.equal(url,'https://api.lever.co/v0/postings/test?mode=json&limit=100&skip='+calls*100)
    return {ok:true,json:async()=>++calls===1?Array(100).fill(row):[{...row,hostedUrl:'https://example.org/test/a'}]}
  })
  assert.deepEqual(r.errors,[])
  assert.equal(calls,2)
  assert.equal(r.companies.flat().length,1)
  assert.equal(r.companies[0][0].priority,'Review first')
})
test('unknown providers and path traversal never make requests',async()=>{
  let requests=0
  const r=await scan([['X','other','test'],['Y','lever','../test']],()=>requests++)
  assert.equal(requests,0)
  assert.equal(r.errors.length,2)
})
test('hybrid contracts need a location check',()=>{
  assert.equal(collect('Example',[{...job,location:{name:'Los Angeles (Hybrid)'}}])[0].priority,'Check restrictions')
})
