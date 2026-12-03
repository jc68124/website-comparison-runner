import {browserLabels,readyBrowsers,type BrowserId} from '../../packages/core/src/browsers'
import type {BrowserPair} from '../../packages/core/src/profiles'
import {useBrowserInventory} from './BrowserInventory'
export function BrowserMatrix({pairs,comparisons,onChange}:{pairs:BrowserPair[];comparisons:number;onChange:(pairs:BrowserPair[])=>void}){
  const inventory=useBrowserInventory(),ready=readyBrowsers(inventory)
  const selected=(reference:BrowserId,target:BrowserId)=>pairs.some(p=>p.reference===reference&&p.target===target)
  function toggle(reference:BrowserId,target:BrowserId){onChange(selected(reference,target)?pairs.filter(p=>p.reference!==reference||p.target!==target):[...pairs,{reference,target}])}
  const missing=pairs.filter(p=>!ready.includes(p.reference)||!ready.includes(p.target))
  const checking=!inventory||inventory.operation?.kind==='refresh'
  return <div className="space-y-2">
    <p className="field-description">Select reference browsers (rows) and target browsers (columns). Only available browsers are shown.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-outline btn-small" disabled={!ready.length||!!inventory?.operation} onClick={()=>onChange(ready.map(id=>({reference:id,target:id})))}>All ready · Same browser</button><button type="button" className="btn btn-outline btn-small" disabled={!ready.length||!!inventory?.operation} onClick={()=>onChange(ready.flatMap(reference=>ready.map(target=>({reference,target}))))}>All ready · All combinations</button><button type="button" className="btn btn-outline btn-small" onClick={()=>onChange([])}>Clear selection</button></div>
    {ready.length>0?<div className="rounded-lg border border-white/10"><table className="data-table matrix-table text-xs table-fixed"><thead><tr><th>Reference / Target</th>{ready.map(id=><th key={id} className="text-center">{browserLabels[id]}</th>)}</tr></thead><tbody>{ready.map(reference=><tr key={reference}><th>{browserLabels[reference]}</th>{ready.map(target=><td key={target} className="text-center"><input type="checkbox" disabled={!!inventory?.operation} aria-label={browserLabels[reference]+' to '+browserLabels[target]} checked={selected(reference,target)} onChange={()=>toggle(reference,target)}/></td>)}</tr>)}</tbody></table></div>:<p role="status" className="text-xs text-zinc-400">{checking?'Checking browsers…':'No available browsers. Install or check browsers in Settings.'}</p>}
    <div className="flex flex-wrap gap-2 text-xs text-zinc-400"><span>{comparisons} URL comparisons × {pairs.length} browser pairs</span><strong className="text-indigo-200">{comparisons*pairs.length} total comparisons</strong></div>
    {!pairs.length&&<p className="alert-error">Select at least one browser pair.</p>}{!checking&&missing.length>0&&<div className="alert-warning space-y-1"><p>Unavailable saved browser pairs. Restore the browsers in Settings or remove these pairs.</p>{missing.map(p=><div key={p.reference+':'+p.target} className="flex justify-between items-center gap-2"><span>{browserLabels[p.reference]} → {browserLabels[p.target]}</span><button type="button" className="btn btn-outline btn-small" onClick={()=>toggle(p.reference,p.target)}>Remove pair</button></div>)}</div>}
  </div>
}
