import { useEffect,useState } from 'react'
import { defaultProfile, planProfile, type Profile, type CaseResult, type RunState } from '../../../packages/core/src/profiles'
function loadProfiles():Profile[]{try{const data=JSON.parse(localStorage.getItem('profiles')??'[]');return Array.isArray(data)?data:[]}catch{return []}}
export function ProfilesPanel(){
  const [saved,setSaved]=useState(loadProfiles)
  const [profile,setProfile]=useState<Profile>(defaultProfile)
  const [results,setResults]=useState<CaseResult[]>([])
  const [state,setState]=useState<RunState|null>(null)
  const [concurrency,setConcurrency]=useState(2)
  const [starting,setStarting]=useState(false)
  const busy=starting||state?.status==='running'
  const [error,setError]=useState('')
  function patch<K extends keyof Profile>(key:K,value:Profile[K]){setProfile(p=>({...p,[key]:value}))}
  function save(){try{planProfile(profile);const next=[...saved.filter(p=>p.name!==profile.name),profile];localStorage.setItem('profiles',JSON.stringify(next));setSaved(next);setError('')}catch(e){setError(String(e))}}
  useEffect(()=>{let alive=true;const poll=async()=>{try{const value=await window.desktop.runState();if(alive&&value){setState(value);setResults(value.results)}}catch(e){if(alive)setError(String(e))}};void poll();const timer=setInterval(()=>void poll(),1000);return()=>{alive=false;clearInterval(timer)}},[])
  async function run(){setStarting(true);setResults([]);setError('');try{await window.desktop.startRun(profile,concurrency);setState(await window.desktop.runState())}catch(e){setError(String(e))}finally{setStarting(false)}}
  return <section className="rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-3"><h2 className="text-xl font-semibold">Comparison profiles</h2><fieldset disabled={busy} className="space-y-3 disabled:opacity-70">
    <select aria-label="Saved profile" value={saved.some(p=>p.name===profile.name)?profile.name:''} onChange={e=>{const p=saved.find(s=>s.name===e.target.value);setProfile(p??defaultProfile)}} className="w-full rounded border bg-transparent p-2"><option value="">New profile</option>{saved.map(p=><option key={p.name}>{p.name}</option>)}</select>
    <label className="block text-sm">Name<input className="block w-full rounded border bg-transparent p-2" value={profile.name} onChange={e=>patch('name',e.target.value)}/></label>
    <label className="block text-sm">Reference URL<input className="block w-full rounded border bg-transparent p-2" value={profile.reference} onChange={e=>patch('reference',e.target.value)}/></label>
    <label className="block text-sm">Target URLs (one per line)<textarea className="block w-full rounded border bg-transparent p-2" rows={3} value={profile.targets.join('\n')} onChange={e=>patch('targets',e.target.value.split('\n'))}/></label>
    <label className="block text-sm">Page paths (one per line)<textarea className="block w-full rounded border bg-transparent p-2" rows={4} value={profile.paths.join('\n')} onChange={e=>patch('paths',e.target.value.split('\n'))}/></label>
    <div className="flex gap-4"><label>Width <input className="w-24 bg-transparent border rounded" type="number" value={profile.viewport.width} onChange={e=>patch('viewport',{...profile.viewport,width:Number(e.target.value)})}/></label><label>Height <input className="w-24 bg-transparent border rounded" type="number" value={profile.viewport.height} onChange={e=>patch('viewport',{...profile.viewport,height:Number(e.target.value)})}/></label><label><input type="checkbox" checked={profile.fullPage} onChange={e=>patch('fullPage',e.target.checked)}/> Full page</label></div>
    <label>Parallel pages <input type="number" min="1" max="4" value={concurrency} onChange={e=>setConcurrency(Number(e.target.value))}/></label><div className="flex gap-2"><button onClick={save} className="rounded border px-4 py-2">Save profile</button><button onClick={()=>void run()} className="rounded bg-blue-600 px-4 py-2 text-white">{busy?'Running…':'Run comparisons'}</button></div>
    </fieldset>{state&&<div className="space-y-2"><p>{state.status} · {state.completed} / {state.total}</p><progress value={state.completed} max={state.total} className="w-full"/>{state.status==='running'&&<button className="rounded border px-3 py-1" onClick={()=>void window.desktop.cancelRun().catch(e=>setError(String(e)))}>Cancel run</button>}</div>}{error&&<p role="alert" className="text-red-500">{error}</p>}
    <div className="max-h-96 overflow-auto"><table className="w-full text-sm text-left"><thead><tr><th>Page</th><th>Target</th><th>Visual difference</th><th>DOM</th></tr></thead><tbody>{results.map((r,i)=><tr key={i} className="border-b dark:border-slate-700"><td>{r.label}</td><td className="break-all">{r.target}</td><td>{r.error??((r.comparison?.visual.ratio??0)*100).toFixed(3)+'%'}</td><td>{r.comparison?.dom.length??'—'}</td></tr>)}</tbody></table></div></section>
}
