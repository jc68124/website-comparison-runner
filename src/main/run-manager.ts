import {launchCaptureServer} from '../../packages/core/src/browser-runtime'
import type {AuthResolver} from '../../packages/core/src/auth'
import {randomUUID} from 'node:crypto'
import {availableParallelism} from 'node:os'
import {CaptureBrowserPool} from '../../packages/core/src/capture-pool'
import {ComparisonPool} from './comparison-pool'
import {planProfile,isMatrixRun,type Profile,type RunState,type CaseResult} from '../../packages/core/src/profiles'
import {verifyReference,type RerunCase,type RerunSettings} from '../../packages/core/src/rerun'
import type {HistoryRecord} from '../../packages/core/src/history'
import type {HistoryStore} from './history-store'
import type {CaptureStore} from './capture-store'
export class RunManager {
  private controller?:AbortController
  private state:RunState|null=null
  constructor(private readonly store:CaptureStore,private readonly history:HistoryStore,private readonly version:string){}
  get active(){return !!this.controller}
  snapshot(){return this.state?{...this.state,cleanupPending:!!this.controller&&this.state.status!=='running'}:null}
  cancel(){
    if(!this.controller||!this.state||this.state.status!=='running')return
    // Stop publishing results and freeze the elapsed time before waiting for
    // browser/worker teardown. Keep the active lock until cleanup settles.
    this.state.status='cancelled';this.state.finishedAt=Date.now();this.state.historyError=undefined
    this.controller.abort()
  }
  start(profile:Profile,concurrency:number,auth?:AuthResolver):string{
    return this.startCases(planProfile(profile),profile.tolerance,concurrency,profile.name,isMatrixRun(profile),{profile:structuredClone(profile)},auth)
  }
  startRerun(settings:RerunSettings,auth?:AuthResolver):string{
    return this.startCases(settings.plan.cases,settings.tolerance,settings.concurrency,settings.name,settings.matrix,{rerun:structuredClone(settings.plan)},auth)
  }
  private startCases(cases:RerunCase[],tolerance:number,concurrency:number,name:string,matrix:boolean,configuration:Pick<HistoryRecord,'profile'|'rerun'>,auth?:AuthResolver):string{
    if(this.active)throw new Error('A run is already active')
    if(!Number.isInteger(concurrency)||concurrency<1||concurrency>8)throw new Error('Concurrency must be 1–8')
    if(!cases.length)throw new Error('No comparisons selected')
    const id=randomUUID(),controller=new AbortController()
    const parallelPages=Math.min(concurrency,cases.length)
    const threads=Math.max(1,Math.min(2,parallelPages,availableParallelism()-1))
    const browserPool=new CaptureBrowserPool(controller.signal,launchCaptureServer,auth)
    const comparisonPool=new ComparisonPool(threads)
    this.controller=controller
    const state:RunState={id,tolerance,browserMatrixEnabled:matrix,sourceRunId:configuration.rerun?.sourceRunId,reusedReference:configuration.rerun?.reuseReference,concurrency:parallelPages,comparisonThreads:threads,startedAt:Date.now(),status:'running',total:cases.reduce((n,c)=>n+c.targets.length,0),completed:0,results:[]}
    this.state=state
    const historical:HistoryRecord={schema:1,kind:'collection',name,createdAt:state.startedAt!,applicationVersion:this.version,state,...configuration,parallelPages:concurrency,approved:[],reviewed:[]}
    let lastCheckpoint=0
    let pending=Promise.resolve()
    const checkpoint=()=>{lastCheckpoint=Date.now();pending=this.history.save(historical).catch(error=>{state.historyError='Could not save run history: '+String(error)})}
    const abort=()=>{if(state.status==='cancelled')checkpoint();void comparisonPool.close()}
    controller.signal.addEventListener('abort',abort,{once:true})
    checkpoint()
    const record=(r:CaseResult)=>{if(controller.signal.aborted)return;state.results.push(r);state.completed++;if(Date.now()-lastCheckpoint>=2000)checkpoint()}
    let next=0
    const worker=async()=>{
      while(!controller.signal.aborted){
        const index=next++;if(index>=cases.length)return
        const item=cases[index]
        let a
        try{if(item.referenceId){a=await this.store.load(item.referenceId);verifyReference(a.manifest,item.reference)}else{a=await browserPool.capture(item.reference);await this.store.save(a)}}catch(e){if(controller.signal.aborted)return;for(const target of item.targets)record({label:item.label,authMode:item.authMode,target:target.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:target.browser??'chromium',error:String(e)});continue}
        for(const target of item.targets){
          if(controller.signal.aborted)return
          try{const b=await browserPool.capture(target);await this.store.save(b);const comparison=await comparisonPool.compare(a,b,tolerance);if(controller.signal.aborted)return;record({label:item.label,authMode:item.authMode,target:target.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:target.browser??'chromium',referenceId:a.manifest.id,targetId:b.manifest.id,referenceAuthentication:a.manifest.authentication,targetAuthentication:b.manifest.authentication,comparison})}catch(e){if(controller.signal.aborted)return;record({label:item.label,authMode:item.authMode,target:target.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:target.browser??'chromium',referenceId:a.manifest.id,referenceAuthentication:a.manifest.authentication,error:String(e)})}
        }
      }
    }
    void (async()=>{
      let failure:unknown
      try{await Promise.all(Array.from({length:parallelPages},worker))}
      catch(error){failure=error;controller.abort()}
      finally{
        try{
          await Promise.allSettled([browserPool.close(),comparisonPool.close()])
          await pending
          // Cancellation already queued its final immutable history record.
          // Do not overwrite decisions made against that record later.
          if(state.status!=='cancelled'){
            const finished:RunState={...state,finishedAt:Date.now(),status:failure?'failed':controller.signal.aborted?'cancelled':'completed',error:failure?String(failure):undefined,historyError:undefined}
            Object.assign(state,finished)
            try{await this.history.save({...historical,state:finished})}catch(error){state.historyError='Could not save run history: '+String(error)}
          }
        }finally{
          controller.signal.removeEventListener('abort',abort)
          if(this.controller===controller)this.controller=undefined
        }
      }
    })()
    return id
  }
}
