import {useState} from 'react'
import type {UrlGroup} from '../../packages/core/src/profiles'
export function UrlPairs({groups,onChange}:{groups:UrlGroup[];onChange:(groups:UrlGroup[])=>void}){
  const [left,setLeft]=useState(''),[right,setRight]=useState(''),[error,setError]=useState('')
  function patch(index:number,group:UrlGroup){onChange(groups.map((g,i)=>i===index?group:g))}
  function paste(){
    const lines=(s:string)=>s.trim().split(/\r?\n/).map(s=>s.trim())
    const a=lines(left),b=lines(right)
    if(a.length!==b.length||!a.length||a.some(s=>!s)||b.some(s=>!s)){setError('Both lists must contain the same number of non-empty URLs. Line 1 matches line 1, line 2 matches line 2, and so on.');return}
    if(groups.length+a.length>200&&!(groups.length===1&&!groups[0].reference&&groups[0].targets.every(t=>!t))){setError('A collection supports up to 200 groups.');return}
    if(a.length>200){setError('A collection supports up to 200 groups.');return}
    try{for(const value of [...a,...b]){const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Use HTTP(S) URLs without credentials.')}}catch{setError('Each line must contain a complete HTTP(S) URL without credentials.');return}
    const existing=groups.length===1&&!groups[0].reference&&groups[0].targets.every(t=>!t)?[]:groups
    onChange([...existing,...a.map((reference,i)=>({reference,targets:[b[i]]}))]);setLeft('');setRight('');setError('')
  }
  const addPair=()=>onChange([...groups,{reference:'',targets:['']}])
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-zinc-400">Match URLs by row. Paths and domains can differ.</p><div className="flex items-center gap-2"><span className="text-xs text-zinc-400 tabular-nums">{groups.length} pairs · {groups.reduce((n,g)=>n+g.targets.length,0)} comparisons</span><button type="button" className="btn btn-outline btn-small" disabled={groups.length>=200} onClick={addPair}>+ URL pair</button></div></div>
    <details className="options"><summary>Paste two URL lists</summary><p className="field-description">Pairs are matched by line number, not sorted. Review the generated mappings before running.</p><div className="grid grid-cols-2 gap-2"><label className="field-label">Reference URLs<textarea rows={4} value={left} onChange={e=>setLeft(e.target.value)} placeholder={'https://reference.example.com/\nhttps://reference.example.com/contact'}/></label><label className="field-label">Matching target URLs<textarea rows={4} value={right} onChange={e=>setRight(e.target.value)} placeholder={'https://target.example.com/\nhttps://target.example.com/contact'}/></label></div><button type="button" className="btn btn-outline btn-small" onClick={paste}>Add paired URLs</button>{error&&<p className="alert-error mt-2" role="alert">{error}</p>}</details>
    <div className="rounded-md border border-white/10"><table className="data-table url-pair-table"><colgroup><col className="pair-number"/><col/><col/><col className="pair-actions"/></colgroup><thead><tr><th scope="col">#</th><th scope="col">Reference URL</th><th scope="col">Target URL(s)</th><th scope="col">Actions</th></tr></thead><tbody>{groups.map((g,i)=><tr key={i}>
      <td className="text-zinc-400 tabular-nums">{i+1}</td>
      <td><input type="url" aria-label={'Reference URL '+(i+1)} placeholder="https://reference.example.com/page" value={g.reference} onChange={e=>patch(i,{...g,reference:e.target.value})}/></td>
      <td><div className="space-y-1">{g.targets.map((target,j)=><div className="flex items-center gap-1" key={j}><input type="url" aria-label={'Target URL '+(i+1)+'.'+(j+1)} placeholder="https://target.example.com/page" value={target} onChange={e=>patch(i,{...g,targets:g.targets.map((t,k)=>k===j?e.target.value:t)})}/>{g.targets.length>1&&<button type="button" className="pair-icon text-zinc-400 hover:text-rose-300" title="Remove target URL" aria-label={'Remove target '+(i+1)+'.'+(j+1)} onClick={()=>patch(i,{...g,targets:g.targets.filter((_,k)=>k!==j)})}><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg></button>}</div>)}</div></td>
      <td><div className="flex items-center gap-1"><button type="button" className="btn btn-outline btn-small" title="Add another target to this reference" aria-label={'Add target to pair '+(i+1)} disabled={g.targets.length>=10} onClick={()=>patch(i,{...g,targets:[...g.targets,'']})}>+ Target</button><button type="button" className="pair-icon text-zinc-400 hover:text-rose-300" title="Remove URL pair" aria-label={'Remove URL pair '+(i+1)} disabled={groups.length<=1} onClick={()=>onChange(groups.filter((_,k)=>k!==i))}><svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4m2-4v4"/></svg></button></div></td>
    </tr>)}</tbody></table></div>
    {groups.length>1&&<div className="flex justify-end"><button type="button" className="btn btn-outline btn-small" disabled={groups.length>=200} onClick={addPair}>+ URL pair</button></div>}
  </div>
}
