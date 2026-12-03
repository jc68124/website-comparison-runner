import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildReport} from '../src/report'
test('escapes untrusted website content',()=>{const report=buildReport({id:'run',status:'completed',total:1,completed:1,results:[{label:'<script>alert(1)</script>',target:'https://example.com',error:'<img src=x onerror=alert(1)>'}]});assert.ok(!report.includes('<script>'));assert.ok(report.includes('&lt;script&gt;'));assert.ok(!report.includes('<img src=x'))})
