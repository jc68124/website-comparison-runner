import {useMemo,useState} from 'react'
import {browserPairLabel,resultBrowserLabel,type RunState,type CaseResult} from '../../packages/core/src/profiles'
import {reviewItems,filterReview,nextUnreviewed,type ReviewFilter,type ReviewSort,type ReviewItem} from '../../packages/core/src/review'
import {NavigationIndicator} from './NavigationWarnings'

const filters:{value:ReviewFilter;label:string}[]=[{value:'all',label:'All results'},{value:'changed',label:'Changed'},{value:'visual',label:'Visual changes'},{value:'dom',label:'DOM changes'},{value:'warnings',label:'Navigation warnings'},{value:'redirects',label:'Redirects / URL changes'},{value:'http',label:'HTTP status warnings'},{value:'errors',label:'Capture errors'},{value:'unreviewed',label:'Unreviewed'},{value:'reviewed',label:'Reviewed'},{value:'expected',label:'Expected'},{value:'unchanged',label:'Unchanged'}]
type Preferences={runId:string;filter:ReviewFilter;sort:ReviewSort;query:string;browser:string;selected:number[];reuse:boolean;limit:number}
const defaults=(runId:string):Preferences=>({runId,filter:'all',sort:'original',query:'',browser:'all',selected:[],reuse:false,limit:100})
export function useResultsReview(state:RunState|null|undefined,approved:string[],reviewed:string[]){
  const id=state?.id??''
  const [saved,setSaved]=useState(()=>defaults(id))
  const preferences=saved.runId===id?saved:defaults(id)
  function update(patch:Partial<Preferences>){setSaved(p=>({...(p.runId===id?p:defaults(id)),...patch}))}
  const items=useMemo(()=>reviewItems(state?.results??[],approved,reviewed),[state?.results,approved,reviewed])
  const visible=filterReview(items,preferences.filter,preferences.sort,preferences.query,preferences.browser)
  const selected=new Set(preferences.selected.filter(i=>i>=0&&i<items.length))
  const count=(filter:ReviewFilter)=>filterReview(items,filter,'original','','all').length
  function select(indices:number[],checked:boolean){
    const next=new Set(selected)
    for(const index of indices){if(checked)next.add(index);else next.delete(index)}
    update({selected:[...next]})
  }
  return {items,visible,preferences,selected,count,update,select,next:(after?:number)=>nextUnreviewed(visible,after)}
}
type ReviewModel=ReturnType<typeof useResultsReview>
interface ReviewActions {disabled:boolean;canReview:boolean;canApprove:boolean;onInspect:(row:CaseResult)=>void;onReviewed:(row:CaseResult,checked:boolean)=>void;onExpected:(row:CaseResult,checked:boolean)=>void;onRerun:(indices:number[],reuse:boolean)=>void}
function ReviewChecks({item,actions}:{item:ReviewItem;actions:ReviewActions}){
  if(!item.row.comparison)return null
  return <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
    <label className="whitespace-nowrap"><input type="checkbox" checked={item.reviewed} disabled={actions.disabled||!actions.canReview} onChange={e=>actions.onReviewed(item.row,e.target.checked)}/> Reviewed</label>
    {actions.canApprove&&<label className="whitespace-nowrap"><input type="checkbox" checked={item.expected} disabled={actions.disabled||!actions.canReview} onChange={e=>actions.onExpected(item.row,e.target.checked)}/> Expected</label>}
  </div>
}
export function ReviewInspectorActions({model,row,actions}:{model:ReviewModel;row:CaseResult;actions:ReviewActions}){
  const item=model.items.find(i=>i.row===row)||(row.referenceId&&row.targetId?model.items.find(i=>i.row.referenceId===row.referenceId&&i.row.targetId===row.targetId):undefined)
  if(!item)return null
  const next=model.next(item.index)
  return <div className="flex flex-wrap items-center gap-3"><ReviewChecks item={item} actions={actions}/><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={model.preferences.reuse} disabled={actions.disabled||!actions.canReview} onChange={e=>model.update({reuse:e.target.checked})}/> Reuse reference</label><button className="btn btn-outline btn-small" disabled={actions.disabled||!next} onClick={()=>next&&actions.onInspect(next.row)}>Next unreviewed</button><button className="btn btn-outline btn-small" disabled={actions.disabled||!actions.canReview} onClick={()=>actions.onRerun([item.index],model.preferences.reuse)}>Rerun comparison</button></div>
}
export function ResultsReview({model,state,actions}:{model:ReviewModel;state:RunState;actions:ReviewActions}){
  const {items,visible,preferences:p,selected,count,update,select}=model
  const shown=visible.slice(0,p.limit),pairs=[...new Set(items.map(i=>browserPairLabel(i.row.referenceBrowser,i.row.targetBrowser)))].sort()
  const ready=actions.canReview&&!actions.disabled
  const run=(indices:number[])=>{if(indices.length)actions.onRerun(indices,p.reuse)}
  const indicesFor=(filter:ReviewFilter)=>filterReview(items,filter,'original','','all').map(i=>i.index)
  const summaries=[{filter:'all' as const,label:'Compared',color:'text-zinc-100',n:items.length},{filter:'changed' as const,label:'Changed',color:'text-amber-200',n:count('changed')},{filter:'warnings' as const,label:'Warnings',color:'text-orange-300',n:count('warnings')},{filter:'errors' as const,label:'Capture errors',color:'text-rose-300',n:count('errors')},{filter:'unreviewed' as const,label:'Unreviewed',color:'text-indigo-200',n:count('unreviewed')},{filter:'unchanged' as const,label:'Unchanged',color:'text-emerald-300',n:count('unchanged')}]
  const next=model.next()
  return <div className="space-y-2">
    <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">{summaries.map(s=><button type="button" key={s.filter} aria-pressed={p.filter===s.filter} className={'rounded-md border p-2 text-left cursor-pointer '+(p.filter===s.filter?'border-indigo-400/60 bg-indigo-500/10':'border-white/10 bg-zinc-900 hover:bg-zinc-800')} onClick={()=>update({filter:s.filter,limit:100})}><div className={'text-lg font-semibold tabular-nums '+s.color}>{s.n.toLocaleString()}</div><div className="text-xs text-zinc-400">{s.label}</div></button>)}</div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="field-label min-w-40 flex-1">Search results<input aria-label="Search results" placeholder="URL, warning or error" value={p.query} onChange={e=>update({query:e.target.value,limit:100})}/></label>
      <label className="field-label">Result filter<select aria-label="Result filter" value={p.filter} onChange={e=>update({filter:e.target.value as ReviewFilter,limit:100})}>{filters.map(f=><option key={f.value} value={f.value}>{f.label} ({count(f.value)})</option>)}</select></label>
      {pairs.length>1&&<label className="field-label">Browser pair<select aria-label="Result browser" value={p.browser} onChange={e=>update({browser:e.target.value,limit:100})}><option value="all">All browser pairs</option>{pairs.map(pair=><option key={pair}>{pair}</option>)}</select></label>}
      <label className="field-label">Sort<select aria-label="Sort results" value={p.sort} onChange={e=>update({sort:e.target.value as ReviewSort,limit:100})}><option value="original">Run order</option><option value="visual">Largest visual difference</option><option value="dom">Most DOM changes</option><option value="page">Reference page</option></select></label>
      <button type="button" className="btn btn-outline btn-small" onClick={()=>update({filter:'all',query:'',browser:'all',sort:'original',limit:100})}>Clear filters</button>
      <button type="button" className="btn btn-outline btn-small" disabled={actions.disabled||!next} onClick={()=>next&&actions.onInspect(next.row)}>Next unreviewed</button>
    </div>
    {state.sourceRunId&&<p className="text-xs text-indigo-200 break-all">Selective rerun · {state.reusedReference?'Original reference snapshots reused':'Fresh reference and target captures'} · Source run: {state.sourceRunId}</p>}
    <div className="rounded-md border border-white/10 bg-zinc-900 p-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2"><strong className="text-xs">Rerun</strong><button className="btn btn-primary btn-small" disabled={!ready||!selected.size} onClick={()=>run([...selected])}>Rerun selected ({selected.size})</button><button className="btn btn-outline btn-small" disabled={!ready||!count('warnings')} onClick={()=>run(indicesFor('warnings'))}>Rerun warnings ({count('warnings')})</button><button className="btn btn-outline btn-small" disabled={!ready||!count('changed')} onClick={()=>run(indicesFor('changed'))}>Rerun changed ({count('changed')})</button><button className="btn btn-outline btn-small" disabled={!ready||!count('errors')} onClick={()=>run(indicesFor('errors'))}>Rerun failed ({count('errors')})</button><label className="flex items-center gap-1 text-xs ml-auto"><input type="checkbox" checked={p.reuse} disabled={!ready} onChange={e=>update({reuse:e.target.checked})}/> Reuse original reference</label></div>
      <p className="text-xs text-zinc-400">Reruns create new history records using the original settings. Category buttons include all matching results, regardless of filters. {p.reuse?'Every selected row must have a saved reference. Only targets are recaptured.':'Both sides are captured again.'}</p>
      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400"><label><input type="checkbox" aria-label="Select all filtered comparisons" checked={visible.length>0&&visible.every(i=>selected.has(i.index))} disabled={!ready||!visible.length} onChange={e=>select(visible.map(i=>i.index),e.target.checked)}/> Select all filtered</label><span>{selected.size} selected across filters</span>{selected.size>0&&<button className="btn btn-plain btn-small" onClick={()=>update({selected:[]})}>Clear selection</button>}</div>
    </div>
    <div className="rounded-md border border-white/10"><table className="data-table text-sm"><thead><tr><th className="w-9">Select</th><th>Reference page</th><th>Target</th><th>{state.browserMatrixEnabled?'Browser pair':'Browser'}</th><th>Visual difference</th><th>DOM</th><th>Review / actions</th></tr></thead><tbody>{shown.map(item=>{
      const r=item.row,c=r.comparison
      return <tr key={item.index}><td><input type="checkbox" aria-label={'Select comparison '+(item.index+1)} checked={selected.has(item.index)} disabled={!ready} onChange={e=>select([item.index],e.target.checked)}/></td><td className="break-all">{r.label}{r.referenceAuthentication&&<div className="text-xs text-indigo-200" title={r.referenceAuthentication.id}>Authenticated · rev {r.referenceAuthentication.revision}</div>}<NavigationIndicator issues={c?.navigationWarnings?.reference}/></td><td className="break-all">{r.target}{r.targetAuthentication&&<div className="text-xs text-indigo-200" title={r.targetAuthentication.id}>Authenticated · rev {r.targetAuthentication.revision}</div>}<NavigationIndicator issues={c?.navigationWarnings?.target}/></td><td className="text-xs">{resultBrowserLabel(r.referenceBrowser,r.targetBrowser,state.browserMatrixEnabled)}</td><td className={'break-all '+(item.error?'text-rose-300':item.changed||item.warning?'text-amber-200':'text-emerald-300')}>{r.error??(c?(c.visual.ratio*100).toFixed(3)+'%':'—')}</td><td>{c?.dom.length??'—'}</td><td><div className="flex flex-wrap gap-1 items-center text-xs">{item.error?<span className="text-rose-300">Capture error</span>:item.warning?<span className="text-amber-200">Navigation warning</span>:item.changed?<span className="text-amber-200">Changed</span>:item.unchanged?<span className="text-emerald-300">Unchanged</span>:<span>Incomplete</span>}{item.expected&&<span className="text-indigo-200">· Expected</span>}{item.reviewed&&<span className="text-zinc-300">· Reviewed</span>}</div><div className="flex flex-wrap items-center gap-1 mt-1">{c&&r.referenceId&&r.targetId&&<button className="btn btn-outline btn-small" disabled={actions.disabled} onClick={()=>actions.onInspect(r)}>Inspect</button>}<button className="btn btn-plain btn-small" disabled={!ready} onClick={()=>run([item.index])}>Rerun</button></div><ReviewChecks item={item} actions={actions}/></td></tr>
    })}{!shown.length&&<tr><td colSpan={7} className="text-zinc-400">{items.length?'No matching comparisons.':'No completed comparisons yet.'}</td></tr>}</tbody></table></div>
    <div className="flex items-center justify-between gap-2 text-xs text-zinc-400"><span>Showing {shown.length} of {visible.length} matching · {items.length} total</span>{visible.length>shown.length&&<button className="btn btn-outline btn-small" onClick={()=>update({limit:p.limit+100})}>Show more</button>}</div>
  </div>
}
