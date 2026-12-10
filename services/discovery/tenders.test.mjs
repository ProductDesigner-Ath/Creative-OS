import test from 'node:test'
import assert from 'node:assert/strict'
import {parse} from './tenders.mjs'
const card='<article class="rfp-card" data-deadline="2027-01-01"><p class="rfp-card-org">A</p><h2 class="blog-card-title">Design</h2><a href="https://example.org/request" class="rfp-view-btn">View</a></article>'
test('collapses duplicate directory links',()=>assert.equal(parse(card+card).length,1))
test('rejects empty and unsafe feed replacements',()=>{
 for(const input of ['',card.replace('https://example.org/request','javascript:alert(1)')])assert.throws(()=>parse(input))
})
