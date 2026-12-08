import type {AuthResolver} from './auth'
import type {Browser} from 'playwright'
import {captureInBrowser} from './capture'
import {launchBrowser} from './browser-runtime'
import type {BrowserId,CaptureRequest} from './index'
export class CaptureBrowserPool{
  private readonly browsers=new Map<BrowserId,Promise<Browser>>()
  private closed=false
  constructor(private readonly signal:AbortSignal,private readonly launch:typeof launchBrowser=launchBrowser,private readonly auth?:AuthResolver){
    signal.addEventListener('abort',this.abort,{once:true})
  }
  private abort=()=>{void this.close()}
  private async get(id:BrowserId){
    this.signal.throwIfAborted()
    if(this.closed)throw new Error('Browser pool closed')
    let pending=this.browsers.get(id)
    if(!pending){
      pending=this.launch(id)
      this.browsers.set(id,pending)
      const current=pending
      void current.then(browser=>{browser.on('disconnected',()=>{if(this.browsers.get(id)===current)this.browsers.delete(id)})},()=>{if(this.browsers.get(id)===current)this.browsers.delete(id)})
    }
    const browser=await pending
    this.signal.throwIfAborted()
    if(this.closed)throw new Error('Browser pool closed')
    return browser
  }
  async capture(request:CaptureRequest){return captureInBrowser(request,await this.get(request.browser??'chromium'),this.signal,this.auth)}
  private closing?:Promise<void>
  close(){
    if(this.closing)return this.closing
    this.closed=true
    this.signal.removeEventListener('abort',this.abort)
    const pending=[...this.browsers.values()]
    this.browsers.clear()
    this.closing=Promise.allSettled(pending.map(async browser=>{await (await browser).close()})).then(()=>undefined)
    return this.closing
  }
}
