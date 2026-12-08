import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {RunManager} from '../src/main/run-manager'
import {CaptureStore} from '../src/main/capture-store'
import {HistoryStore} from '../src/main/history-store'
import {defaultProfile,type Profile} from '../packages/core/src/profiles'
import {planRerun} from '../packages/core/src/rerun'
import {parseSession,type AuthSession} from '../packages/core/src/auth'
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.playwright')
async function main(){
 const dir=await mkdtemp(join(tmpdir(),'wcr-rerun-'))
 const requests=new Map<string,number>()
 const server=createServer((req,res)=>{const path=req.url??'/';requests.set(path,(requests.get(path)??0)+1);if(path==='/slow'){res.writeHead(200,{'Content-Type':'text/html'});res.write('<html><body>Waiting');return}res.writeHead(200,{'Content-Type':'text/html'});res.end('<html><body><h1>'+path+'</h1><p id="role">'+(req.headers.cookie?.includes('fixture=signed')?'Signed in':'Anonymous')+'</p></body></html>')})
 const captures=new CaptureStore(join(dir,'captures')),history=new HistoryStore(join(dir,'history')),runs=new RunManager(captures,history,'test')
 async function finished(id:string){for(let i=0;i<600;i++){if(!runs.active){const state=runs.snapshot();assert.equal(state?.id,id);assert.equal(state?.status,'completed');return history.load(id)}await delay(100)}throw new Error('Run did not finish')}
 try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const address=server.address();if(!address||typeof address==='string')throw new Error('No server address')
  const base='http://127.0.0.1:'+address.port
  const p:Profile={...defaultProfile,name:'Original',mode:'urls',groups:[{reference:base+'/reference',targets:[base+'/first',base+'/second']}],viewport:{width:320,height:240},fullPage:false}
  const original=await finished(runs.start(p,1))
  assert.equal(original.state.results.length,2);assert.ok(original.state.results.every(r=>r.comparison&&!r.error))
  const row=original.state.results[1]
  const before=structuredClone(original),referenceCount=requests.get('/reference'),firstCount=requests.get('/first'),secondCount=requests.get('/second')??0
  const child=await finished(runs.startRerun(planRerun(original,{sourceRunId:original.state.id,indices:[1],reuseReference:true})))
  assert.equal(child.state.results.length,1);assert.equal(child.state.results[0].referenceId,row.referenceId);assert.notEqual(child.state.results[0].targetId,row.targetId)
  assert.ok(child.state.results[0].comparison&&!child.state.results[0].error)
  assert.equal(requests.get('/reference'),referenceCount);assert.equal(requests.get('/first'),firstCount);assert.equal(requests.get('/second'),secondCount+1)
  assert.deepEqual(await history.load(original.state.id),before)
  assert.equal(child.rerun?.sourceRunId,original.state.id);assert.deepEqual(child.approved,[]);assert.deepEqual(child.reviewed,[])
  const fresh=await finished(runs.startRerun(planRerun(child,{sourceRunId:child.state.id,indices:[0],reuseReference:false})))
  assert.ok(fresh.state.results[0].comparison&&!fresh.state.results[0].error)
  assert.notEqual(fresh.state.results[0].referenceId,row.referenceId)
  assert.equal(requests.get('/reference'),(referenceCount??0)+1)
  assert.equal((await history.list()).length,3)
  console.log('Selective rerun integration: original evidence preserved; only selected target recaptured; fresh rerun works')
  const id='11111111-1111-4111-8111-111111111111'
  const config={name:'Fixture',origins:[base],loginUrl:base+'/reference',verifyUrl:base+'/reference',expectedUrl:base+'/reference',selector:'#role'}
  const session:AuthSession={use:{id,revision:1},config,state:parseSession([{name:'fixture',value:'signed',domain:'127.0.0.1',path:'/',expires:-1,secure:false,httpOnly:true,sameSite:'Lax'}],config)}
  const resolver=(value:string)=>{assert.equal(value,id);return session}
  const both:Profile={...p,groups:[{reference:base+'/reference',targets:[base+'/first']}],authentication:{reference:id,target:id,pageModes:[{url:base+'/reference',mode:'both'}]}}
  const mixed=await finished(runs.start(both,2,resolver))
  assert.equal(mixed.state.total,2)
  assert.ok(mixed.state.results.every(r=>r.comparison&&!r.error))
  const signed=mixed.state.results.find(r=>r.authMode==='authenticated')!,anonymous=mixed.state.results.find(r=>r.authMode==='anonymous')!
  assert.ok(signed&&anonymous)
  assert.notEqual(signed.referenceId,anonymous.referenceId)
  assert.equal(signed.referenceAuthentication?.id,id);assert.equal(signed.targetAuthentication?.id,id)
  assert.equal(anonymous.referenceAuthentication,undefined);assert.equal(anonymous.targetAuthentication,undefined)
  for(const row of [signed,anonymous]){
   for(const captureId of [row.referenceId!,row.targetId!]){
    const shot=await captures.load(captureId)
    assert.equal(shot.nodes.find(n=>n.attributes.id==='role')?.text,row.authMode==='authenticated'?'Signed in':'Anonymous')
   }
  }
  const anonChild=await finished(runs.startRerun(planRerun(mixed,{sourceRunId:mixed.state.id,indices:[mixed.state.results.indexOf(anonymous)],reuseReference:true}),()=>{throw new Error('Anonymous variant must not resolve a session')}))
  assert.equal(anonChild.state.results.length,1)
  assert.equal(anonChild.state.results[0].authMode,'anonymous')
  assert.equal(anonChild.state.results[0].referenceId,anonymous.referenceId)
  assert.equal(anonChild.state.results[0].targetAuthentication,undefined)
  assert.ok(anonChild.state.results[0].comparison&&!anonChild.state.results[0].error)
  const signedChild=await finished(runs.startRerun(planRerun(mixed,{sourceRunId:mixed.state.id,indices:[mixed.state.results.indexOf(signed)],reuseReference:true}),resolver))
  assert.equal(signedChild.state.results.length,1)
  assert.equal(signedChild.state.results[0].authMode,'authenticated')
  assert.equal(signedChild.state.results[0].referenceId,signed.referenceId)
  assert.equal(signedChild.state.results[0].targetAuthentication?.id,id)
  assert.ok(signedChild.state.results[0].comparison&&!signedChild.state.results[0].error)
  assert.deepEqual(await history.load(mixed.state.id),mixed)
  console.log('Both authentication variants remain isolated and rerun independently')
  // A stalled document must not leave the visible run status or elapsed time
  // running while browser cleanup is in progress. Retain completed evidence.
  const cancelledProfile:Profile={...p,groups:[{reference:base+'/reference',targets:[base+'/first',base+'/slow']}]}
  const cancelledId=runs.start(cancelledProfile,1)
  for(let i=0;i<300&&!requests.get('/slow');i++)await delay(100)
  assert.ok(requests.get('/slow'),'Slow target started')
  assert.equal(runs.snapshot()?.completed,1)
  const cancelStarted=Date.now()
  runs.cancel()
  const stopped=runs.snapshot()
  assert.equal(stopped?.id,cancelledId)
  assert.equal(stopped?.status,'cancelled')
  assert.ok(stopped?.finishedAt)
  assert.equal(stopped?.cleanupPending,true)
  const persisted=await history.load(cancelledId)
  assert.equal(persisted.state.status,'cancelled')
  assert.equal(persisted.state.completed,1)
  assert.equal(persisted.state.results.length,1)
  assert.equal(persisted.state.finishedAt,stopped.finishedAt)
  assert.equal(persisted.state.cleanupPending,undefined)
  runs.cancel()
  for(let i=0;i<100&&runs.active;i++)await delay(100)
  assert.equal(runs.active,false,'Force-killed stalled capture released the run lock')
  assert.ok(Date.now()-cancelStarted<10000,'Cancellation must not wait for the 30-second navigation timeout')
  assert.equal(runs.snapshot()?.cleanupPending,false)
  assert.equal(runs.snapshot()?.finishedAt,stopped.finishedAt)
  assert.deepEqual(await history.load(cancelledId),persisted)
  const afterCancel=await finished(runs.start({...p,groups:[{reference:base+'/reference',targets:[base+'/first']}]},1))
  assert.ok(afterCancel.state.results[0].comparison&&!afterCancel.state.results[0].error)
  console.log('Cancelled stalled navigation freezes timer, preserves partial history and allows a new run')
 }finally{runs.cancel();for(let i=0;i<100&&runs.active;i++)await delay(100);if(server.listening)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));await rm(dir,{recursive:true,force:true})}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
