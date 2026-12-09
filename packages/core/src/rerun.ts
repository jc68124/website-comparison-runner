import {DOM_CAPTURE_VERSION} from './dom-capture'
import {validateCaptureRequest,type CaptureRequest,type CaptureManifest} from './index'
import {planProfile,type ComparisonCase,type CaseResult} from './profiles'
import type {HistoryRecord} from './history'
export interface RerunRequest {sourceRunId:string;indices:number[];reuseReference:boolean}
export interface RerunCase extends ComparisonCase {referenceId?:string}
export interface RerunPlan {sourceRunId:string;sourceIndices:number[];reuseReference:boolean;cases:RerunCase[]}
export interface RerunSettings {plan:RerunPlan;tolerance:number;concurrency:number;name:string;matrix:boolean}
function matches(c:ComparisonCase,row:CaseResult,target:CaptureRequest){return c.authMode===row.authMode&&c.label===row.label&&target.url===row.target&&(c.reference.browser??'chromium')===(row.referenceBrowser??'chromium')&&(target.browser??'chromium')===(row.targetBrowser??'chromium')}
export function planRerun(record:HistoryRecord,input:RerunRequest):RerunSettings{
  if(record.state.id!==input.sourceRunId||record.state.status==='running')throw new Error('Select a finished source run.')
  if(typeof input.reuseReference!=='boolean'||!Array.isArray(input.indices)||!input.indices.length||input.indices.length>10000||input.indices.some(i=>!Number.isInteger(i)||i<0||i>=record.state.results.length)||new Set(input.indices).size!==input.indices.length)throw new Error('Select valid, distinct comparison rows.')
  const source:ComparisonCase[]=record.rerun?.cases??(record.profile?planProfile(record.profile):record.quick?[{label:record.quick.reference.url,reference:record.quick.reference,targets:[record.quick.target]}]:[])
  const tolerance=record.state.tolerance??record.quick?.tolerance??record.profile?.tolerance
  if(tolerance===undefined||!Number.isFinite(tolerance)||tolerance<0||tolerance>1)throw new Error('Original comparison tolerance is unavailable.')
  const cases=new Map<string,RerunCase>()
  for(const index of input.indices){
    const row=record.state.results[index]
    const candidates=source.flatMap(c=>c.targets.filter(t=>matches(c,row,t)).map(t=>({reference:validateCaptureRequest(c.reference),target:validateCaptureRequest(t)})))
    const distinct=[...new Map(candidates.map(c=>[JSON.stringify(c),c])).values()]
    if(distinct.length!==1)throw new Error('Original capture configuration cannot be resolved for '+row.label+' → '+row.target)
    const {reference,target}=distinct[0],referenceId=input.reuseReference?row.referenceId:undefined
    if(input.reuseReference&&!referenceId)throw new Error('No saved reference for '+row.label+'. Choose fresh captures instead.')
    const key=JSON.stringify([row.label,row.authMode,reference,referenceId])
    const existing=cases.get(key)
    if(existing)existing.targets.push(target)
    else cases.set(key,{label:row.label,authMode:row.authMode,reference,referenceId,targets:[target]})
  }
  return {plan:{sourceRunId:record.state.id,sourceIndices:[...input.indices],reuseReference:input.reuseReference,cases:[...cases.values()]},tolerance,concurrency:Math.min(8,Math.max(1,record.parallelPages??4)),name:'Rerun · '+record.name,matrix:record.state.browserMatrixEnabled??false}
}
export function verifyReference(manifest:CaptureManifest,request:CaptureRequest){
  if(manifest.domCaptureVersion!==DOM_CAPTURE_VERSION)throw new Error('Saved reference uses legacy DOM capture. Choose fresh captures to compare every attribute.')
  const expected=validateCaptureRequest(request)
  if(manifest.authentication?.id!==expected.authProfileId||manifest.requestedUrl!==expected.url||(manifest.browser??'chromium')!==(expected.browser??'chromium')||manifest.viewport.width!==expected.viewport.width||manifest.viewport.height!==expected.viewport.height||manifest.fullPage!==expected.fullPage||JSON.stringify(manifest.rules)!==JSON.stringify(expected.rules))throw new Error('Saved reference no longer matches the original capture settings: '+expected.url)
}
