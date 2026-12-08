import {hasNavigationWarnings} from '../../packages/core/src/navigation'
import {useEffect,useState} from 'react'
import type {RunState} from '../../packages/core/src/profiles'
import {ProgressBar} from './ProgressBar'
import {runStatusLabels} from '../../packages/core/src/presentation'
export function CollectionProgress({state,onCancel}:{state:RunState;onCancel:()=>void}){
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{if(state.status!=='running')return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[state.status])
  const elapsed=state.startedAt===undefined?undefined:Math.max(0,Math.floor(((state.finishedAt??now)-state.startedAt)/1000))
  const duration=elapsed===undefined?'':Math.floor(elapsed/60)+'m '+String(elapsed%60).padStart(2,'0')+'s'
  const percent=state.total>0?Math.min(100,Math.max(0,state.completed/state.total*100)):0
  const errors=state.results.filter(r=>r.error).length
  const navigation=state.results.filter(r=>hasNavigationWarnings(r.comparison)).length
  return <section className="collection-progress" aria-label="Collection progress"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className={'progress-dot '+state.status}/><strong>{runStatusLabels[state.status]}</strong>{state.cleanupPending&&<span role="status" className="text-xs text-zinc-400">{state.status==='cancelled'?'Closing browsers and workers…':'Saving results…'}</span>}<span className="text-xs text-zinc-400 tabular-nums">{state.completed.toLocaleString()} / {state.total.toLocaleString()} comparisons</span></div><div className="flex items-center gap-3"><span className="font-semibold tabular-nums text-indigo-200">{Math.floor(percent)}%</span>{state.status==='running'&&<button type="button" className="btn btn-outline btn-small" onClick={onCancel}>Cancel run</button>}</div></div>
    <ProgressBar label="Completed comparisons" value={state.completed} max={Math.max(1,state.total)} tone={state.status}/>
    <div className="flex flex-wrap gap-3 text-xs text-zinc-400"><span>{Math.max(0,state.total-state.completed).toLocaleString()} {state.status==='cancelled'?'not completed':'remaining'}</span>{navigation>0&&<span className="text-amber-200">{navigation} navigation warnings</span>}{errors>0&&<span className="text-rose-300">{errors} failed</span>}{duration&&<span className="tabular-nums">Elapsed: {duration}</span>}{state.concurrency!==undefined&&<span>{state.concurrency} parallel pages · {state.comparisonThreads} comparison {state.comparisonThreads===1?'thread':'threads'}</span>}{state.historyError&&<span className="text-rose-300">{state.historyError}</span>}{state.error&&<span className="text-rose-300">{state.error}</span>}</div>
  </section>
}
