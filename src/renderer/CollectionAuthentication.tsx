import {useState} from 'react'
import {assignedAuth,type AuthAssignments} from '../../packages/core/src/auth'
import {planProfile,type Profile} from '../../packages/core/src/profiles'
import {AuthSelect,useAuthProfiles} from './AuthSelect'
export function CollectionAuthentication({profile,onChange}:{profile:Profile;onChange:(value:AuthAssignments)=>void}){
 const {profiles,error}=useAuthProfiles()
 const [side,setSide]=useState<'reference'|'target'>('target'),[url,setUrl]=useState(''),[value,setValue]=useState<string|null|undefined>(undefined)
 const a=profile.authentication??{}
 let urls:{reference:string[];target:string[]}={reference:[],target:[]}
 try{const cases=planProfile({...profile,browserPairs:undefined});urls={reference:[...new Set(cases.map(c=>c.reference.url))],target:[...new Set(cases.flatMap(c=>c.targets.map(t=>t.url)))]}}catch{/* URL editor may be incomplete */}
 const overrides=a.overrides??[]
 function changeOverride(side:'reference'|'target',url:string,profileId:string|null|undefined){
  const next=overrides.filter(o=>o.side!==side||o.url!==url)
  if(profileId!==undefined)next.push({side,url,profileId})
  onChange({...a,overrides:next})
 }
 return <details className="options space-y-2" open={!!(a.reference||a.target||overrides.length)||undefined}><summary>Authentication · {a.reference||a.target||overrides.length?'Configured':'None'}</summary>
 <p className="field-description">Select independent reference and target defaults, or override a specific URL. Profiles are checked before captures start.</p>
 {error&&<p className="text-xs text-amber-200">{error}</p>}
 <div className="grid grid-cols-2 gap-2"><AuthSelect label="Reference authentication" profiles={profiles} value={a.reference} onChange={v=>onChange({...a,reference:v??undefined})}/><AuthSelect label="Target authentication" profiles={profiles} value={a.target} onChange={v=>onChange({...a,target:v??undefined})}/></div>
 {!profiles.length&&<p className="field-description">Create sessions in Authentication profiles first.</p>}
 <div className="space-y-2"><h3 className="text-sm font-medium">Per-URL overrides</h3>
 {overrides.map(o=><div key={o.side+o.url} className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] gap-2 items-end"><p className="text-xs break-all"><span className="text-zinc-400">{o.side==='reference'?'Reference':'Target'} · </span>{o.url}{!urls[o.side].includes(o.url)&&<span className="block text-amber-200">URL not currently in collection</span>}</p><AuthSelect label="Override session" profiles={profiles} value={o.profileId} url={o.url} inherit onChange={v=>changeOverride(o.side,o.url,v)}/><button type="button" className="btn btn-plain btn-small" onClick={()=>changeOverride(o.side,o.url,undefined)}>Remove</button></div>)}
 <div className="grid grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_auto] items-end gap-2"><label className="field-label">Side<select value={side} onChange={e=>{setSide(e.target.value as typeof side);setUrl('');setValue(undefined)}}><option value="reference">Reference</option><option value="target">Target</option></select></label><label className="field-label">URL<select value={url} onChange={e=>{setUrl(e.target.value);setValue(undefined)}}><option value="">Select a complete URL</option>{urls[side].map(u=><option key={u} value={u}>{u}</option>)}</select></label><AuthSelect label="Session" profiles={profiles} value={value} url={url} inherit onChange={setValue}/><button type="button" className="btn btn-outline btn-small" disabled={!urls[side].includes(url)||value===undefined} onClick={()=>{changeOverride(side,url,value);setUrl('');setValue(undefined)}}>Add override</button></div>
 {url&&<p className="text-xs text-zinc-400">Current session: {profiles.find(p=>p.id===assignedAuth(a,side,url))?.name??'None or unavailable'}</p>}
 </div></details>
}
