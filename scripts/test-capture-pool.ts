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
    if(req.url?.startsWith('/complete')){
      const after=req.url.includes('after'),value=after?'after':'before',port=(server.address() as {port:number}).port
      res.setHeader('Content-Type','text/html')
      res.end('<!doctype html><html lang="'+value+'"><head><meta name="description" content="'+value+'"><style data-test="'+value+'">.hidden{display:none}</style><script data-script="'+value+'">window.fixture=true</script></head><body data-body="'+value+'"><input id="field" hidden value="'+value+'" placeholder="'+value+'" data-custom="'+('x'.repeat(2500)+value)+'" aria-expanded="'+(after?'true':'false')+'" '+(after?'readonly':'disabled')+'><template id="template"><b id="template-child" data-template="'+value+'">Template</b></template><div id="shadow"></div><script>document.querySelector("#shadow").attachShadow({mode:"open"}).innerHTML=\'<span id="shadow-child" data-shadow="'+value+'">Shadow</span>\'</script><svg viewBox="0 0 10 10"><circle id="svg" cx="'+(after?'2':'1')+'" r="1"/></svg><iframe id="embedded" src="http://localhost:'+port+'/frame?'+value+'"></iframe><div class="hidden" id="many">'+('<i></i>'.repeat(10050))+'<b id="last" data-last="'+value+'">'+('t'.repeat(2500)+value)+'</b></div><div id="masked"><span id="masked-child" data-dynamic="'+value+'"></span></div><div id="prototype" __proto__="'+value+'" constructor="'+value+'"></div></body></html>');return
    }
    if(req.url?.startsWith('/frame?')){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><body><button id="frame-child" data-frame="'+req.url.split('?')[1]+'">Frame</button></body></html>');return}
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
    const before=await pool.capture({...request,url:request.url+'/complete-before'})
    const after=await pool.capture({...request,url:request.url+'/complete-after'})
    assert.equal(before.manifest.domCaptureVersion,2)
    assert.ok(before.nodes.length>10050)
    assert.equal(before.nodes.filter(n=>n.tag==='i').length,10050)
    assert.equal(before.nodes.filter(n=>n.tag==='style').length,1)
    assert.equal(new Set(before.nodes.map(n=>n.path)).size,before.nodes.length)
    assert.equal(before.nodes.find(n=>n.tag==='html')?.attributes.lang,'before')
    assert.equal(before.nodes.find(n=>n.tag==='meta')?.attributes.content,'before')
    assert.equal(before.nodes.find(n=>n.tag==='body')?.attributes['data-body'],'before')
    assert.equal(before.nodes.find(n=>n.attributes.id==='field')?.attributes['data-custom'],'x'.repeat(2500)+'before')
    assert.equal(before.nodes.find(n=>n.attributes.id==='last')?.text,'t'.repeat(2500)+'before')
    assert.ok(before.nodes.find(n=>n.attributes.id==='shadow-child')?.path.includes('::shadow'))
    assert.ok(before.nodes.find(n=>n.attributes.id==='template-child')?.path.includes('::template'))
    assert.ok(before.nodes.find(n=>n.attributes.id==='frame-child')?.path.includes('::frame'))
    assert.equal(before.nodes.find(n=>n.attributes.id==='prototype')?.attributes['__proto__'],'before')
    const dom=compareCaptures(before,after,0,false).dom
    for(const field of ['@lang','@content','@data-body','@data-test','@data-script','@value','@placeholder','@data-custom','@aria-expanded','@disabled','@readonly','@data-template','@data-shadow','@cx','@data-frame','@data-last','@__proto__','@constructor','text'])assert.ok(dom.some(d=>d.field===field),'Missing '+field)
    const masked=await pool.capture({...request,url:request.url+'/complete-before',rules:{maskSelectors:['#masked','#embedded'],ignoreAttributes:['data-custom']}})
    assert.ok(!masked.nodes.some(n=>['masked','masked-child','embedded','frame-child'].includes(n.attributes.id)))
    assert.ok(!Object.hasOwn(masked.nodes.find(n=>n.attributes.id==='field')!.attributes,'data-custom'))
    console.log('Full DOM coverage: document, hidden nodes, 10,000+ elements, long values, templates, shadow DOM, iframe and exclusions')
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
