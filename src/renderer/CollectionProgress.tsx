import type {RunState} from '../../packages/core/src/profiles'
import {runStatusLabels} from '../../packages/core/src/presentation'
export function CollectionProgress({state,onCancel}:{state:RunState;onCancel:()=>void}){
  const percent=state.total>0?Math.min(100,Math.max(0,state.completed/state.total*100)):0
  const errors=state.results.filter(r=>r.error).length
  return <section className="collection-progress" aria-label="Collection progress"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className={'progress-dot '+state.status}/><strong>{runStatusLabels[state.status]}</strong><span className="text-xs text-zinc-400 tabular-nums">{state.completed.toLocaleString()} / {state.total.toLocaleString()} comparisons</span></div><div className="flex items-center gap-3"><span className="font-semibold tabular-nums text-indigo-200">{Math.floor(percent)}%</span>{state.status==='running'&&<button type="button" className="btn btn-outline btn-small" onClick={onCancel}>Cancel run</button>}</div></div>
    <progress className={'collection-progress-track '+state.status} aria-label="Completed comparisons" value={Math.min(state.completed,state.total)} max={Math.max(1,state.total)}/>
    <div className="flex flex-wrap gap-3 text-xs text-zinc-400"><span>{Math.max(0,state.total-state.completed).toLocaleString()} remaining</span>{errors>0&&<span className="text-rose-300">{errors} failed</span>}{state.error&&<span className="text-rose-300">{state.error}</span>}</div>
  </section>
}
