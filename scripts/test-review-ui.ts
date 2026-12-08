import assert from 'node:assert/strict'
import type {Browser} from 'playwright'
import type {CaseResult,RunState} from '../packages/core/src/profiles'
import type {HistoryRecord} from '../packages/core/src/history'
import type {CaptureResult,ComparisonResult} from '../packages/core/src/index'
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ9sAAAAASUVORK5CYII='
function fixture(){
 const rows:CaseResult[]=[],shots:Record<string,CaptureResult>={}
 for(let i=0;i<4;i++){
  const label='https://reference.test/page-'+i,target='https://target.test/page-'+i,referenceId='reference-'+i,targetId='target-'+i
  const dom=i===0?[{kind:'changed' as const,path:'main',field:'text',before:'Original content',after:'Updated content'}]:[]
  const navigationWarnings={reference:[],target:i===1?[{kind:'redirect' as const,message:'HTTP 302 '+target+' → https://target.test/login. '+ 'Long redirect chain '.repeat(30)}]:[]}
  const comparison:ComparisonResult={referenceId,targetId,visual:{changedPixels:i===2?1:0,totalPixels:100,ratio:i===2?.01:0,width:320,height:240,diff:png,dimensionsChanged:false},dom,warnings:[],navigationWarnings}
  const authentication={id:'11111111-1111-4111-8111-111111111111',revision:1}
  rows.push({label,target,referenceId,targetId,comparison,...(i===0?{authMode:'authenticated' as const,referenceAuthentication:authentication,targetAuthentication:authentication}:i===1?{authMode:'anonymous' as const}:{})})
  for(const [id,url] of [[referenceId,label],[targetId,target]])shots[id]={manifest:{id,requestedUrl:url,finalUrl:url,capturedAt:'2026-01-01',browser:'chromium',browserVersion:'test',viewport:{width:320,height:240},fullPage:false},nodes:[],screenshot:png,status:200,warnings:[]}
 }
 const state:RunState={id:'review-run',status:'completed',total:4,completed:4,results:rows,tolerance:0}
 const record:HistoryRecord={schema:1,kind:'collection',name:'Review fixture',createdAt:100,applicationVersion:'test',approved:[],reviewed:[],state}
 return {record,shots}
}
export async function testReviewUI(browser:Browser,url:string){
 const page=await browser.newPage({viewport:{width:1200,height:800}})
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
  await page.addInitScript({content:`
   const {record,shots}=${JSON.stringify(fixture())};
   Object.defineProperty(window,'desktop',{value:{
    appInfo:async()=>({version:'test',platform:'win32',portable:false,distribution:'development',dataDirectory:'test'}),
    updateStatus:async()=>({state:'idle',canInstall:false,publisherConfigured:false}),
    browserInventory:async()=>({directory:'test',entries:[{id:'chromium',state:'ready'}]}),
    listAuthProfiles:async()=>[],
    runState:async()=>structuredClone(record.state),
    cancelRun:async()=>{record.state.status='cancelled';record.state.finishedAt=Date.now();record.state.cleanupPending=true},
    startCancellationFixture:()=>{record.state={...record.state,id:'cancel-fixture',status:'running',startedAt:Date.now()-5000,finishedAt:undefined,cleanupPending:false}},
    finishCancellationFixture:()=>{record.state.cleanupPending=false},
    loadHistory:async()=>structuredClone(record),
    listHistory:async()=>[{id:record.state.id,kind:record.kind,name:record.name,createdAt:record.createdAt,finishedAt:200,status:'completed',total:4,completed:4,changed:2,errors:0,navigationWarnings:1,approved:record.approved.length,reviewed:record.reviewed.length,browserLabels:['chromium'],searchText:'review fixture',bytes:1}],
    loadCapture:async id=>structuredClone(shots[id]),
    compare:async (a,b)=>structuredClone(record.state.results.find(r=>r.referenceId===a&&r.targetId===b).comparison),
    decideReview:async (id,key,decision)=>{
     record.approved=record.approved.filter(k=>k!==key);record.reviewed=record.reviewed.filter(k=>k!==key);
     if(decision==='expected')record.approved.push(key);
     if(decision!=='clear')record.reviewed.push(key);
     return {approved:[...record.approved],reviewed:[...record.reviewed]};
    }
   }});
  `})
  await page.goto(url)
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'URL collections',exact:true}).click()
  await page.getByRole('button',{name:'View collection results',exact:true}).click()
  const workspace=page.locator('dialog.results-workspace')
  const rows=workspace.locator('[data-comparison-row]')
  await rows.nth(3).waitFor()
  assert.equal(await rows.count(),4)
  assert.equal(await rows.nth(0).getByText('With auth',{exact:true}).count(),1)
  assert.equal(await rows.nth(0).getByText('· Auth',{exact:true}).count(),0)
  assert.equal(await rows.nth(1).getByText('Without auth',{exact:true}).count(),1)
  assert.equal(await workspace.getByRole('checkbox').count(),0)
  assert.equal(await rows.nth(0).locator('[data-visual]').innerText(),'0.000%')
  assert.ok((await rows.nth(0).locator('[data-visual]').getAttribute('class'))?.includes('text-emerald-300'))
  assert.ok((await rows.nth(0).locator('[data-dom]').getAttribute('class'))?.includes('text-amber-200'))
  assert.ok((await rows.nth(1).locator('[data-visual]').getAttribute('class'))?.includes('text-emerald-300'))
  const before=await rows.nth(2).boundingBox()
  await rows.nth(1).getByRole('button',{name:'Redirect warning',exact:true}).click()
  const detail=page.locator('dialog.detail-dialog[open]')
  await detail.waitFor()
  assert.deepEqual(await rows.nth(2).boundingBox(),before)
  await page.keyboard.press('Escape')
  await detail.waitFor({state:'detached'})
  assert.equal(await workspace.getAttribute('open'),'')
  assert.deepEqual(await rows.nth(2).boundingBox(),before)
  await workspace.getByRole('button',{name:'Rerun…',exact:true}).click()
  await workspace.getByRole('checkbox',{name:'Select comparison 1',exact:true}).waitFor()
  await workspace.getByRole('button',{name:'Done selecting',exact:true}).click()
  assert.equal(await workspace.getByRole('checkbox').count(),0)
  await workspace.getByRole('button',{name:'Start reviewing (3)',exact:true}).click()
  await workspace.getByRole('button',{name:'DOM changes (1)',exact:true}).waitFor()
  assert.equal(await workspace.getByRole('button',{name:'DOM changes (1)',exact:true}).getAttribute('aria-pressed'),'true')
  await workspace.getByText('Updated content',{exact:true}).waitFor()
  await workspace.getByRole('button',{name:'Mark expected',exact:true}).click()
  await workspace.getByRole('button',{name:'Mark unexpected',exact:true}).waitFor()
  await workspace.getByText('Navigation warning',{exact:true}).waitFor()
  await workspace.getByRole('button',{name:'Mark unexpected',exact:true}).click()
  await workspace.getByRole('button',{name:'Side by side',exact:true}).waitFor()
  await workspace.getByText('1.000% visual · 1 pixels',{exact:true}).waitFor()
  await workspace.getByRole('button',{name:'Mark expected',exact:true}).click()
  await workspace.getByText('Review complete',{exact:true}).waitFor()
  assert.deepEqual(await rows.locator('[data-status]').allTextContents(),['Expected','Unexpected','Expected','Unchanged'])
  assert.ok((await rows.nth(0).locator('[data-status]').getAttribute('class'))?.includes('text-emerald-300'))
  await workspace.getByLabel('Result filter',{exact:true}).selectOption('unexpected')
  assert.equal(await rows.count(),1)
  assert.equal(await rows.first().locator('[data-status]').innerText(),'Unexpected')
  await workspace.getByRole('button',{name:'← Back to setup',exact:true}).click()
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'History',exact:true}).click()
  await page.getByRole('button',{name:'Review fixture',exact:true}).click()
  await rows.nth(3).waitFor()
  assert.deepEqual(await rows.locator('[data-status]').allTextContents(),['Expected','Unexpected','Expected','Unchanged'])
  await rows.nth(0).getByRole('button',{name:'Inspect',exact:true}).click()
  await workspace.getByRole('button',{name:'DOM changes (1)',exact:true}).waitFor()
  assert.equal(await workspace.getByRole('button',{name:'DOM changes (1)',exact:true}).getAttribute('aria-pressed'),'true')
  await workspace.getByRole('button',{name:/Back to history/}).click()
  await page.evaluate(()=> (window.desktop as unknown as {startCancellationFixture:()=>void}).startCancellationFixture())
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'URL collections',exact:true}).click()
  await page.getByRole('button',{name:'View collection results',exact:true}).click()
  const progress=workspace.getByRole('region',{name:'Collection progress',exact:true})
  await progress.getByRole('button',{name:'Cancel run',exact:true}).click()
  await progress.getByText('Cancelled',{exact:true}).waitFor()
  await progress.getByText('Closing browsers and workers…',{exact:true}).waitFor()
  const elapsed=progress.getByText(/^Elapsed: /)
  const frozen=await elapsed.innerText()
  await new Promise(resolve=>setTimeout(resolve,1200))
  assert.equal(await elapsed.innerText(),frozen)
  assert.equal(await progress.getByRole('button',{name:'Cancel run',exact:true}).count(),0)
  await page.evaluate(()=> (window.desktop as unknown as {finishCancellationFixture:()=>void}).finishCancellationFixture())
  await progress.getByText('Closing browsers and workers…',{exact:true}).waitFor({state:'detached'})
  assert.equal(await elapsed.innerText(),frozen)
  assert.deepEqual(errors,[])
  console.log('Review UI regression: stable warning dialog, independent colours, DOM-first view, automatic decisions, history persistence')
 }finally{await page.close()}
}
