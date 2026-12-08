import {createServer} from 'node:http'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {CaptureBrowserPool} from '../packages/core/src/capture-pool'
import {compareCaptures} from '../packages/core/src/visual'
import {hasNavigationWarnings,hasHttpFailure} from '../packages/core/src/navigation'
import type {BrowserId} from '../packages/core/src/browsers'
import {launchCaptureServer,type CaptureServer} from '../packages/core/src/browser-runtime'
process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.playwright')
async function main(){
  const server=createServer((req,res)=>{
    if(req.url==='/redirect'){res.writeHead(302,{Location:'/destination'}).end();return}
    if(req.url==='/missing'||req.url==='/unavailable'){res.writeHead(req.url==='/missing'?404:503,{'Content-Type':'text/html'}).end('<html><body><h1>Unavailable</h1></body></html>');return}
    res.setHeader('Content-Type','text/html')
    res.setHeader('Set-Cookie','capture=1; Path=/')
    res.end('<!doctype html><html><body><div id="cookie">'+(req.headers.cookie?'Present':'Fresh')+'</div><div id="storage"></div><script>document.querySelector("#storage").textContent=localStorage.getItem("capture")||"Fresh";localStorage.setItem("capture","Present")</script></body></html>')
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  if(!address||typeof address==='string')throw new Error('No fixture address')
  const controller=new AbortController()
  let launches=0
  let owned:CaptureServer|undefined
  const pool=new CaptureBrowserPool(controller.signal,async(...args)=>{launches++;owned=await launchCaptureServer(...args);return owned})
  const request={url:'http://127.0.0.1:'+address.port,viewport:{width:320,height:240},fullPage:false}
  try{
    const shots=await Promise.all([pool.capture(request),pool.capture(request),pool.capture(request)])
    shots.push(await pool.capture(request))
    assert.equal(launches,1)
    assert.equal(new Set(shots.map(s=>s.manifest.id)).size,4)
    for(const shot of shots){assert.equal(shot.nodes.find(n=>n.attributes.id==='cookie')?.text,'Fresh');assert.equal(shot.nodes.find(n=>n.attributes.id==='storage')?.text,'Fresh')}
    const redirected=await pool.capture({...request,url:request.url+'/redirect'})
    assert.equal(redirected.status,200)
    assert.equal(redirected.manifest.finalUrl,request.url+'/destination')
    assert.ok(redirected.manifest.navigationIssues?.some(i=>i.kind==='redirect'&&i.message.includes('302')&&i.message.includes('/destination')))
    const missing=await pool.capture({...request,url:request.url+'/missing'})
    const unavailable=await pool.capture({...request,url:request.url+'/unavailable'})
    assert.equal(missing.status,404)
    assert.equal(unavailable.status,503)
    assert.ok(missing.screenshot.length>0)
    const errorComparison=compareCaptures(missing,missing,0,false)
    assert.equal(errorComparison.visual.ratio,0)
    assert.ok(hasHttpFailure(errorComparison))
    const redirectComparison=compareCaptures(shots[0],redirected,0,false)
    assert.ok(hasNavigationWarnings(redirectComparison))
    assert.equal(redirectComparison.navigationWarnings?.reference.length,0)
    assert.ok(redirectComparison.navigationWarnings?.target.length)
    // A separate browser is not owned by this pool and must survive cancel.
    const unrelated=await launchCaptureServer('chromium')
    try{
      const independent=await unrelated.connect()
      assert.ok(owned)
      const process=owned.server.process()
      assert.equal(process.exitCode,null)
      let kills=0,closes=0
      const kill=owned.server.kill.bind(owned.server),close=owned.server.close.bind(owned.server)
      owned.server.kill=()=>{kills++;return kill()}
      owned.server.close=()=>{closes++;return close()}
      controller.abort()
      await assert.rejects(pool.capture(request))
      await pool.close()
      assert.ok(process.exitCode!==null||process.signalCode!==null,'Owned browser process exited after cancellation')
      assert.equal(kills,1);assert.equal(closes,0)
      assert.equal(independent.isConnected(),true,'Unrelated browser remains connected')
      const page=await independent.newPage()
      await page.goto(request.url)
      assert.equal(await page.locator('#cookie').innerText(),'Fresh')
    }finally{await unrelated.server.kill()}
    // Cancel while the launch is still outstanding. The late server must be
    // killed without opening a capture connection.
    const delayedController=new AbortController()
    let release!:()=>void
    const gate=new Promise<void>(resolve=>{release=resolve})
    const late=await launchCaptureServer('chromium')
    let connected=false
    const delayed=new CaptureBrowserPool(delayedController.signal,async()=>{await gate;return {...late,connect:()=>{connected=true;return late.connect()}}})
    try{
      const shot=assert.rejects(delayed.capture(request))
      delayedController.abort();release()
      await shot;await delayed.close()
      assert.equal(connected,false)
      assert.ok(late.server.process().exitCode!==null||late.server.process().signalCode!==null)
    }finally{release();await delayed.close();await late.server.kill()}
    // Exercise the new server transport in the other managed engines too,
    // when CI installed them. Normal completion must still close gracefully.
    const engines:BrowserId[]=process.env.BROWSER_SCOPE==='chromium'?['chromium']:['chromium','firefox','webkit']
    for(const engine of engines){
      let handle:CaptureServer|undefined
      const ordinary=new CaptureBrowserPool(new AbortController().signal,async id=>{handle=await launchCaptureServer(id);return handle})
      try{
        const shot=await ordinary.capture({...request,browser:engine})
        assert.equal(shot.manifest.browser,engine)
        assert.ok(handle)
        const process=handle.server.process()
        await ordinary.close()
        assert.ok(process.exitCode!==null||process.signalCode!==null)
      }finally{await ordinary.close()}
      console.log(engine+' owned browser graceful close passed')
    }
    console.log('Shared browser, isolated contexts and force cancellation smoke test passed')
  }finally{await pool.close();server.close()}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
