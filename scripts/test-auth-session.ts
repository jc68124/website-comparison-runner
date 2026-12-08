import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {capturePage} from '../packages/core/src/capture'
import {CaptureBrowserPool} from '../packages/core/src/capture-pool'
import {launchBrowser,launchCaptureServer} from '../packages/core/src/browser-runtime'
import {verifyAuthSession} from '../packages/core/src/auth-runtime'
import {parseSession,type AuthSession} from '../packages/core/src/auth'
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.playwright')
async function main(){
 const server=createServer((req,res)=>{
  const cookie=req.headers.cookie??'',signed=cookie.includes('fixture=admin')||cookie.includes('fixture=standard')
  if(req.url==='/protected'&&!signed){res.writeHead(302,{Location:'/login'}).end();return}
  if(req.url==='/denied'){res.writeHead(403,{'Content-Type':'text/html'}).end('<html><body>Denied</body></html>');return}
  res.writeHead(200,{'Content-Type':'text/html'})
  res.end('<html><body><h1 id="role">'+(cookie.includes('fixture=admin')?'Admin':cookie.includes('fixture=standard')?'Standard':'Anonymous')+'</h1>'+(signed?'<button id="signed-in">Sign out</button>':'')+'</body></html>')
 })
 server.listen(0,'127.0.0.1');await once(server,'listening')
 const address=server.address();if(!address||typeof address==='string')throw new Error('No server address')
 const origin='http://127.0.0.1:'+address.port
 const config={name:'Fixture',origins:[origin],loginUrl:origin+'/login',verifyUrl:origin+'/protected',expectedUrl:origin+'/protected',selector:'#signed-in'}
 const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222']
 const sessions=ids.map((id,index):AuthSession=>({use:{id,revision:1},config,state:parseSession([{name:'fixture',value:index?'standard':'admin',domain:'127.0.0.1',path:'/',secure:false,httpOnly:true,sameSite:'Lax',expires:-1}],config)}))
 const resolver=(id:string)=>{const session=sessions.find(s=>s.use.id===id);if(!session)throw new Error('Unknown profile');return session}
 const pool=new CaptureBrowserPool(new AbortController().signal,launchCaptureServer,resolver)
 const request={url:origin+'/protected',viewport:{width:320,height:240},fullPage:false}
 try{
  assert.equal(await verifyAuthSession(sessions[0],'chromium'),true)
  assert.equal(await verifyAuthSession({...sessions[0],state:{cookies:[],origins:[]}},'chromium'),false)
  const [admin,standard,anonymous]=await Promise.all([pool.capture({...request,authProfileId:ids[0]}),pool.capture({...request,authProfileId:ids[1]}),pool.capture(request)])
  assert.equal(admin.nodes.find(n=>n.attributes.id==='role')?.text,'Admin')
  assert.equal(standard.nodes.find(n=>n.attributes.id==='role')?.text,'Standard')
  assert.equal(anonymous.manifest.finalUrl,origin+'/login')
  assert.equal(admin.manifest.authentication?.id,ids[0])
  assert.equal(standard.manifest.authentication?.id,ids[1])
  assert.equal(anonymous.manifest.authentication,undefined)
  await assert.rejects(pool.capture({...request,url:origin+'/denied',authProfileId:ids[0]}),/Authenticated capture failed/)
  await assert.rejects(pool.capture({...request,url:'http://example.test/',authProfileId:ids[0]}),/outside/)
  await assert.rejects(capturePage({...request,authProfileId:ids[0]}),/desktop/)
  const browser=await launchBrowser('chromium')
  try{
   const original=await browser.newContext()
   const page=await original.newPage()
   await page.goto(origin+'/login')
   await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const request=indexedDB.open('session-fixture',1)
    request.onupgradeneeded=()=>{request.result.createObjectStore('session')}
    request.onerror=()=>reject(new Error('Could not open fixture database'))
    request.onsuccess=()=>{const db=request.result,tx=db.transaction('session','readwrite');tx.objectStore('session').put('fixture-value','key');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(new Error('Could not write fixture database'))}}
   }))
   const saved=parseSession(await original.storageState({indexedDB:true}),config)
   assert.ok(saved.origins.some(o=>o.indexedDB?.length))
   await original.close()
   const restored=await browser.newContext({storageState:saved})
   const restoredPage=await restored.newPage()
   await restoredPage.goto(origin+'/login')
   const value=await restoredPage.evaluate(()=>new Promise<unknown>((resolve,reject)=>{
    const request=indexedDB.open('session-fixture',1)
    request.onerror=()=>reject(new Error('Could not open restored database'))
    request.onsuccess=()=>{const db=request.result;try{const get=db.transaction('session','readonly').objectStore('session').get('key');get.onsuccess=()=>{db.close();resolve(get.result)};get.onerror=()=>{db.close();reject(new Error('Could not read restored database'))}}catch(error){db.close();reject(error)}}
   }))
   assert.equal(value,'fixture-value')
   await restored.close()
  }finally{await browser.close()}
  console.log('Authenticated sessions verify and remain isolated between parallel capture contexts; IndexedDB state survives restoration')
 }finally{await pool.close();await new Promise<void>((res,rej)=>server.close(e=>e?rej(e):res()))}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
