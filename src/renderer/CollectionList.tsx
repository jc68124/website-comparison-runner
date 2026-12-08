import {useState} from 'react'
import {isMatrixRun,planProfile,type Profile} from '../../packages/core/src/profiles'
import {browserLabels} from '../../packages/core/src/browsers'
function summary(p:Profile){
 try{const cases=planProfile(p),total=cases.reduce((n,c)=>n+c.targets.length,0)
  const refs=[...new Set(cases.map(c=>new URL(c.reference.url).host))]
  const targets=[...new Set(cases.flatMap(c=>c.targets.map(t=>new URL(t.url).host)))]
  return {total,sites:refs.join(', ')+' → '+targets.join(', ')}
 }catch{return {total:undefined,sites:'Configuration needs attention'}}
}
export function CollectionList({profiles,busy,onCreate,onEdit,onRun,onDelete,onImport,onExport}:{profiles:Profile[];busy:boolean;onCreate:()=>void;onEdit:(p:Profile)=>void;onRun:(p:Profile)=>void;onDelete:(p:Profile)=>void;onImport:()=>void;onExport:(p?:Profile)=>void}){
 const [query,setQuery]=useState('')
 const filtered=profiles.filter(p=>p.name.toLowerCase().includes(query.trim().toLowerCase()))
 return <div className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-semibold flex-1">URL collections</h2><button type="button" className="btn btn-outline" disabled={busy} onClick={onImport}>Import JSON</button><button type="button" className="btn btn-outline" disabled={busy||!profiles.length} onClick={()=>onExport()}>Export all</button><button type="button" className="btn btn-primary" disabled={busy} onClick={onCreate}>Create collection</button></div>
 <div className="flex flex-wrap items-center gap-2"><div className="max-w-sm flex-1"><input aria-label="Search collections" placeholder="Search collections…" value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="text-xs text-zinc-400">{filtered.length} of {profiles.length} collections</span></div>
 <div className="rounded-md border border-white/10 collection-list-scroll"><table className="data-table collection-list-table"><thead><tr><th>Collection</th><th>Mode</th><th>Comparisons</th><th>Browser</th><th>Actions</th></tr></thead><tbody>{filtered.map(p=>{const info=summary(p);return <tr key={p.name} data-collection-row={p.name}><td className="min-w-0"><strong className="block break-words">{p.name}</strong><span className="text-xs text-zinc-400 break-all">{info.sites}</span></td><td className="text-xs">{p.mode==='urls'?'Paired URLs':'Shared page paths'}</td><td className="tabular-nums">{info.total?.toLocaleString()??'—'}</td><td className="text-xs">{isMatrixRun(p)?(p.browserPairs?.length??0)+' browser pairs':p.browserPairs?.[0]?browserLabels[p.browserPairs[0].reference]:'Default browser'}</td><td><div className="flex flex-wrap gap-1"><button type="button" className="btn btn-primary btn-small" disabled={busy||info.total===undefined} onClick={()=>onRun(p)}>Run</button><button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={()=>onEdit(p)}>Edit</button><button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={()=>onExport(p)}>Export</button><button type="button" className="btn btn-plain btn-small text-rose-300" disabled={busy} onClick={()=>onDelete(p)}>Delete</button></div></td></tr>})}
 {!filtered.length&&<tr><td colSpan={5} className="text-zinc-400 py-5 text-center">{profiles.length?'No matching collections.':'No saved collections. Create one or import JSON to get started.'}</td></tr>}</tbody></table></div></div>
}
