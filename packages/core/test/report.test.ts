import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildReport} from '../src/report'
test('escapes untrusted website content',()=>{const report=buildReport({id:'run',status:'completed',total:1,completed:1,results:[{label:'<script>alert(1)</script>',target:'https://example.com',error:'<img src=x onerror=alert(1)>'}]});assert.ok(!report.includes('<script>'));assert.ok(report.includes('&lt;script&gt;'));assert.ok(!report.includes('<img src=x'))})

test('report includes reference and target browser names',()=>{const report=buildReport({id:'run',status:'completed',total:1,completed:1,results:[{label:'Page',target:'https://example.com',referenceBrowser:'chrome',targetBrowser:'firefox',error:'Test error'}]});assert.ok(report.includes('Google Chrome → Firefox'))})
