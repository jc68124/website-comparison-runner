import {useRef,useState} from 'react'
import {httpUrl,isBlankUrlGroup,urlDraftRows,urlEditorRows,urlGroupIssues,updateUrlEditorRow,removeUrlEditorRow,MAX_URL_GROUPS,MAX_URL_TARGETS,type UrlGroupIssues} from '../../packages/core/src/url-groups'
import {PageAuthBulk,PageAuthCells,pageAuthControls,type PageAuthRow} from './PageAuthControls'
import type {AuthAssignments,PageAuthMode} from '../../packages/core/src/auth'
import type {UrlGroup} from '../../packages/core/src/profiles'

function UrlPairRow({group,index,placeholder,showErrors,onChange,onRemove,authRow,onAuthChange}:{group:UrlGroup;index:number;placeholder:boolean;showErrors:boolean;onChange:(group:UrlGroup)=>void;onRemove:()=>void;authRow?:PageAuthRow;onAuthChange:(mode:PageAuthMode)=>void}){
  const issues:UrlGroupIssues=showErrors?urlGroupIssues(group):{targets:{}}
  const referenceError=issues.reference
  return <div role="row" className={'url-pair-grid-row'+(placeholder?' url-placeholder':'')} data-url-pair-row="" data-page-auth={authRow?.url}>
    <div role="cell" className="text-zinc-400 tabular-nums">{index+1}</div>
    <div role="cell">
      <input type="url" aria-invalid={!!referenceError} aria-describedby={referenceError?'pair-ref-error-'+index:undefined} aria-label={'Reference URL '+(index+1)} placeholder="https://reference.example.com/page" value={group.reference} onChange={e=>onChange({...group,reference:e.target.value})}/>
      {referenceError&&<p className="pair-error" id={'pair-ref-error-'+index}>{referenceError}</p>}
    </div>
    <div role="cell">
      <div className="space-y-1">
        {group.targets.map((target,j)=><div key={j}>
          <div className="flex items-center gap-1">
            <input type="url" aria-invalid={!!issues.targets[j]} aria-describedby={issues.targets[j]?'pair-target-error-'+index+'-'+j:undefined} aria-label={'Target URL '+(index+1)+'.'+(j+1)} placeholder="https://target.example.com/page" value={target} onChange={e=>onChange({...group,targets:group.targets.map((t,k)=>k===j?e.target.value:t)})}/>
            {group.targets.length>1&&<button type="button" className="pair-icon text-zinc-400 hover:text-rose-300" title="Remove target URL" aria-label={'Remove target '+(index+1)+'.'+(j+1)} onClick={()=>onChange({...group,targets:group.targets.filter((_,k)=>k!==j)})}><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg></button>}
          </div>
          {issues.targets[j]&&<p className="pair-error" id={'pair-target-error-'+index+'-'+j}>{issues.targets[j]}</p>}
        </div>)}
      </div>
      {issues.group&&<p className="pair-error">{issues.group}</p>}
    </div>
    <PageAuthCells row={authRow} label={group.reference||'URL pair '+(index+1)} onChange={onAuthChange}/>
    <div role="cell"><div className="flex items-center gap-1">
      <button type="button" className="btn btn-outline btn-small" title="Add another target to this reference" aria-label={'Add target to pair '+(index+1)} disabled={group.targets.length>=MAX_URL_TARGETS||isBlankUrlGroup(group)} onClick={()=>onChange({...group,targets:[...group.targets,'']})}>+ Target</button>
      <button type="button" className="pair-icon text-zinc-400 hover:text-rose-300" title="Remove URL pair" aria-label={'Remove URL pair '+(index+1)} disabled={placeholder} onClick={onRemove}><svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4m2-4v4"/></svg></button>
    </div></div>
  </div>
}
export function UrlPairs({groups,onChange,showErrors=false,authentication,onAuthChange}:{groups:UrlGroup[];onChange:(groups:UrlGroup[])=>void;showErrors?:boolean;authentication?:AuthAssignments;onAuthChange:(a:AuthAssignments)=>void}){
  const [left,setLeft]=useState(''),[right,setRight]=useState(''),[error,setError]=useState('')
  const draft=urlDraftRows(groups)
  const rows=urlEditorRows(groups)
  const auth=pageAuthControls(authentication,rows,onAuthChange)
  const entered=draft.filter(g=>!isBlankUrlGroup(g))
  // IDs are editor-only. Preserve a row's identity across URL edits and
  // deletions; never use the shifting array index as the React key.
  const identity=useRef({next:0,keys:new WeakMap<UrlGroup,string>(),placeholder:'row-0'}).current
  const allocate=()=> 'row-'+(++identity.next)
  function rowKey(group:UrlGroup,index:number){
    if(index>=draft.length)return identity.placeholder
    let key=identity.keys.get(group)
    if(!key){key=allocate();identity.keys.set(group,key)}
    return key
  }
  function changeRow(index:number,next:UrlGroup,key:string){
    const updated=updateUrlEditorRow(draft,index,next)
    if(updated[index]===next){
      identity.keys.set(next,key)
      if(index===draft.length)identity.placeholder=allocate()
    }else if(index===updated.length&&isBlankUrlGroup(next)){
      identity.placeholder=key
    }
    onChange(updated)
  }
  function paste(){
    const lines=(s:string)=>s.trim().split(/\r?\n/).map(s=>s.trim())
    const a=lines(left),b=lines(right)
    if(a.length!==b.length||!a.length||a.some(s=>!s)||b.some(s=>!s)){setError('Both lists must contain the same number of non-empty URLs. Line 1 matches line 1, line 2 matches line 2, and so on.');return}
    if(entered.length+a.length>MAX_URL_GROUPS){setError('A collection supports up to 200 URL pairs.');return}
    if([...a,...b].some(value=>!httpUrl(value))){setError('Each line must contain a valid HTTP(S) URL without credentials.');return}
    onChange([...entered,...a.map((reference,i)=>({reference,targets:[b[i]]}))]);setLeft('');setRight('');setError('')
  }
  return <div className="space-y-2" data-url-pair-editor="">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-zinc-400">Match URLs by row. The next row appears automatically. Empty rows are ignored.</p>
      <span className="text-xs text-zinc-400 tabular-nums">{entered.length} pairs · {entered.reduce((n,g)=>n+g.targets.filter(t=>t.trim()).length,0)} comparisons</span>
    </div>
    <PageAuthBulk {...auth.bulk}/>
    <details className="options"><summary>Paste two URL lists</summary><p className="field-description">Pairs are matched by line number, not sorted. Review the generated mappings before running.</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="field-label">Reference URLs<textarea rows={4} value={left} onChange={e=>setLeft(e.target.value)} placeholder={'https://reference.example.com/\nhttps://reference.example.com/contact'}/></label>
        <label className="field-label">Matching target URLs<textarea rows={4} value={right} onChange={e=>setRight(e.target.value)} placeholder={'https://target.example.com/\nhttps://target.example.com/contact'}/></label>
      </div>
      <button type="button" className="btn btn-outline btn-small" onClick={paste}>Add paired URLs</button>{error&&<p className="alert-error mt-2" role="alert">{error}</p>}
    </details>
    <div className="rounded-md border border-white/10 url-editor-scroll">
      <div role="table" aria-label="Paired URLs" className="url-pair-table">
        <div role="rowgroup">
          <div role="row" className="url-pair-grid-row url-pair-grid-header">
            <div role="columnheader">#</div><div role="columnheader">Reference URL</div><div role="columnheader">Target URL(s)</div><div role="columnheader" className="text-center">With auth</div><div role="columnheader" className="text-center">Without auth</div><div role="columnheader">Actions</div>
          </div>
        </div>
        <div role="rowgroup" data-url-pair-rows="">
          {rows.map((group,index)=>{
            const key=rowKey(group,index),placeholder=index>=draft.length
            return <UrlPairRow key={key} group={group} index={index} placeholder={placeholder} showErrors={showErrors} authRow={auth.rows[index]} onAuthChange={mode=>{const row=auth.rows[index];if(row)auth.change([row.url],mode)}} onChange={next=>changeRow(index,next,key)} onRemove={()=>onChange(removeUrlEditorRow(draft,index))}/>
          })}
        </div>
      </div>
    </div>
  </div>
}
