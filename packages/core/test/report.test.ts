import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildReport} from '../src/report'
test('escapes untrusted website content',()=>{const report=buildReport({id:'run',status:'completed',total:1,completed:1,results:[{label:'<script>alert(1)</script>',target:'https://example.com',error:'<img src=x onerror=alert(1)>'}]});assert.ok(!report.includes('<script>'));assert.ok(report.includes('&lt;script&gt;'));assert.ok(!report.includes('<img src=x'))})

test('report includes reference and target browser names',()=>{const report=buildReport({id:'run',status:'completed',total:1,completed:1,results:[{label:'Page',target:'https://example.com',referenceBrowser:'chrome',targetBrowser:'firefox',error:'Test error'}]});assert.ok(report.includes('Google Chrome → Firefox'))})

test('same-browser ordinary runs do not repeat browser names',()=>{const state={id:'run',status:'completed' as const,total:1,completed:1,results:[{label:'Page',target:'https://example.com',referenceBrowser:'chrome' as const,targetBrowser:'chrome' as const,error:'Test error'}]};assert.ok(!buildReport(state).includes('Google Chrome → Google Chrome'));assert.ok(buildReport({...state,browserMatrixEnabled:true}).includes('Google Chrome → Google Chrome'))})

import type {RunState} from '../src/profiles'
import type {ComparisonResult} from '../src/index'
const comparison:ComparisonResult={referenceId:'a',targetId:'b',visual:{changedPixels:1,totalPixels:100,ratio:.01,width:10,height:10,diff:'',dimensionsChanged:false},dom:[{kind:'changed',path:'main > div[data-test="long"]',field:'text',before:'<script>alert(1)</script>\nBefore',after:'After & more'}],warnings:['A warning']}
test('DOM changes expand into a separate row spanning every summary column',()=>{
  const state:RunState={id:'run',status:'completed',total:3,completed:3,results:[{label:'Page 1',target:'https://example.com',referenceId:'a',targetId:'b',comparison},{label:'Page 2',target:'https://example.org',comparison:{...comparison,dom:[]}},{label:'Page 3',target:'https://example.net',error:'Capture failed'}]}
  const report=buildReport(state,new Set(['a:b']))
  assert.equal((report.match(/<tbody class="comparison-group">/g)??[]).length,3)
  assert.equal((report.match(/<tr class="dom-detail-row">/g)??[]).length,1)
  assert.match(report,/<\/td><\/tr><tr class="dom-detail-row"><td colspan="7"><details class="dom-details">/)
  assert.match(report,/<table class="dom-table"[^>]*><colgroup><col class="dom-element"><col class="dom-value"><col class="dom-value">/)
  assert.ok(report.includes('DOM differences (1)'))
  assert.ok(report.includes('Expected change'))
  assert.ok(report.includes('A warning</td></tr>'))
  assert.ok(report.includes('&lt;script&gt;alert(1)&lt;/script&gt;\nBefore'))
  assert.ok(report.includes('After &amp; more'))
  assert.ok(!report.includes('<script>'))
  assert.match(report,/<\/details><\/td><\/tr><\/tbody><tbody class="comparison-group">/)
  assert.ok(report.includes('Capture failed'))
})
