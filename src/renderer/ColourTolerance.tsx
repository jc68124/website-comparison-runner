export function ColourTolerance({value,onChange}:{value:number;onChange:(value:number)=>void}){
  const percent=Math.round(value*100)
  return <div className="rounded-lg border border-white/10 p-2">
    <div className="flex flex-wrap items-center justify-between gap-2"><label className="font-medium" htmlFor="colour-tolerance">Ignore small colour differences</label><span className="font-semibold tabular-nums text-indigo-200">{percent}%</span></div>
    <p className="mt-1 text-xs leading-5 text-zinc-400">Controls how different two pixel colours must be to count as changed. Lower values detect more subtle differences; higher values ignore more. This is not the percentage of the page allowed to change.</p>
    <div className="mt-2 flex flex-wrap items-center gap-2"><input id="colour-tolerance" aria-label="Colour difference tolerance percentage" className="flex-1" type="range" min="0" max="100" step="1" value={percent} onChange={e=>onChange(Number(e.target.value)/100)}/><div className="flex flex-wrap gap-1">{[{p:0,n:'Default'},{p:5,n:'Low'},{p:10,n:'Moderate'},{p:25,n:'Relaxed'}].map(item=><button key={item.p} type="button" className="btn btn-outline btn-small" aria-pressed={percent===item.p} onClick={()=>onChange(item.p/100)}>{item.n} · {item.p}%</button>)}</div></div>
    <p className="mt-1 text-xs text-zinc-500">0% detects the smallest colour differences, excluding anti-aliasing. DOM checks are unaffected.</p>
  </div>
}
