import {useEffect,useState} from 'react'
import {browserIds,browserLabels,type BrowserId,type BrowserInventory} from '../../packages/core/src/browsers'
import type {BrowserPair} from '../../packages/core/src/profiles'
export function BrowserMatrix({pairs,comparisons,onChange}:{pairs:BrowserPair[];comparisons:number;onChange:(pairs:BrowserPair[])=>void}){
  const [inventory,setInventory]=useState<BrowserInventory>()
  useEffect(()=>{let alive=true;void window.desktop.browserInventory().then(i=>{if(alive)setInventory(i)}).catch(()=>undefined);return()=>{alive=false}},[])
  const selected=(reference:BrowserId,target:BrowserId)=>pairs.some(p=>p.reference===reference&&p.target===target)
  function toggle(reference:BrowserId,target:BrowserId){onChange(selected(reference,target)?pairs.filter(p=>p.reference!==reference||p.target!==target):[...pairs,{reference,target}])}
  const missing=[...new Set(pairs.flatMap(p=>[p.reference,p.target]))].filter(id=>inventory?.entries.find(e=>e.id===id)?.state==='unavailable')
  const ready=inventory?.entries.filter(e=>e.state==='ready').map(e=>e.id)??[]
  return <details className="options"><summary>Browser matrix · {pairs.length} browser {pairs.length===1?'pair':'pairs'} · {comparisons*pairs.length} comparisons</summary>
    <p className="field-description">Choose reference browsers (rows) and target browsers (columns). Each selected cell runs all URL pairs. Diagonal cells compare websites in the same browser.</p>
    <div className="flex flex-wrap gap-2 mb-2"><button type="button" className="btn btn-outline btn-small" onClick={()=>onChange([{reference:'chromium',target:'chromium'}])}>Chromium only</button><button type="button" className="btn btn-outline btn-small" disabled={!ready.length} onClick={()=>onChange(ready.map(id=>({reference:id,target:id})))}>All ready · same browser</button><button type="button" className="btn btn-outline btn-small" disabled={!ready.length} onClick={()=>onChange(ready.flatMap(reference=>ready.map(target=>({reference,target}))))}>All ready · cross-browser</button></div>
    <div className="rounded-lg border border-white/10"><table className="data-table matrix-table text-xs table-fixed"><thead><tr><th>Reference / target</th>{browserIds.map(id=><th key={id} className="text-center">{browserLabels[id]}</th>)}</tr></thead><tbody>{browserIds.map(reference=><tr key={reference}><th>{browserLabels[reference]}</th>{browserIds.map(target=><td key={target} className="text-center"><input type="checkbox" aria-label={browserLabels[reference]+' to '+browserLabels[target]} checked={selected(reference,target)} onChange={()=>toggle(reference,target)}/></td>)}</tr>)}</tbody></table></div>
    <div className="mt-2 flex flex-wrap gap-2 text-xs text-zinc-400"><span>{comparisons} URL comparisons × {pairs.length} browser pairs</span><strong className="text-indigo-200">{comparisons*pairs.length} total comparisons</strong></div>
    {!pairs.length&&<p className="alert-error mt-2">Select at least one browser pair.</p>}{missing.length>0&&<p className="alert-warning mt-2">Unavailable: {missing.map(id=>browserLabels[id]).join(', ')}. Download or check browsers in Settings before running.</p>}
  </details>
}
