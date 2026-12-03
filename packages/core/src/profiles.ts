import { validateCaptureRequest, type CaptureRequest, type CaptureRules, type ComparisonResult } from './index'
export interface Profile { name:string; reference:string; targets:string[]; paths:string[]; viewport:CaptureRequest['viewport']; fullPage:boolean; tolerance:number; rules?:CaptureRules }
export interface ComparisonCase { label:string; reference:CaptureRequest; targets:CaptureRequest[] }
export interface CaseResult { label:string; target:string; referenceId?:string; targetId?:string; comparison?:ComparisonResult; error?:string }
export const defaultProfile:Profile={name:'New profile',reference:'https://example.com',targets:['https://example.org'],paths:['/'],viewport:{width:1440,height:900},fullPage:true,tolerance:0.1}
export function planProfile(p:Profile):ComparisonCase[]{
  if(!p||typeof p.name!=='string'||!Array.isArray(p.paths)||!Array.isArray(p.targets)||p.paths.length<1||p.paths.length>200||p.targets.length<1||p.targets.length>10)throw new Error('Specify 1–200 paths and 1–10 targets')
  if(!Number.isFinite(p.tolerance)||p.tolerance<0||p.tolerance>1)throw new Error('Invalid tolerance')
  const build=(base:string,path:string)=>{const u=new URL(base);const full=new URL(path,u);if(full.origin!==u.origin)throw new Error('Page paths must stay on their own website');return validateCaptureRequest({url:full.href,viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})}
  return p.paths.map(path=>({label:path,reference:build(p.reference,path),targets:p.targets.map(t=>build(t,path))}))
}

export interface RunState { id:string; status:'running'|'completed'|'cancelled'|'failed'; total:number; completed:number; results:CaseResult[]; error?:string }

export function resultKey(r:CaseResult):string{return (r.referenceId??'')+':'+(r.targetId??'')}
