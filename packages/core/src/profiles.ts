import { validateCaptureRequest, type CaptureRequest, type CaptureRules, type ComparisonResult } from './index'
export interface UrlGroup { reference:string; targets:string[] }
export interface Profile { mode?:'paths'|'urls'; groups?:UrlGroup[]; name:string; reference:string; targets:string[]; paths:string[]; viewport:CaptureRequest['viewport']; fullPage:boolean; tolerance:number; rules?:CaptureRules }
export interface ComparisonCase { label:string; reference:CaptureRequest; targets:CaptureRequest[] }
export interface CaseResult { label:string; target:string; referenceId?:string; targetId?:string; comparison?:ComparisonResult; error?:string }
export const defaultProfile:Profile={name:'New profile',reference:'https://example.com',targets:['https://example.org'],paths:['/'],viewport:{width:1440,height:900},fullPage:true,tolerance:0.1}
export function planProfile(p:Profile):ComparisonCase[]{
  if(!p||typeof p.name!=='string'||!p.name.trim())throw new Error('Name is required')
  if(!Number.isFinite(p.tolerance)||p.tolerance<0||p.tolerance>1)throw new Error('Invalid tolerance')
  if(p.mode==='urls'){
    if(!Array.isArray(p.groups)||p.groups.length<1||p.groups.length>200)throw new Error('Specify 1–200 URL groups')
    const request=(url:string)=>validateCaptureRequest({url,viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})
    return p.groups.map((group,i)=>{
      if(!group||!Array.isArray(group.targets)||group.targets.length<1||group.targets.length>10)throw new Error('Each URL group requires 1–10 targets')
      const reference=request(group.reference),targets=group.targets.map(request)
      if(new Set(targets.map(t=>t.url)).size!==targets.length)throw new Error('Duplicate target in URL group '+(i+1))
      return {label:reference.url,reference,targets}
    })
  }
  if(p.mode!==undefined&&p.mode!=='paths')throw new Error('Invalid collection mode')
  if(!Array.isArray(p.paths)||!Array.isArray(p.targets)||p.paths.length<1||p.paths.length>200||p.targets.length<1||p.targets.length>10)throw new Error('Specify 1–200 paths and 1–10 targets')
  const build=(base:string,path:string)=>{const u=new URL(base);const full=new URL(path,u);if(full.origin!==u.origin)throw new Error('Page paths must stay on their own website');return validateCaptureRequest({url:full.href,viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})}
  return p.paths.map(path=>({label:path,reference:build(p.reference,path),targets:p.targets.map(t=>build(t,path))}))
}

export interface RunState { tolerance?:number; id:string; status:'running'|'completed'|'cancelled'|'failed'; total:number; completed:number; results:CaseResult[]; error?:string }

export function resultKey(r:CaseResult):string{return (r.referenceId??'')+':'+(r.targetId??'')}
