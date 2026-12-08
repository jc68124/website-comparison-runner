import {useEffect,useState} from 'react'
import type {AuthProfile} from '../../packages/core/src/auth'
export function useAuthProfiles(refreshKey?:string){
 const [profiles,setProfiles]=useState<AuthProfile[]>([]),[error,setError]=useState('')
 useEffect(()=>{let alive=true;void Promise.resolve().then(()=>window.desktop.listAuthProfiles()).then(list=>{if(alive)setProfiles(list)}).catch(()=>{if(alive)setError('Could not load authentication profiles')});return()=>{alive=false}},[refreshKey])
 return {profiles,error}
}
export function AuthSelect({label,profiles,value,onChange,url,inherit=false}:{label:string;profiles:AuthProfile[];value:string|null|undefined;onChange:(value:string|null|undefined)=>void;url?:string;inherit?:boolean}){
 const selected=profiles.find(p=>p.id===value)
 let mismatch=false
 if(selected&&url){try{mismatch=!selected.origins.includes(new URL(url).origin)}catch{/* incomplete URL */}}
 return <label className="field-label">{label}<select aria-label={label} value={value===undefined?(inherit?'inherit':'none'):value===null?'none':value} onChange={e=>onChange(e.target.value==='inherit'?undefined:e.target.value==='none'?(inherit?null:undefined):e.target.value)}>
 {inherit&&<option value="inherit">Use collection default</option>}<option value="none">No authentication</option>
 {typeof value==='string'&&!selected&&<option value={value}>Missing profile — select another</option>}
 {profiles.map(p=><option key={p.id} value={p.id}>{p.name}{!p.hasSession?' · No session':p.verified===false?' · Verification failed':''}</option>)}
 </select>{mismatch&&<span className="text-xs text-amber-200">URL is outside this profile’s allowed origins.</span>}{selected&&!selected.hasSession&&<span className="text-xs text-amber-200">Import or refresh this session first.</span>}</label>
}
