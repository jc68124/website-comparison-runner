import {createServer} from 'node:http'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {CaptureBrowserPool} from '../packages/core/src/capture-pool'
import {launchBrowser} from '../packages/core/src/browser-runtime'
process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.playwright')
async function main(){
  const server=createServer((req,res)=>{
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
  const pool=new CaptureBrowserPool(controller.signal,async(...args)=>{launches++;return launchBrowser(...args)})
  const request={url:'http://127.0.0.1:'+address.port,viewport:{width:320,height:240},fullPage:false}
  try{
    const shots=await Promise.all([pool.capture(request),pool.capture(request),pool.capture(request)])
    shots.push(await pool.capture(request))
    assert.equal(launches,1)
    assert.equal(new Set(shots.map(s=>s.manifest.id)).size,4)
    for(const shot of shots){assert.equal(shot.nodes.find(n=>n.attributes.id==='cookie')?.text,'Fresh');assert.equal(shot.nodes.find(n=>n.attributes.id==='storage')?.text,'Fresh')}
    controller.abort()
    await assert.rejects(pool.capture(request))
    console.log('Shared browser and isolated capture contexts smoke test passed')
  }finally{await pool.close();server.close()}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
