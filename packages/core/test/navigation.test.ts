import {test} from 'node:test'
import assert from 'node:assert/strict'
import {describeNavigation,captureNavigationIssues,hasNavigationWarnings,hasHttpFailure} from '../src/navigation'
import {buildReport} from '../src/report'
import type {CaptureResult,ComparisonResult} from '../src/index'
const requested='https://example.test/private',final='https://example.test/login'
test('followed redirects are flagged even when the final response is successful',()=>{
 const issues=describeNavigation(requested,final,[{url:requested,status:302,redirectTo:final},{url:final,status:200}])
 assert.equal(issues.length,1);assert.equal(issues[0].kind,'redirect');assert.ok(issues[0].message.includes(requested));assert.ok(issues[0].message.includes(final));assert.ok(issues[0].message.includes('302'))
})
test('non-2xx document responses and unexpected URL changes are flagged',()=>{
 assert.equal(describeNavigation(requested,requested,[{url:requested,status:404}])[0].kind,'http-status')
 assert.equal(describeNavigation(requested,requested,[{url:requested,status:503}])[0].kind,'http-status')
 assert.equal(describeNavigation(requested,requested,[{url:requested,status:300}])[0].kind,'http-status')
 assert.equal(describeNavigation(requested,final,[{url:final,status:200}])[0].kind,'url-changed')
 assert.deepEqual(describeNavigation(requested,final,[{url:final,status:200}],true),[])
 assert.deepEqual(describeNavigation(requested,requested+'#anchor',[{url:requested,status:200}]),[])
})
test('legacy snapshots can still flag a changed destination',()=>{
 const capture:Pick<CaptureResult,'manifest'|'status'>={manifest:{id:'a',requestedUrl:requested,finalUrl:final,capturedAt:'',browserVersion:'test',viewport:{width:320,height:240},fullPage:false},status:200}
 assert.equal(captureNavigationIssues(capture)[0].kind,'url-changed')
})
test('an identical or approved comparison still exposes navigation warnings in HTML',()=>{
 const result:ComparisonResult={referenceId:'a',targetId:'b',visual:{changedPixels:0,totalPixels:100,ratio:0,width:10,height:10,diff:'',dimensionsChanged:false},dom:[],warnings:[],navigationWarnings:{reference:[],target:describeNavigation(requested,final,[{url:requested,status:302,redirectTo:final},{url:final,status:404}])}}
 assert.ok(hasNavigationWarnings(result));assert.ok(hasHttpFailure(result))
 const html=buildReport({id:'test',status:'completed',total:1,completed:1,results:[{label:requested,target:requested,referenceId:'a',targetId:'b',comparison:result}]},new Set(['a:b']))
 assert.ok(html.includes('Expected change'));assert.ok(html.includes('Navigation warning'));assert.ok(html.includes('HTTP 404'));assert.ok(html.includes('<strong>Target:</strong>'));assert.ok(html.includes(final))
 assert.match(html,/<tr class="navigation-row"><td colspan="7">/)
})
