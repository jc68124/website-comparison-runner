import {mkdir,readFile,readdir,rename,rm,writeFile,stat} from 'node:fs/promises'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {summarizeHistory,type HistoryRecord,type HistorySummary} from '../../packages/core/src/history'
import {applyReviewDecision,type ReviewDecision} from '../../packages/core/src/review'
import {resultKey} from '../../packages/core/src/profiles'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export class HistoryStore{
  private pending=new Map<string,Promise<unknown>>()
  constructor(private readonly root:string){}
  private id(value:unknown):string{if(typeof value!=='string'||!uuid.test(value))throw new Error('Invalid history ID');return value}
  private path(id:unknown){return join(this.root,this.id(id)+'.json')}
  private enqueue<T>(id:string,action:()=>Promise<T>):Promise<T>{
    const next=(this.pending.get(id)??Promise.resolve()).catch(()=>undefined).then(action)
    this.pending.set(id,next)
    void next.finally(()=>{if(this.pending.get(id)===next)this.pending.delete(id)}).catch(()=>undefined)
    return next
  }
  private async write(record:HistoryRecord){
    await mkdir(this.root,{recursive:true})
    const path=this.path(record.state.id),temp=path+'.'+randomUUID()+'.tmp'
    try{await writeFile(temp,JSON.stringify(record),{flag:'wx'});await rename(temp,path)}finally{await rm(temp,{force:true})}
  }
  save(record:HistoryRecord){const copy=structuredClone(record);return this.enqueue(this.id(copy.state.id),()=>this.write(copy))}
  private async read(id:unknown):Promise<HistoryRecord>{
    const record=JSON.parse(await readFile(this.path(id),'utf8')) as HistoryRecord
    if(record.schema!==1||record.state?.id!==id||!Array.isArray(record.state.results)||!Array.isArray(record.approved)||!['quick','collection'].includes(record.kind))throw new Error('Invalid or unsupported history record')
    return record
  }
  async load(value:unknown){const id=this.id(value);await this.pending.get(id);return this.read(id)}
  async list():Promise<HistorySummary[]>{
    await mkdir(this.root,{recursive:true})
    const files=await readdir(this.root)
    const rows:HistorySummary[]=[]
    for(const file of files){if(!file.endsWith('.json')||!uuid.test(file.slice(0,-5)))continue
      const id=file.slice(0,-5)
      try{const record=await this.load(id);rows.push(summarizeHistory(record,(await stat(this.path(id))).size))}catch(error){console.warn('Unable to read history entry',id,error)}
    }
    return rows.sort((a,b)=>b.createdAt-a.createdAt)
  }
  async recover(){
    for(const row of await this.list()){if(row.status!=='running')continue
      const record=await this.load(row.id)
      record.state.status='cancelled';record.state.finishedAt=Date.now();record.state.error='Application closed before this run completed.'
      await this.save(record)
    }
  }
  approve(value:unknown,keys:unknown){
    const id=this.id(value)
    if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string'))throw new Error('Invalid approvals')
    return this.enqueue(id,async()=>{const record=await this.read(id);if(record.kind!=='collection'||record.state.status==='running')throw new Error('Approvals require a finished collection run')
      const allowed=new Set(record.state.results.filter(r=>r.comparison).map(resultKey))
      record.approved=[...new Set<string>(keys.filter(k=>allowed.has(k)))];await this.write(record);return record.approved
    })
  }
  review(value:unknown,keys:unknown){
    const id=this.id(value)
    if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string'))throw new Error('Invalid review selections')
    return this.enqueue(id,async()=>{const record=await this.read(id);if(record.state.status==='running')throw new Error('Review requires a finished run')
      const allowed=new Set(record.state.results.filter(r=>r.comparison).map(resultKey))
      record.reviewed=[...new Set<string>(keys.filter(k=>allowed.has(k)))];await this.write(record);return record.reviewed
    })
  }
  decide(value:unknown,key:unknown,decision:unknown){
    const id=this.id(value)
    if(typeof key!=='string'||typeof decision!=='string'||!['expected','unexpected','clear'].includes(decision))throw new Error('Invalid review decision')
    return this.enqueue(id,async()=>{const record=await this.read(id)
      if(record.state.status==='running')throw new Error('Review requires a finished run')
      if(!record.state.results.some(r=>r.comparison&&r.referenceId&&r.targetId&&resultKey(r)===key))throw new Error('Comparison is unavailable')
      const next=applyReviewDecision({approved:record.approved,reviewed:record.reviewed??[]},key,decision as ReviewDecision)
      Object.assign(record,next);await this.write(record);return next
    })
  }
  remove(value:unknown){const id=this.id(value);return this.enqueue(id,async()=>{const record=await this.read(id);if(record.state.status==='running')throw new Error('Cannot delete an active run');await rm(this.path(id))})}
}
