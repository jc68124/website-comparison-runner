import {useState} from 'react'
import {assignedAuth,pageAuthMode,type AuthAssignments,type PageAuthMode} from '../../packages/core/src/auth'
import {planProfile,type Profile} from '../../packages/core/src/profiles'
import {AuthSelect,useAuthProfiles} from './AuthSelect'
export function CollectionAuthentication({profile,onChange}:{profile:Profile;onChange:(value:AuthAssignments)=>void}){
 const {profiles,error}=useAuthProfiles()
 const [side,setSide]=useState<'reference'|'target'>('target'),[url,setUrl]=useState(''),[value,setValue]=useState<string|null|undefined>(undefined)
 const [query,setQuery]=useState('')
 const a=profile.authentication??{}
 const pages=new Map<string,{url:string;label:string;targets:string[]}>()
 // Ignore auth choices while enumerating URLs, so a missing or invalid
 // authenticated assignment can still be corrected in this editor.
 try{for(const c of planProfile({...profile,browserPairs:undefined,authentication:undefined})){
  const previous=pages.get(c.reference.url)
  if(previous)previous.targets.push(...c.targets.map(t=>t.url))
  else pages.set(c.reference.url,{url:c.reference.url,label:profile.mode==='urls'?c.reference.url:c.label,targets:c.targets.map(t=>t.url)})
 }}catch{/* URL editor may be incomplete */}
 const rows=[...pages.values()].map(p=>{
  const hasReference=!!assignedAuth(a,'reference',p.url)
  const targetsWithAuth=p.targets.filter(t=>hasReference||!!assignedAuth(a,'target',t)).length
  const explicit=pageAuthMode(a,p.url)
  const mode:PageAuthMode=explicit??(targetsWithAuth?'authenticated':'anonymous')
  return {...p,mode,explicit,canAuth:targetsWithAuth===p.targets.length,mixed:!explicit&&targetsWithAuth>0&&targetsWithAuth<p.targets.length}
 })
 const urls={reference:[...pages.keys()],target:[...new Set([...pages.values()].flatMap(p=>p.targets))]}
 const overrides=a.overrides??[]
 const visible=rows.filter(p=>p.label.toLowerCase().includes(query.trim().toLowerCase())||p.url.toLowerCase().includes(query.trim().toLowerCase()))
 const configured=!!(a.reference||a.target||overrides.length||a.pageModes?.length)
 function changeModes(urls:string[],mode:PageAuthMode|undefined){
  const selected=new Set(urls)
  const next=(a.pageModes??[]).filter(p=>!selected.has(p.url)&&pages.has(p.url))
  if(mode)next.push(...urls.map(url=>({url,mode})))
  onChange({...a,pageModes:next.length?next:undefined})
 }
 function changeOverride(side:'reference'|'target',url:string,profileId:string|null|undefined){
  const next=overrides.filter(o=>o.side!==side||o.url!==url)
  if(profileId!==undefined)next.push({side,url,profileId})
  onChange({...a,overrides:next})
 }
 return <details className="options space-y-2" open={configured||undefined}><summary>Authentication · {configured?'Configured':'None'}</summary>
 <p className="field-description">Choose the sessions once, then tick which pages to compare with and without them. Both boxes means two independent comparisons for each target.</p>
 {error&&<p className="text-xs text-amber-200">{error}</p>}
 <div className="grid grid-cols-2 gap-2"><AuthSelect label="Reference authentication" profiles={profiles} value={a.reference} onChange={v=>onChange({...a,reference:v??undefined})}/><AuthSelect label="Target authentication" profiles={profiles} value={a.target} onChange={v=>onChange({...a,target:v??undefined})}/></div>
 {!profiles.length&&<p className="field-description">Create sessions in Authentication profiles first.</p>}
 {configured&&<div className="space-y-2">
 <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-medium flex-1">Page authentication</h3><button type="button" className="btn btn-outline btn-small" disabled={!rows.length||rows.some(p=>!p.canAuth)} onClick={()=>changeModes(rows.map(p=>p.url),'authenticated')}>All with auth</button><button type="button" className="btn btn-outline btn-small" disabled={!rows.length} onClick={()=>changeModes(rows.map(p=>p.url),'anonymous')}>All without auth</button><button type="button" className="btn btn-outline btn-small" disabled={!rows.length||rows.some(p=>!p.canAuth)} onClick={()=>changeModes(rows.map(p=>p.url),'both')}>All both</button><button type="button" className="btn btn-plain btn-small" disabled={!a.pageModes?.length} onClick={()=>onChange({...a,pageModes:undefined})}>Use defaults</button></div>
 {rows.length>10&&<input aria-label="Filter page authentication" placeholder="Filter pages…" value={query} onChange={e=>setQuery(e.target.value)}/>}
 {rows.length?<div className="rounded-md border border-white/10"><table className="data-table page-auth-table"><colgroup><col/><col className="w-28"/><col className="w-28"/></colgroup><thead><tr><th>Page</th><th>With auth</th><th>Without auth</th></tr></thead><tbody>{visible.map(p=>{
  const withAuth=p.mode!=='anonymous',withoutAuth=p.mode!=='authenticated'
  return <tr key={p.url} data-page-auth={p.url}><td className="break-all"><span>{p.label}</span>{p.mixed&&<span className="block text-xs text-zinc-400">Existing mixed per-side assignments</span>}{withAuth&&!p.canAuth&&p.explicit&&<span className="block text-xs text-amber-200">Assign a profile or choose without auth.</span>}</td><td><input type="checkbox" aria-label={'With auth: '+p.label} checked={withAuth} disabled={(!p.canAuth&&!withAuth)||(withAuth&&!withoutAuth)} onChange={e=>changeModes([p.url],e.target.checked?(withoutAuth?'both':'authenticated'):'anonymous')}/></td><td><input type="checkbox" aria-label={'Without auth: '+p.label} checked={withoutAuth} disabled={withoutAuth&&!withAuth} onChange={e=>changeModes([p.url],e.target.checked?(withAuth?'both':'anonymous'):'authenticated')}/></td></tr>
 })}{!visible.length&&<tr><td colSpan={3} className="text-zinc-400">No matching pages.</td></tr>}</tbody></table></div>:<p className="field-description">Add complete URLs or shared page paths to configure page authentication.</p>}
 <p className="field-description">With auth uses the selected profile on each configured side. Without auth starts both sides without saved credentials. At least one option must remain selected; bulk actions apply to all pages.</p>
 </div>}
 <details className="options space-y-2"><summary>Advanced per-side overrides{overrides.length?' ('+overrides.length+')':''}</summary>
 <p className="field-description">Only needed when an individual website URL uses a different session. Existing overrides remain active for with-auth comparisons.</p>
 {overrides.map(o=><div key={o.side+o.url} className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] gap-2 items-end"><p className="text-xs break-all"><span className="text-zinc-400">{o.side==='reference'?'Reference':'Target'} · </span>{o.url}{!urls[o.side].includes(o.url)&&<span className="block text-amber-200">URL not currently in collection</span>}</p><AuthSelect label="Override session" profiles={profiles} value={o.profileId} url={o.url} inherit onChange={v=>changeOverride(o.side,o.url,v)}/><button type="button" className="btn btn-plain btn-small" onClick={()=>changeOverride(o.side,o.url,undefined)}>Remove</button></div>)}
 <div className="grid grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_auto] items-end gap-2"><label className="field-label">Side<select value={side} onChange={e=>{setSide(e.target.value as typeof side);setUrl('');setValue(undefined)}}><option value="reference">Reference</option><option value="target">Target</option></select></label><label className="field-label">URL<select value={url} onChange={e=>{setUrl(e.target.value);setValue(undefined)}}><option value="">Select a complete URL</option>{urls[side].map(u=><option key={u} value={u}>{u}</option>)}</select></label><AuthSelect label="Session" profiles={profiles} value={value} url={url} inherit onChange={setValue}/><button type="button" className="btn btn-outline btn-small" disabled={!urls[side].includes(url)||value===undefined} onClick={()=>{changeOverride(side,url,value);setUrl('');setValue(undefined)}}>Add override</button></div>
 </details></details>
}
