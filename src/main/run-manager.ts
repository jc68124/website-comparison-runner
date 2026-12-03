import {randomUUID} from 'node:crypto'
import {capturePage} from '../../packages/core/src/capture'
import {compareCaptures} from '../../packages/core/src/visual'
import {planProfile,type Profile,type RunState,type CaseResult} from '../../packages/core/src/profiles'
import type {CaptureStore} from './capture-store'
export class RunManager {
  private controller?:AbortController
  private state:RunState|null=null
  constructor(private readonly store:CaptureStore){}
  get active(){return this.state?.status==='running'}
  snapshot(){return this.state}
  cancel(){this.controller?.abort()}
  start(profile:Profile,concurrency:number):string{
    if(this.active)throw new Error('A run is already active')
    if(!Number.isInteger(concurrency)||concurrency<1||concurrency>4)throw new Error('Concurrency must be 1–4')
    const cases=planProfile(profile),id=randomUUID(),controller=new AbortController()
    this.controller=controller
    const state:RunState={id,tolerance:profile.tolerance,status:'running',total:cases.reduce((n,c)=>n+c.targets.length,0),completed:0,results:[]}
    this.state=state
    const record=(r:CaseResult)=>{state.results.push(r);state.completed++}
    let next=0
    const worker=async()=>{
      while(!controller.signal.aborted){
        const index=next++;if(index>=cases.length)return
        const item=cases[index]
        let a
        try{a=await capturePage(item.reference,controller.signal);await this.store.save(a)}catch(e){if(controller.signal.aborted)return;for(const target of item.targets)record({label:item.label,target:target.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:target.browser??'chromium',error:String(e)});continue}
        for(const target of item.targets){
          if(controller.signal.aborted)return
          try{const b=await capturePage(target,controller.signal);await this.store.save(b);const comparison=compareCaptures(a,b,profile.tolerance);record({label:item.label,target:target.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:target.browser??'chromium',referenceId:a.manifest.id,targetId:b.manifest.id,comparison:{...comparison,visual:{...comparison.visual,diff:'',mask:undefined}}})}catch(e){if(controller.signal.aborted)return;record({label:item.label,target:target.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:target.browser??'chromium',error:String(e)})}
        }
      }
    }
    void Promise.all(Array.from({length:Math.min(concurrency,cases.length)},worker)).then(()=>{state.status=controller.signal.aborted?'cancelled':'completed'}).catch(e=>{state.status='failed';state.error=String(e)}).finally(()=>{if(this.controller===controller)this.controller=undefined})
    return id
  }
}
