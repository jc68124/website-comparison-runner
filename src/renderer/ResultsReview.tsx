import {authVariantLabel} from '../../packages/core/src/auth'
import {useMemo,useState} from 'react'
import {browserPairLabel,resultBrowserLabel,type RunState,type CaseResult} from '../../packages/core/src/profiles'
import {reviewItems,filterReview,nextUnreviewed,resultStatus,resultStatusLabels,type ReviewFilter,type ReviewSort,type ReviewDecision,type ResultStatus} from '../../packages/core/src/review'
import {DetailButton,NavigationIndicator} from './NavigationWarnings'

const filters:{value:ReviewFilter;label:string}[]=[{value:'all',label:'All results'},{value:'unreviewed',label:'Needs review'},{value:'expected',label:'Expected'},{value:'unexpected',label:'Unexpected'},{value:'unchanged',label:'Unchanged'},{value:'changed',label:'All changes'},{value:'visual',label:'Visual changes'},{value:'dom',label:'DOM changes'},{value:'warnings',label:'Navigation warnings'},{value:'redirects',label:'Redirects / URL changes'},{value:'http',label:'HTTP status warnings'},{value:'errors',label:'Capture errors'},{value:'authenticated',label:'With auth'},{value:'anonymous',label:'Without auth'}]
type Preferences={runId:string;filter:ReviewFilter;sort:ReviewSort;query:string;browser:string;selected:number[];reuse:boolean;limit:number;selecting:boolean}
const defaults=(runId:string):Preferences=>({runId,filter:'all',sort:'original',query:'',browser:'all',selected:[],reuse:false,limit:100,selecting:false})
export function useResultsReview(state:RunState|null|undefined,approved:string[],reviewed:string[]){
 const id=state?.id??''
 const [saved,setSaved]=useState(()=>defaults(id))
 const preferences=saved.runId===id?saved:defaults(id)
 function update(patch:Partial<Preferences>){setSaved(p=>({...(p.runId===id?p:defaults(id)),...patch}))}
 const items=useMemo(()=>reviewItems(state?.results??[],approved,reviewed),[state?.results,approved,reviewed])
 const visible=filterReview(items,preferences.filter,preferences.sort,preferences.query,preferences.browser)
 // Review walks the complete run in the selected sort order, not just the
 // current filter: marking a decision must not remove the current queue anchor.
 const queue=filterReview(items,'all',preferences.sort,'','all')
 const selected=new Set(preferences.selected.filter(i=>i>=0&&i<items.length))
 const count=(filter:ReviewFilter)=>filterReview(items,filter,'original','','all').length
 function select(indices:number[],checked:boolean){const next=new Set(selected);for(const index of indices){if(checked)next.add(index);else next.delete(index)}update({selected:[...next]})}
 return {items,visible,preferences,selected,count,update,select,next:(after?:number)=>nextUnreviewed(queue,after)}
}
type ReviewModel=ReturnType<typeof useResultsReview>
interface ReviewActions {disabled:boolean;canReview:boolean;onInspect:(row:CaseResult)=>void;onDecision:(row:CaseResult,decision:ReviewDecision)=>Promise<boolean>;onReturn:()=>void;onRerun:(indices:number[],reuse:boolean)=>void}
const statusColors:Record<ResultStatus,string>={expected:'text-emerald-300',unexpected:'text-rose-300','needs-review':'text-amber-200',unchanged:'text-emerald-300',error:'text-rose-300',incomplete:'text-zinc-400'}
export function ReviewInspectorActions({model,row,actions}:{model:ReviewModel;row:CaseResult;actions:ReviewActions}){
 const item=model.items.find(i=>i.row===row)||(row.referenceId&&row.targetId?model.items.find(i=>i.row.referenceId===row.referenceId&&i.row.targetId===row.targetId):undefined)
 if(!item)return null
 const next=model.next(item.index),status=resultStatus(item),remaining=model.count('unreviewed')
 async function decide(decision:ReviewDecision){
  if(!await actions.onDecision(row,decision))return
  if(decision==='clear')return
  if(next)actions.onInspect(next.row);else actions.onReturn()
 }
 return <div className="review-decision-bar">
 {(row.authMode||row.referenceAuthentication||row.targetAuthentication)&&<span className="text-xs text-indigo-200" title={['Reference: '+(row.referenceAuthentication?row.referenceAuthentication.id+' · revision '+row.referenceAuthentication.revision:'No saved session'),'Target: '+(row.targetAuthentication?row.targetAuthentication.id+' · revision '+row.targetAuthentication.revision:'No saved session')].join('\n')}>{authVariantLabel(row.authMode??'authenticated')}</span>}<span className={'text-xs font-medium '+statusColors[status]}>{resultStatusLabels[status]}</span>
 <span className="text-xs text-zinc-400">{remaining} remaining</span>
 <button type="button" className="btn btn-expected" disabled={actions.disabled||!actions.canReview} onClick={()=>void decide('expected')}>Mark expected</button>
 <button type="button" className="btn btn-danger" disabled={actions.disabled||!actions.canReview} onClick={()=>void decide('unexpected')}>Mark unexpected</button>
 <button type="button" className="btn btn-outline btn-small" disabled={actions.disabled||!next} onClick={()=>next&&actions.onInspect(next.row)}>Skip</button>
 {(item.expected||item.reviewed)&&<button type="button" className="btn btn-plain btn-small" disabled={actions.disabled||!actions.canReview} onClick={()=>void decide('clear')}>Clear decision</button>}
 </div>
}
export function ResultsReview({model,state,actions,onExport,canExport=true}:{model:ReviewModel;state:RunState;actions:ReviewActions;onExport?:()=>void;canExport?:boolean}){
 const {items,visible,preferences:p,selected,count,update,select}=model
 const shown=visible.slice(0,p.limit),pairs=[...new Set(items.map(i=>browserPairLabel(i.row.referenceBrowser,i.row.targetBrowser)))].sort()
 const ready=actions.canReview&&!actions.disabled
 const run=(indices:number[])=>{if(indices.length)actions.onRerun(indices,p.reuse)}
 const indicesFor=(filter:ReviewFilter)=>filterReview(items,filter,'original','','all').map(i=>i.index)
 const next=model.next()
 const remaining=count('unreviewed'),unexpected=count('unexpected')
 return <div className="space-y-2">
 {items.some(i=>i.row.comparison&&!i.row.comparison.domCaptureVersion)&&<p className="text-xs text-amber-200">Legacy DOM evidence: recapture both pages to check every attribute.</p>}
 <div className="review-toolbar">
 <button type="button" className="btn btn-primary" disabled={!ready||!next} onClick={()=>next&&actions.onInspect(next.row)}>Start reviewing{remaining?' ('+remaining+')':''}</button>
 {state.status!=='running'&&!remaining&&items.length>0&&<span className="text-xs text-emerald-300">Review complete</span>}
 {unexpected>0&&<button type="button" className="detail-link text-rose-300" onClick={()=>update({filter:'unexpected',limit:100})}>{unexpected} unexpected</button>}
 <div className="review-toolbar-spacer"/>
 <button type="button" className="btn btn-outline btn-small" aria-expanded={p.selecting} disabled={!ready} onClick={()=>update({selecting:!p.selecting,selected:[]})}>{p.selecting?'Done selecting':'Rerun…'}</button>
 {onExport&&<button type="button" className="btn btn-outline btn-small" disabled={actions.disabled||!canExport} onClick={onExport}>Export HTML</button>}
 </div>
 <div className="review-filterbar">
 <input aria-label="Search results" placeholder="Search URLs…" value={p.query} onChange={e=>update({query:e.target.value,limit:100})}/>
 <select aria-label="Result filter" value={p.filter} onChange={e=>update({filter:e.target.value as ReviewFilter,limit:100})}>{filters.map(f=><option key={f.value} value={f.value}>{f.label} ({count(f.value)})</option>)}</select>
 {pairs.length>1&&<select aria-label="Result browser" value={p.browser} onChange={e=>update({browser:e.target.value,limit:100})}><option value="all">All browsers</option>{pairs.map(pair=><option key={pair}>{pair}</option>)}</select>}
 <select aria-label="Sort results" value={p.sort} onChange={e=>update({sort:e.target.value as ReviewSort,limit:100})}><option value="original">Run order</option><option value="visual">Visual difference ↓</option><option value="dom">DOM changes ↓</option><option value="page">Reference page</option></select>
 {(p.filter!=='all'||p.query||p.browser!=='all'||p.sort!=='original')&&<button type="button" className="btn btn-plain btn-small" onClick={()=>update({filter:'all',query:'',browser:'all',sort:'original',limit:100})}>Clear</button>}
 </div>
 {state.sourceRunId&&<p className="text-xs text-zinc-400" title={'Source run: '+state.sourceRunId}>Selective rerun · {state.reusedReference?'Original reference reused':'Fresh captures'}</p>}
 {p.selecting&&<div className="review-toolbar rounded border border-white/10 p-2">
 <label className="text-xs whitespace-nowrap"><input type="checkbox" aria-label="Select all filtered comparisons" checked={visible.length>0&&visible.every(i=>selected.has(i.index))} disabled={!ready||!visible.length} onChange={e=>select(visible.map(i=>i.index),e.target.checked)}/> All filtered</label>
 <button type="button" className="btn btn-primary btn-small" disabled={!ready||!selected.size} onClick={()=>run([...selected])}>Rerun selected ({selected.size})</button>
 <button type="button" className="btn btn-outline btn-small" disabled={!ready||!count('unexpected')} onClick={()=>run(indicesFor('unexpected'))}>Unexpected</button>
 <button type="button" className="btn btn-outline btn-small" disabled={!ready||!count('changed')} onClick={()=>run(indicesFor('changed'))}>Changed</button>
 <button type="button" className="btn btn-outline btn-small" disabled={!ready||!count('warnings')} onClick={()=>run(indicesFor('warnings'))}>Warnings</button>
 <button type="button" className="btn btn-outline btn-small" disabled={!ready||!count('errors')} onClick={()=>run(indicesFor('errors'))}>Failed</button>
 <label className="text-xs whitespace-nowrap"><input type="checkbox" checked={p.reuse} disabled={!ready} onChange={e=>update({reuse:e.target.checked})}/> Reuse original reference</label>
 <p className="basis-full text-xs text-zinc-400">Category buttons rerun all matching rows. Original evidence is retained. {p.reuse?'Only targets are recaptured.':'Both sides are recaptured.'}</p>
 </div>}
 <div className="rounded-md border border-white/10"><table className="data-table review-table text-sm"><colgroup>{p.selecting&&<col className="w-8"/>}<col/><col/><col className="review-browser-col"/><col className="review-visual-col"/><col className="review-dom-col"/><col className="review-status-col"/><col className="review-action-col"/></colgroup><thead><tr>{p.selecting&&<th aria-label="Select"/>}<th>Reference page</th><th>Target</th><th>{state.browserMatrixEnabled?'Browser pair':'Browser'}</th><th>Visual</th><th>DOM</th><th>Status</th><th aria-label="Actions"/></tr></thead><tbody>{shown.map(item=>{
 const r=item.row,c=r.comparison,status=resultStatus(item),inspectable=!!(c&&r.referenceId&&r.targetId)
 return <tr key={item.index} data-comparison-row={item.index}>{p.selecting&&<td><input type="checkbox" aria-label={'Select comparison '+(item.index+1)} checked={selected.has(item.index)} disabled={!ready} onChange={e=>select([item.index],e.target.checked)}/></td>}
 <td className="break-all">{r.label}{(r.authMode||r.referenceAuthentication||r.targetAuthentication)&&<div className={'text-xs '+(r.authMode==='anonymous'?'text-zinc-400':'text-indigo-200')} title={['Reference: '+(r.referenceAuthentication?r.referenceAuthentication.id+' · revision '+r.referenceAuthentication.revision:'No saved session'),'Target: '+(r.targetAuthentication?r.targetAuthentication.id+' · revision '+r.targetAuthentication.revision:'No saved session')].join('\n')}>{authVariantLabel(r.authMode??'authenticated')}</div>}<NavigationIndicator issues={c?.navigationWarnings?.reference} side="Reference"/></td>
 <td className="break-all">{r.target}<NavigationIndicator issues={c?.navigationWarnings?.target} side="Target"/></td>
 <td className="text-xs">{resultBrowserLabel(r.referenceBrowser,r.targetBrowser,state.browserMatrixEnabled)}</td>
 <td data-visual className={'tabular-nums '+(c?(c.visual.changedPixels?'text-amber-200':'text-emerald-300'):'text-zinc-400')}>{c?(c.visual.ratio*100).toFixed(3)+'%':'—'}</td>
 <td data-dom className={'tabular-nums '+(c?(c.dom.length?'text-amber-200':'text-emerald-300'):'text-zinc-400')}>{c?.dom.length??'—'}</td>
 <td data-status className={'text-xs font-medium '+statusColors[status]}>{resultStatusLabels[status]}</td>
 <td>{inspectable?<button type="button" className="btn btn-outline btn-small" disabled={actions.disabled} onClick={()=>actions.onInspect(r)}>Inspect</button>:r.error?<DetailButton title="Capture error" label="Details" tone="error"><p className="break-all whitespace-pre-wrap">{r.error}</p></DetailButton>:null}</td></tr>
 })}{!shown.length&&<tr><td colSpan={p.selecting?8:7} className="text-zinc-400">{items.length?'No matching comparisons.':'No comparison results yet.'}</td></tr>}</tbody></table></div>
 <div className="flex items-center justify-between gap-2 text-xs text-zinc-400"><span>{visible.length!==items.length||shown.length<visible.length?'Showing '+shown.length+' of '+visible.length+' matching results':''}</span>{visible.length>shown.length&&<button className="btn btn-outline btn-small" onClick={()=>update({limit:p.limit+100})}>Show more</button>}</div>
 </div>
}
