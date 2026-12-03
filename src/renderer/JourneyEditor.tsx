import {useState} from 'react'
import {validateJourney,type JourneyStep} from '../../../packages/core/src/index'
export function JourneyEditor({steps,onChange}:{steps:JourneyStep[];onChange:(steps:JourneyStep[])=>void}){
  const [draft,setDraft]=useState(JSON.stringify(steps,null,2)),[error,setError]=useState('')
  function apply(){try{onChange(validateJourney(JSON.parse(draft)));setError('')}catch(e){setError(String(e))}}
  return <details className="space-y-2"><summary className="cursor-pointer">Browser journey ({steps.length} steps)</summary><p className="text-xs text-slate-500">Run actions on each website before capture. Use fillSecret with a WCR_SECRET_* environment variable for credentials. Do not include passwords in saved JSON.</p><textarea aria-label="Journey JSON" className="w-full border rounded bg-transparent p-2 font-mono text-xs" rows={8} value={draft} onChange={e=>setDraft(e.target.value)}/><div className="flex gap-2"><button className="border rounded px-3 py-1" onClick={apply}>Apply steps</button><button className="border rounded px-3 py-1" onClick={()=>setDraft(JSON.stringify(steps,null,2))}>Reset</button><button className="border rounded px-3 py-1" onClick={()=>setDraft(JSON.stringify([{action:'click',selector:'#accept-cookies'},{action:'wait',selector:'main'}],null,2))}>Example</button></div>{error&&<p role="alert">{error}</p>}</details>
}
