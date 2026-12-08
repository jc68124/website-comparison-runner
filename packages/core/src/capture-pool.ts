import type {AuthResolver} from './auth'
import type {Browser} from 'playwright'
import {captureInBrowser} from './capture'
import {launchCaptureServer,type CaptureServer} from './browser-runtime'
import type {BrowserId,CaptureRequest} from './index'
interface Entry {
 server:Promise<CaptureServer>
 browser:Promise<Browser>
 graceful?:Promise<void>
 forced?:Promise<void>
}
export class CaptureBrowserPool{
 private readonly browsers=new Map<BrowserId,Entry>()
 private readonly owned=new Set<Entry>()
 private closed=false
 private closing?:Promise<void>
 private killing?:Promise<void>
 private resolveForcedClose?:()=>void
 constructor(private readonly signal:AbortSignal,private readonly launch:typeof launchCaptureServer=launchCaptureServer,private readonly auth?:AuthResolver){
  signal.addEventListener('abort',this.abort,{once:true})
 }
 private abort=()=>{void this.close(true)}
 private terminate(entry:Entry,force:boolean):Promise<void>{
  if(force){
   // Kill independently of a pending connection or graceful close. A launch
   // already underway is killed immediately when its server handle arrives.
   return entry.forced??=entry.server.then(({server})=>server.kill()).catch(()=>undefined)
  }
  if(entry.forced)return entry.forced
  return entry.graceful??=entry.server.then(({server})=>server.close()).catch(()=>undefined)
 }
 private async get(id:BrowserId){
  this.signal.throwIfAborted()
  if(this.closed)throw new Error('Browser pool closed')
  let entry=this.browsers.get(id)
  if(!entry){
   const server=this.launch(id)
   const browser=server.then(handle=>{this.signal.throwIfAborted();if(this.closed)throw new Error('Browser pool closed');return handle.connect()})
   const current:Entry={server,browser}
   entry=current
   this.browsers.set(id,current);this.owned.add(current)
   const disconnected=()=>{
    if(this.browsers.get(id)===current)this.browsers.delete(id)
    if(!this.closed){
     // A broken connection is not proof the owned process exited.
     void this.terminate(current,true).finally(()=>this.owned.delete(current))
    }
   }
   void browser.then(b=>{b.on('disconnected',disconnected);if(!b.isConnected())disconnected()},disconnected)
  }
  const browser=await entry.browser
  this.signal.throwIfAborted()
  if(this.closed)throw new Error('Browser pool closed')
  return browser
 }
 async capture(request:CaptureRequest){return captureInBrowser(request,await this.get(request.browser??'chromium'),this.signal,this.auth)}
 close(force=this.signal.aborted){
  this.closed=true
  this.browsers.clear()
  // Keep the ownership set until teardown finishes so cancellation can
  // escalate a normal close already in progress.
  const finish=()=>{this.signal.removeEventListener('abort',this.abort);this.owned.clear()}
  if(force){
   if(!this.killing)this.killing=Promise.allSettled([...this.owned].map(entry=>this.terminate(entry,true))).then(()=>{finish();this.resolveForcedClose?.()})
   return this.killing
  }
  if(this.killing)return this.killing
  if(!this.closing){
   const forced=new Promise<void>(resolve=>{this.resolveForcedClose=resolve})
   const graceful=Promise.allSettled([...this.owned].map(entry=>this.terminate(entry,false))).then(async()=>{if(this.killing)await this.killing;else finish()})
   this.closing=Promise.race([graceful,forced])
  }
  return this.closing
 }
}
