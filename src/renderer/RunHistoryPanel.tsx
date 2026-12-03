import {useEffect,useRef,useState} from 'react'
import {hasNavigationWarnings} from '../../packages/core/src/navigation'
import {NavigationIndicator} from './NavigationWarnings'
import {HistoryPanel} from './HistoryPanel'
import {ComparisonInspector} from './ComparisonInspector'
import {ResultsWorkspace,WorkspaceProgress} from './ResultsWorkspace'
import {browserLabels,browsersReady,type BrowserId} from '../../packages/core/src/browsers'
import {runStatusLabels} from '../../packages/core/src/presentation'
import {resultBrowserLabel,browserPairLabel,resultKey,planProfile,type Profile,type CaseResult} from '../../packages/core/src/profiles'
import type {HistoryRecord,HistorySummary} from '../../packages/core/src/history'
import type {CaptureResult,ComparisonResult} from '../../packages/core/src/index'
import {useBrowserInventory} from './BrowserInventory'
type Filter='all'|'quick'|'collection'|'snapshots'
const date=(ms:number)=>new Date(ms).toLocaleString()
function duration(row:HistorySummary){if(row.finishedAt===undefined)return '—';const s=Math.max(0,Math.round((row.finishedAt-row.createdAt)/1000));return Math.floor(s/60)+'m '+String(s%60).padStart(2,'0')+'s'}
const errorText=(error:unknown)=>error instanceof Error?error.message:String(error)
export function RunHistoryPanel({onCollectionRerun}:{onCollectionRerun:(profile:Profile,concurrency:number)=>void}){
  const inventory=useBrowserInventory()
  const [filter,setFilter]=useState<Filter>('all'),[query,setQuery]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('')
  const [entries,setEntries]=useState<HistorySummary[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const [opened,setOpened]=useState<HistoryRecord>(),[working,setWorking]=useState(false),[workspace,setWorkspace]=useState(false)
  const [inspection,setInspection]=useState<{reference:CaptureResult;target:CaptureResult;result:ComparisonResult}>()
  const [selected,setSelected]=useState<CaseResult>(),[pairFilter,setPairFilter]=useState('all')
  const [showSettings,setShowSettings]=useState(false)
  const [limit,setLimit]=useState(50)
  const mounted=useRef(true)
  async function refresh(){setLoading(true);try{const list=await window.desktop.listHistory();if(mounted.current)setEntries(list)}catch(e){if(mounted.current)setError(errorText(e))}finally{if(mounted.current)setLoading(false)}}
  useEffect(()=>{mounted.current=true;void refresh();return()=>{mounted.current=false}},[])
  const filtered=entries.filter(row=>(filter==='all'||row.kind===filter)&&(!query.trim()||row.searchText.includes(query.trim().toLowerCase()))&&(!from||row.createdAt>=new Date(from+'T00:00:00').getTime())&&(!to||row.createdAt<=new Date(to+'T23:59:59.999').getTime()))
  async function inspect(row:CaseResult,record:HistoryRecord){if(!row.referenceId||!row.targetId||!row.comparison)return;setWorking(true);setError('');setSelected(row);setInspection(undefined)
    try{const [reference,target,rendered]=await Promise.all([window.desktop.loadCapture(row.referenceId),window.desktop.loadCapture(row.targetId),window.desktop.compare(row.referenceId,row.targetId,record.state.tolerance??record.quick?.tolerance??0)])
      // Keep the original measured counts and DOM differences. Regenerate only the display images from immutable captures.
      const result={...row.comparison,navigationWarnings:row.comparison.navigationWarnings??rendered.navigationWarnings,visual:{...row.comparison.visual,diff:rendered.visual.diff,mask:rendered.visual.mask}}
      setInspection({reference,target,result})
    }catch(e){setError(errorText(e))}finally{setWorking(false)}
  }
  async function open(id:string){setWorking(true);setError('');setOpened(undefined);setSelected(undefined);setInspection(undefined);setPairFilter('all');setShowSettings(false);setWorkspace(true)
    try{const record=await window.desktop.loadHistory(id);setOpened(record);if(record.kind==='quick'&&record.state.results[0]?.comparison&&record.state.status!=='running')await inspect(record.state.results[0],record)}catch(e){setError(errorText(e))}finally{setWorking(false)}
  }
  async function remove(row:HistorySummary){if(!window.confirm('Delete this history entry? Individual snapshots will be kept.'))return;setWorking(true);setError('');try{await window.desktop.deleteHistory(row.id);await refresh()}catch(e){setError(errorText(e))}finally{setWorking(false)}}
  async function approve(row:CaseResult,checked:boolean){if(!opened)return;setWorking(true);setError('');try{const key=resultKey(row),keys=checked?[...opened.approved,key]:opened.approved.filter(k=>k!==key);const approved=await window.desktop.approveHistory(opened.state.id,keys);setOpened({...opened,approved});await refresh()}catch(e){setError(errorText(e))}finally{setWorking(false)}}
  async function rerun(){if(!opened)return;setError('')
    if(opened.profile){try{const cases=planProfile(opened.profile);if(!browsersReady(inventory,cases.flatMap(c=>[c.reference.browser??'chromium',...c.targets.map(t=>t.browser??'chromium')])))throw new Error('A saved browser is unavailable. Check Settings → Browsers.');onCollectionRerun(structuredClone(opened.profile),opened.parallelPages??4)}catch(e){setError(errorText(e))}return}
    if(!opened.quick)return
    setWorking(true)
    try{if(!browsersReady(inventory,[opened.quick.reference.browser??'chromium',opened.quick.target.browser??'chromium']))throw new Error('A saved browser is unavailable. Check Settings → Browsers.');await window.desktop.quickRun(opened.quick);await refresh();setWorkspace(false);setOpened(undefined);setInspection(undefined)}
    catch(e){setError(errorText(e));await refresh()}finally{setWorking(false)}
  }
  const matrix=opened?.state.browserMatrixEnabled??false
  const pairs=[...new Set(opened?.state.results.map(r=>browserPairLabel(r.referenceBrowser,r.targetBrowser))??[])]
  const rows=opened?.state.results.filter(r=>!matrix||pairFilter==='all'||browserPairLabel(r.referenceBrowser,r.targetBrowser)===pairFilter)??[]
  return <section className="card p-2.5 space-y-2">
    <div className="flex items-center justify-between"><h1 className="text-base font-semibold">History</h1><button className="btn btn-outline btn-small" disabled={loading||working} onClick={()=>void refresh()}>Refresh</button></div>
    <div className="flex flex-wrap gap-2" aria-label="History type">{([{id:'all',label:'All runs'},{id:'quick',label:'Quick comparisons'},{id:'collection',label:'Collection runs'},{id:'snapshots',label:'Snapshots'}] as {id:Filter;label:string}[]).map(tab=><button key={tab.id} className="btn btn-outline btn-small" aria-pressed={filter===tab.id} onClick={()=>{setFilter(tab.id);setLimit(50);setError('')}}>{tab.label}</button>)}</div>
    {filter==='snapshots'?<HistoryPanel/>:<>
      <div className="flex flex-wrap gap-2 items-end"><label className="field-label flex-1 min-w-48">Search<input placeholder="Collection name or URL" value={query} onChange={e=>{setQuery(e.target.value);setLimit(50)}}/></label><label className="field-label">From<input type="date" value={from} onChange={e=>{setFrom(e.target.value);setLimit(50)}}/></label><label className="field-label">To<input type="date" value={to} onChange={e=>{setTo(e.target.value);setLimit(50)}}/></label><button className="btn btn-outline btn-small" onClick={()=>{setQuery('');setFrom('');setTo('');setLimit(50)}}>Clear filters</button></div>
      {error&&!workspace&&<p className="alert-error" role="alert">{error}</p>}
      <div className="rounded-md border border-white/10"><table className="data-table text-sm"><thead><tr><th>Date</th><th>Name / URL</th><th>Type</th><th>Browser</th><th>Status</th><th>Results</th><th>Duration</th><th>Actions</th></tr></thead><tbody>
      {filtered.slice(0,limit).map(row=><tr key={row.id}><td className="text-xs whitespace-nowrap">{date(row.createdAt)}</td><td className="break-all"><button className="text-left text-indigo-200 hover:underline" disabled={working} onClick={()=>void open(row.id)}>{row.name}</button></td><td>{row.kind==='quick'?'Quick':'Collection'}</td><td className="text-xs">{row.browserMatrixEnabled?'Browser matrix':row.browserLabels.map(id=>browserLabels[id as BrowserId]??id).join(' / ')||'—'}</td><td>{runStatusLabels[row.status]}</td><td className="text-xs"><div>{row.completed}/{row.total} compared</div><span className={row.changed||row.navigationWarnings?'text-amber-200':'text-emerald-300'}>{row.changed} changed</span>{row.navigationWarnings>0&&<div className="text-amber-200">{row.navigationWarnings} navigation warnings</div>}{row.errors>0&&<div className="text-rose-300">{row.errors} errors</div>}{row.approved>0&&<div>{row.approved} expected</div>}</td><td className="text-xs whitespace-nowrap">{duration(row)}</td><td><div className="flex gap-1"><button className="btn btn-outline btn-small" disabled={working} onClick={()=>void open(row.id)}>View</button><button className="btn btn-plain btn-small" disabled={working||row.status==='running'} onClick={()=>void remove(row)}>Delete</button></div></td></tr>)}
      {!filtered.length&&<tr><td colSpan={8} className="text-zinc-400">{loading?'Loading history…':entries.length?'No matching runs.':'No saved runs yet. New comparisons and collections will appear here automatically.'}</td></tr>}</tbody></table></div>
      <div className="flex justify-between items-center text-xs text-zinc-400"><span>Showing {Math.min(limit,filtered.length)} of {filtered.length} runs · {(entries.reduce((n,r)=>n+r.bytes,0)/1048576).toFixed(2)} MB run records (snapshots excluded)</span>{filtered.length>limit&&<button className="btn btn-outline btn-small" onClick={()=>setLimit(n=>n+50)}>Show more</button>}</div>
    </>}
    {workspace&&<ResultsWorkspace title={opened?.name??'Historical results'} backLabel="Back to history" busy={working} onBack={()=>{setWorkspace(false);setOpened(undefined);setInspection(undefined);setSelected(undefined);setError('');void refresh()}}>
      {working&&!opened?<WorkspaceProgress stage="Loading saved run…"/>:opened?<><div className="inspector-toolbar flex flex-wrap items-center gap-2"><span className="text-xs text-zinc-400">{date(opened.createdAt)} · {runStatusLabels[opened.state.status]} · {Math.round((opened.state.tolerance??0)*100)}% tolerance</span>{inspection&&<button className="btn btn-outline btn-small" disabled={working} onClick={()=>{setInspection(undefined);setSelected(undefined)}}>All results</button>}<button className="btn btn-outline btn-small" disabled={working} onClick={()=>{setShowSettings(v=>!v);setInspection(undefined);setSelected(undefined)}}>{showSettings?'Hide settings':'Original settings'}</button><button className="btn btn-outline btn-small" disabled={working||opened.state.status==='running'} onClick={()=>void rerun()}>{opened.kind==='collection'?'Load original collection':'Run again'}</button><button className="btn btn-outline btn-small" disabled={working||opened.state.status==='running'} onClick={async()=>{try{await window.desktop.exportHistory(opened.state.id)}catch(e){setError(errorText(e))}}}>Export HTML</button></div>
      {error&&<p className="alert-error m-2" role="alert">{error}</p>}
      {working&&selected?<WorkspaceProgress stage="Opening saved comparison…"/>:inspection?<ComparisonInspector reference={inspection.reference} target={inspection.target} result={inspection.result}/>:<div className="result-scroll p-2.5 space-y-2">
      {showSettings&&<details open className="options"><summary>Original configuration · App version {opened.applicationVersion}</summary><pre className="text-xs whitespace-pre-wrap break-all">{JSON.stringify(opened.quick??opened.profile,null,2)}</pre></details>}
      {opened.state.error&&<p className="alert-warning">{opened.state.error}</p>}
      {matrix&&pairs.length>1&&<div className="flex flex-wrap gap-2">{['all',...pairs].map(pair=><button key={pair} className="btn btn-outline btn-small" aria-pressed={pairFilter===pair} onClick={()=>setPairFilter(pair)}>{pair==='all'?'All browser pairs':pair}</button>)}</div>}
      <table className="data-table text-sm"><thead><tr><th>Reference page</th><th>Target</th><th>{matrix?'Browser pair':'Browser'}</th><th>Visual difference</th><th>DOM</th><th>Review</th></tr></thead><tbody>{rows.map((row,i)=><tr key={i}><td className="break-all">{row.label}<NavigationIndicator issues={row.comparison?.navigationWarnings?.reference}/></td><td className="break-all">{row.target}<NavigationIndicator issues={row.comparison?.navigationWarnings?.target}/></td><td className="text-xs">{resultBrowserLabel(row.referenceBrowser,row.targetBrowser,matrix)}</td><td className={row.error?'text-rose-300':hasNavigationWarnings(row.comparison)||row.comparison?.visual.changedPixels?'text-amber-200':'text-emerald-300'}>{row.error??(row.comparison?(row.comparison.visual.ratio*100).toFixed(3)+'%':'—')}</td><td>{row.comparison?.dom.length??'—'}</td><td>{row.comparison&&<div className="flex items-center gap-2"><button className="btn btn-outline btn-small" disabled={working} onClick={()=>void inspect(row,opened)}>Inspect</button>{opened.kind==='collection'&&<label className="whitespace-nowrap"><input type="checkbox" checked={opened.approved.includes(resultKey(row))} disabled={working||opened.state.status==='running'} onChange={e=>void approve(row,e.target.checked)}/> Expected</label>}</div>}</td></tr>)}{!rows.length&&<tr><td colSpan={6}>No completed comparisons.</td></tr>}</tbody></table></div>}</>:<div className="result-scroll p-2"><p className="alert-error">{error||'Could not load run.'}</p></div>}
    </ResultsWorkspace>}
  </section>
}
