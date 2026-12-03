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
  return <div className="space-y-3">
    <p className="field-description">Each row compares a reference page with its matching target page. Paths and domains can differ. Add more targets to a row only when needed.</p>
    <details className="options"><summary>Paste two URL lists</summary><p className="field-description">Pairs are matched by line number, not sorted. Review the generated mappings before running.</p><div className="grid grid-cols-2 gap-3"><label className="field-label">Reference URLs<textarea rows={5} value={left} onChange={e=>setLeft(e.target.value)} placeholder={'https://test-a.example.com/\nhttps://test-a.example.com/contact'}/></label><label className="field-label">Matching target URLs<textarea rows={5} value={right} onChange={e=>setRight(e.target.value)} placeholder={'https://test-b.example.com/\nhttps://test-b.example.com/contact'}/></label></div><button type="button" className="btn btn-outline btn-small" onClick={paste}>Add paired URLs</button>{error&&<p className="alert-error mt-2" role="alert">{error}</p>}</details>
    <div className="max-h-[52vh] overflow-auto rounded-lg border border-white/10"><table className="data-table text-sm"><thead><tr><th>#</th><th className="w-1/2">Reference URL</th><th className="w-1/2">Target URL(s)</th><th>Actions</th></tr></thead><tbody>{groups.map((g,i)=><tr key={i}><td className="text-zinc-400">{i+1}</td><td><input type="url" aria-label={'Reference URL '+(i+1)} placeholder="https://reference.example.com/page" value={g.reference} onChange={e=>patch(i,{...g,reference:e.target.value})}/></td><td><div className="space-y-1">{g.targets.map((target,j)=><div className="flex gap-1" key={j}><input type="url" aria-label={'Target URL '+(i+1)+'.'+(j+1)} placeholder="https://target.example.com/page" value={target} onChange={e=>patch(i,{...g,targets:g.targets.map((t,k)=>k===j?e.target.value:t)})}/>{g.targets.length>1&&<button type="button" className="btn btn-plain btn-small" aria-label={'Remove target '+(j+1)} onClick={()=>patch(i,{...g,targets:g.targets.filter((_,k)=>k!==j)})}>×</button>}</div>)}</div>{g.targets.length<10&&<button type="button" className="btn btn-plain btn-small mt-1" onClick={()=>patch(i,{...g,targets:[...g.targets,'']})}>+ Target</button>}</td><td><button type="button" className="btn btn-plain btn-small" disabled={groups.length<=1} onClick={()=>onChange(groups.filter((_,k)=>k!==i))}>Remove</button></td></tr>)}</tbody></table></div>
    <div className="flex items-center justify-between gap-2"><button type="button" className="btn btn-outline btn-small" disabled={groups.length>=200} onClick={()=>onChange([...groups,{reference:'',targets:['']}])}>+ URL pair</button><span className="text-xs text-zinc-400">{groups.length} reference pages · {groups.reduce((n,g)=>n+g.targets.length,0)} comparisons</span></div>
  </div>
}
