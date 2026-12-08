import {assignedAuth,pageAuthMode,type AuthAssignments,type PageAuthMode} from '../../packages/core/src/auth'
import {httpUrl} from '../../packages/core/src/url-groups'
import type {UrlGroup} from '../../packages/core/src/profiles'

export interface PageAuthRow {url:string;mode:PageAuthMode;canAuth:boolean;mixed:boolean}
export function pageAuthRow(a:AuthAssignments|undefined,reference:string,targets:string[]):PageAuthRow|undefined{
 const url=httpUrl(reference)?.href,validTargets=targets.filter(t=>t.trim()).map(t=>httpUrl(t)?.href)
 if(!url||!validTargets.length||validTargets.some(t=>!t))return undefined
 const hasReference=!!assignedAuth(a,'reference',url)
 const count=validTargets.filter(t=>hasReference||!!assignedAuth(a,'target',t!)).length
 const explicit=pageAuthMode(a,url)
 return {url,mode:explicit??(count?'authenticated':'anonymous'),canAuth:count===validTargets.length,mixed:!explicit&&count>0&&count<validTargets.length}
}
export function sharedPageGroup(reference:string,targets:string[],path:string):UrlGroup{
 const clean=path.trim()
 if(!clean.startsWith('/')||clean.startsWith('//'))return {reference:'',targets:[]}
 const build=(base:string)=>{const u=httpUrl(base);if(!u)return '';try{const full=new URL(clean,u);return full.origin===u.origin?full.href:''}catch{return ''}}
 const urls=targets.filter(t=>t.trim()).map(build)
 return {reference:urls.some(t=>!t)?'':build(reference),targets:urls}
}
export function pageAuthControls(authentication:AuthAssignments|undefined,groups:UrlGroup[],onChange:(a:AuthAssignments)=>void){
 const a=authentication??{}
 // Repeated reference URLs share a choice, so assess all of their targets.
 const combined=new Map<string,string[]>()
 for(const g of groups){const url=httpUrl(g.reference)?.href;if(url)combined.set(url,[...(combined.get(url)??[]),...g.targets.filter(t=>t.trim())])}
 const rows=groups.map(g=>{const url=httpUrl(g.reference)?.href;return url?pageAuthRow(a,url,combined.get(url)??[]):undefined})
 const valid=rows.filter((p):p is PageAuthRow=>!!p),urls=[...new Set(valid.map(p=>p.url))]
 function change(selected:string[],mode:PageAuthMode|undefined){
  const keys=new Set(selected)
  const next=(a.pageModes??[]).filter(p=>!keys.has(p.url))
  if(mode)next.push(...[...keys].map(url=>({url,mode})))
  onChange({...a,pageModes:next.length?next:undefined})
 }
 return {rows,change,bulk:{available:urls.length>0,canAuth:urls.length>0&&valid.every(p=>p.canAuth),hasChoices:!!a.pageModes?.length,onChange:(mode:PageAuthMode|undefined)=>mode?change(urls,mode):onChange({...a,pageModes:undefined})}}
}
export function PageAuthBulk({available,canAuth,hasChoices,onChange}:{available:boolean;canAuth:boolean;hasChoices:boolean;onChange:(mode:PageAuthMode|undefined)=>void}){
 return <div className="flex flex-wrap items-center gap-1.5 text-xs">
 <button type="button" className="btn btn-outline btn-small" disabled={!canAuth} onClick={()=>onChange('authenticated')}>All with auth</button>
 <button type="button" className="btn btn-outline btn-small" disabled={!available} onClick={()=>onChange('anonymous')}>All without auth</button>
 <button type="button" className="btn btn-outline btn-small" disabled={!canAuth} onClick={()=>onChange('both')}>All both</button>
 <button type="button" className="btn btn-plain btn-small" disabled={!hasChoices} onClick={()=>onChange(undefined)}>Use defaults</button>
 </div>
}
export function PageAuthCells({row,label,onChange}:{row?:PageAuthRow;label:string;onChange:(mode:PageAuthMode)=>void}){
 const withAuth=!!row&&row.mode!=='anonymous',withoutAuth=!!row&&row.mode!=='authenticated'
 return <>
 <div role="cell" className="page-auth-cell" title={row?.mixed?'Existing mixed per-side assignments':withAuth&&!row?.canAuth?'Assign a profile or choose without auth':undefined}>
 <input type="checkbox" aria-label={'With auth: '+label} checked={withAuth} disabled={!row||(!row.canAuth&&!withAuth)||(withAuth&&!withoutAuth)} onChange={e=>onChange(e.target.checked?(withoutAuth?'both':'authenticated'):'anonymous')}/>
 </div>
 <div role="cell" className="page-auth-cell">
 <input type="checkbox" aria-label={'Without auth: '+label} checked={withoutAuth} disabled={!row||(withoutAuth&&!withAuth)} onChange={e=>onChange(e.target.checked?(withAuth?'both':'anonymous'):'authenticated')}/>
 </div></>
}
