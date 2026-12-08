import {useRef,useState} from 'react'
import type {AuthAssignments} from '../../packages/core/src/auth'
import {PageAuthBulk,PageAuthCells,sharedPageGroup,pageAuthControls} from './PageAuthControls'
const MAX_PATHS=200
export function SharedPaths({paths,reference,targets,authentication,onChange,onAuthChange}:{paths:string[];reference:string;targets:string[];authentication?:AuthAssignments;onChange:(paths:string[])=>void;onAuthChange:(a:AuthAssignments)=>void}){
 const [paste,setPaste]=useState(''),[error,setError]=useState('')
 const draft=paths.slice()
 while(draft.length&&!draft[draft.length-1].trim())draft.pop()
 const rows=draft.length<MAX_PATHS?[...draft,'']:draft
 const auth=pageAuthControls(authentication,rows.map(path=>sharedPageGroup(reference,targets,path)),onAuthChange)
 const identity=useRef({next:0,keys:[] as string[]}).current
 while(identity.keys.length<rows.length)identity.keys.push('path-'+(++identity.next))
 identity.keys.length=rows.length
 function update(index:number,value:string){
  const next=draft.slice();next[index]=value
  while(next.length&&!next[next.length-1].trim())next.pop()
  onChange(next)
 }
 function remove(index:number){identity.keys.splice(index,1);onChange(draft.filter((_,i)=>i!==index))}
 function addPaths(){
  const list=paste.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)
  if(!list.length||list.some(p=>!p.startsWith('/')||p.startsWith('//'))){setError('Enter page paths starting with a single /.');return}
  const next=[...new Set([...draft.filter(p=>p.trim()),...list])]
  if(next.length>MAX_PATHS){setError('A collection supports up to 200 paths.');return}
  onChange(next);setPaste('');setError('')
 }
 return <div className="space-y-2" data-shared-path-editor="">
 <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-zinc-400">{draft.filter(p=>p.trim()).length} page paths · enter a path to add another row</p><PageAuthBulk {...auth.bulk}/></div>
 <details className="options"><summary>Paste page paths</summary><label className="field-label">Page paths (one per line)<textarea aria-label="Page paths (one per line)" rows={4} value={paste} onChange={e=>setPaste(e.target.value)} placeholder={'/account\n/contact'}/></label><button type="button" className="btn btn-outline btn-small" onClick={addPaths}>Add paths</button>{error&&<p role="alert" className="alert-error">{error}</p>}</details>
 <div className="rounded-md border border-white/10 url-editor-scroll"><div role="table" aria-label="Shared page paths" className="url-pair-table shared-path-table"><div role="rowgroup"><div role="row" className="url-pair-grid-row url-pair-grid-header"><div role="columnheader">#</div><div role="columnheader">Page path</div><div role="columnheader" className="text-center">With auth</div><div role="columnheader" className="text-center">Without auth</div><div role="columnheader">Actions</div></div></div><div role="rowgroup">{rows.map((path,i)=>{
 const row=auth.rows[i],placeholder=i>=draft.length
 return <div role="row" key={identity.keys[i]} className={'url-pair-grid-row'+(placeholder?' url-placeholder':'')} data-shared-path-row="" data-page-auth={row?.url}><div role="cell" className="text-zinc-400 tabular-nums">{i+1}</div><div role="cell"><input aria-label={'Page path '+(i+1)} placeholder="/account" value={path} onChange={e=>update(i,e.target.value)}/></div><PageAuthCells row={row} label={path||'Page path '+(i+1)} onChange={mode=>{if(row)auth.change([row.url],mode)}}/><div role="cell"><button type="button" className="pair-icon text-zinc-400 hover:text-rose-300" aria-label={'Remove page path '+(i+1)} disabled={placeholder} onClick={()=>remove(i)}><svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4m2-4v4"/></svg></button></div></div>
 })}</div></div></div></div>
}
