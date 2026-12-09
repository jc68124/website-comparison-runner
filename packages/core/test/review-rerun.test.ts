import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewItems,filterReview,nextUnreviewed,applyReviewDecision,resultStatus,initialComparisonView} from '../src/review'
import {planRerun,verifyReference} from '../src/rerun'
import {defaultProfile,planProfile,type CaseResult,type Profile} from '../src/profiles'
import type {HistoryRecord} from '../src/history'
import type {ComparisonResult,CaptureManifest} from '../src/index'
import {buildReport} from '../src/report'
const profile:Profile={...defaultProfile,name:'Matrix',mode:'urls',groups:[{reference:'https://a.test/',targets:['https://b.test/','https://c.test/']}],browserMatrixEnabled:true,browserPairs:[{reference:'chromium',target:'firefox'},{reference:'firefox',target:'chromium'}]}
function comparison(id:string,ratio=0,warning=false):ComparisonResult{return {referenceId:'ref-'+id,targetId:'target-'+id,visual:{width:10,height:10,totalPixels:100,changedPixels:ratio*100,ratio,diff:'',dimensionsChanged:false},dom:[],warnings:[],navigationWarnings:{reference:[],target:warning?[{kind:'http-status',message:'HTTP 503'}]:[]}}}
function fixture():HistoryRecord{
 const rows:CaseResult[]=planProfile(profile).flatMap(c=>c.targets.map((target,index)=>{const id=(c.reference.browser??'chromium')+index;const result=comparison(id,index===0?.1:0,index===1);return {label:c.label,target:target.url,referenceBrowser:c.reference.browser,targetBrowser:target.browser,referenceId:result.referenceId,targetId:result.targetId,comparison:result}}))
 return {schema:1,kind:'collection',name:profile.name,createdAt:100,applicationVersion:'test',profile:structuredClone(profile),parallelPages:4,approved:[],state:{id:'original',status:'completed',total:rows.length,completed:rows.length,tolerance:0,browserMatrixEnabled:true,results:rows}}
}
test('review filters separate warnings, changes, errors and acknowledged results',()=>{
 const r=fixture(),rows=r.state.results
 rows.push({label:'https://a.test/failed',target:'https://b.test/failed',error:'timeout'})
 const key=rows[0].referenceId+':'+rows[0].targetId,warningKey=rows[1].referenceId+':'+rows[1].targetId
 let items=reviewItems(rows,[key,warningKey],[])
 assert.deepEqual(filterReview(items,'warnings','original','','all').map(i=>i.index),[1,3])
 assert.deepEqual(filterReview(items,'http','original','','all').map(i=>i.index),[1,3])
 assert.equal(filterReview(items,'errors','original','','all').length,1)
 assert.equal(filterReview(items,'expected','original','','all').length,2)
 assert.equal(filterReview(items,'unchanged','original','','all').length,0)
 assert.equal(nextUnreviewed(items)?.index,1)
 items=reviewItems(rows,[key,warningKey],[warningKey])
 assert.equal(nextUnreviewed(items)?.index,2)
 assert.equal(filterReview(items,'reviewed','original','','all').length,1)
 assert.deepEqual(filterReview(items,'all','visual','','all').map(i=>i.index),[0,2,1,3,4])
 assert.deepEqual(filterReview(items,'all','original','c.test','Chromium → Firefox').map(i=>i.index),[1])
})
test('selective reruns retain exact matrix pairs without expanding to other combinations',()=>{
 const r=fixture(),before=structuredClone(r)
 const fresh=planRerun(r,{sourceRunId:r.state.id,indices:[0,3],reuseReference:false})
 assert.equal(fresh.plan.cases.length,2)
 assert.deepEqual(fresh.plan.cases.map(c=>[c.reference.browser,c.targets[0].browser,c.targets[0].url]),[['chromium','firefox','https://b.test/'],['firefox','chromium','https://c.test/']])
 const retained=planRerun(r,{sourceRunId:r.state.id,indices:[0,3],reuseReference:true})
 assert.deepEqual(retained.plan.cases.map(c=>c.referenceId),[r.state.results[0].referenceId,r.state.results[3].referenceId])
 assert.deepEqual(r,before)
 const child:HistoryRecord={...r,profile:undefined,rerun:retained.plan,state:{...r.state,id:'child',results:[r.state.results[0]],total:1,completed:1}}
 assert.equal(planRerun(child,{sourceRunId:'child',indices:[0],reuseReference:true}).plan.cases[0].referenceId,r.state.results[0].referenceId)
})
test('invalid selections and missing original snapshots are rejected explicitly',()=>{
 const r=fixture()
 for(const indices of [[],[-1],[0,0],[99],[.5]])assert.throws(()=>planRerun(r,{sourceRunId:r.state.id,indices,reuseReference:false}),/valid, distinct/)
 r.state.results[0]={...r.state.results[0],referenceId:undefined,comparison:undefined,error:'capture failed'}
 assert.throws(()=>planRerun(r,{sourceRunId:r.state.id,indices:[0],reuseReference:true}),/No saved reference/)
 assert.equal(planRerun(r,{sourceRunId:r.state.id,indices:[0],reuseReference:false}).plan.cases.length,1)
 r.state.status='running'
 assert.throws(()=>planRerun(r,{sourceRunId:r.state.id,indices:[0],reuseReference:false}),/finished source/)
})
test('retained references must match original URL, browser, viewport and rules',()=>{
 const request=planProfile(profile)[0].reference
 const m:CaptureManifest={domCaptureVersion:2,id:'ref',requestedUrl:request.url,finalUrl:request.url,browser:request.browser,browserVersion:'test',capturedAt:'',viewport:request.viewport,fullPage:request.fullPage,rules:request.rules}
 assert.doesNotThrow(()=>verifyReference(m,request))
 assert.throws(()=>verifyReference({...m,domCaptureVersion:undefined},request),/legacy DOM capture/)
 assert.throws(()=>verifyReference({...m,requestedUrl:'https://other.test/'},request),/no longer matches/)
 assert.throws(()=>verifyReference({...m,viewport:{width:320,height:240}},request),/no longer matches/)
})
test('review decisions and rerun provenance appear in HTML evidence',()=>{
 const r=fixture(),key=r.state.results[1].referenceId+':'+r.state.results[1].targetId
 const html=buildReport({...r.state,sourceRunId:'original',reusedReference:true},new Set(),new Set([key]))
 assert.ok(html.includes('Rerun of original'));assert.ok(html.includes('Original reference snapshots reused'));assert.ok(html.includes('Unexpected'));assert.ok(html.includes('HTTP 503'))
})

test('single review decision replaces the previous outcome and advances the queue',()=>{
 const r=fixture(),rows=r.state.results,key=rows[0].referenceId+':'+rows[0].targetId
 let decisions=applyReviewDecision({approved:[],reviewed:[]},key,'expected')
 let items=reviewItems(rows,decisions.approved,decisions.reviewed)
 assert.equal(resultStatus(items[0]),'expected')
 assert.equal(nextUnreviewed(items,0)?.index,1)
 decisions=applyReviewDecision(decisions,key,'unexpected')
 items=reviewItems(rows,decisions.approved,decisions.reviewed)
 assert.equal(resultStatus(items[0]),'unexpected')
 assert.deepEqual(decisions.approved,[])
 assert.equal(filterReview(items,'unexpected','original','','all').length,1)
 decisions=applyReviewDecision(decisions,key,'clear')
 assert.equal(resultStatus(reviewItems(rows,decisions.approved,decisions.reviewed)[0]),'needs-review')
 const warningKey=rows[1].referenceId+':'+rows[1].targetId
 const expectedWarning=applyReviewDecision(decisions,warningKey,'expected')
 const warned=reviewItems(rows,expectedWarning.approved,expectedWarning.reviewed)[1]
 assert.equal(resultStatus(warned),'expected');assert.equal(warned.warning,true);assert.equal(warned.unreviewed,false)
})
test('DOM-only comparisons open the DOM list while pixel changes retain visual inspection',()=>{
 const c=comparison('dom')
 c.dom=[{kind:'changed',path:'main',field:'text',before:'Before',after:'After'}]
 assert.equal(initialComparisonView(c),'dom')
 assert.equal(initialComparisonView({...c,visual:{...c.visual,changedPixels:1}}),'side')
 assert.equal(initialComparisonView({...c,dom:[]}),'side')
})
