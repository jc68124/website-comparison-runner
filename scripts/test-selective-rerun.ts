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
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.playwright')
async function main(){
 const dir=await mkdtemp(join(tmpdir(),'wcr-rerun-'))
 const requests=new Map<string,number>()
 const server=createServer((req,res)=>{const path=req.url??'/';requests.set(path,(requests.get(path)??0)+1);res.writeHead(200,{'Content-Type':'text/html'});res.end('<html><body><h1>'+path+'</h1></body></html>')})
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
 }finally{runs.cancel();for(let i=0;i<100&&runs.active;i++)await delay(100);if(server.listening)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));await rm(dir,{recursive:true,force:true})}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
