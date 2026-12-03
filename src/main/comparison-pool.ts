import {Worker} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import type {CaptureResult,ComparisonResult} from '../../packages/core/src/index'
type JobInput={reference:CaptureResult;target:CaptureResult;tolerance:number;includeImages:boolean}
type Job={input:JobInput;resolve:(result:ComparisonResult)=>void;reject:(error:Error)=>void}
type Slot={worker:Worker;job?:Job}
export function comparisonWorkerPath(directory=__dirname){
  const filename=join(directory,'comparison-worker.cjs')
  const unpacked=filename.replace(/([\\/])app\.asar([\\/])/,'$1app.asar.unpacked$2')
  return unpacked!==filename&&existsSync(unpacked)?unpacked:filename
}
export class ComparisonPool{
  private readonly slots=new Set<Slot>()
  private readonly queue:Job[]=[]
  private closed=false
  private closing?:Promise<void>
  constructor(private readonly limit:number,private readonly filename=comparisonWorkerPath()){
    if(!Number.isInteger(limit)||limit<1||limit>4)throw new Error('Invalid comparison thread count')
  }
  compare(reference:CaptureResult,target:CaptureResult,tolerance:number,includeImages=false):Promise<ComparisonResult>{
    if(this.closed)return Promise.reject(new Error('Comparison pool closed'))
    return new Promise((resolve,reject)=>{this.queue.push({input:{reference,target,tolerance,includeImages},resolve,reject});this.dispatch()})
  }
  private create():Slot{
    const worker=new Worker(this.filename),slot:Slot={worker}
    this.slots.add(slot)
    worker.on('message',(message:{result?:ComparisonResult;error?:string})=>{
      const job=slot.job;slot.job=undefined
      if(message.result)job?.resolve(message.result)
      else job?.reject(new Error(message.error??'Invalid comparison response'))
      this.dispatch()
    })
    const failed=(error:Error)=>{if(!this.slots.delete(slot))return;slot.job?.reject(error);slot.job=undefined;void worker.terminate().catch(()=>undefined);this.dispatch()}
    worker.on('error',failed)
    worker.on('exit',code=>failed(new Error('Comparison thread exited ('+code+')')))
    return slot
  }
  private dispatch(){
    if(this.closed)return
    while(this.queue.length){
      let slot=[...this.slots].find(s=>!s.job)
      if(!slot){if(this.slots.size>=this.limit)return;try{slot=this.create()}catch(error){const job=this.queue.shift()!;job.reject(error instanceof Error?error:new Error(String(error)));continue}}
      slot.job=this.queue.shift()!
      try{slot.worker.postMessage(slot.job.input)}catch(error){slot.job.reject(error instanceof Error?error:new Error(String(error)));slot.job=undefined}
    }
  }
  close(){
    if(this.closing)return this.closing
    this.closed=true
    const error=new Error('Comparison cancelled')
    for(const job of this.queue.splice(0))job.reject(error)
    const slots=[...this.slots];this.slots.clear()
    for(const slot of slots){slot.job?.reject(error);slot.job=undefined}
    this.closing=Promise.allSettled(slots.map(slot=>slot.worker.terminate())).then(()=>undefined)
    return this.closing
  }
}
