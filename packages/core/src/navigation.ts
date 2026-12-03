import type {CaptureManifest,CaptureResult,ComparisonResult} from './index'
export interface DocumentResponse {url:string;status:number;redirectFrom?:string;redirectTo?:string}
export interface NavigationIssue {kind:'redirect'|'http-status'|'url-changed';message:string}
export interface NavigationWarnings {reference:NavigationIssue[];target:NavigationIssue[]}
export function isOkStatus(status:number){return status>=200&&status<300}
function sameDocument(a:string,b:string){try{const left=new URL(a),right=new URL(b);left.hash='';right.hash='';return left.href===right.href}catch{return a===b}}
export function describeNavigation(requestedUrl:string,finalUrl:string,responses:readonly DocumentResponse[],hasJourney=false):NavigationIssue[]{
  const issues:NavigationIssue[]=[]
  const redirects=responses.filter(r=>r.redirectTo!==undefined)
  if(redirects.length)issues.push({kind:'redirect',message:'HTTP redirect: '+redirects.map(r=>r.status+' '+r.url+' → '+r.redirectTo).join('; ')+'. Captured: '+finalUrl})
  // Redirect responses that were actually followed are described above.
  for(const r of responses){if(!isOkStatus(r.status)&&r.redirectTo===undefined)issues.push({kind:'http-status',message:'HTTP '+r.status+' — '+r.url+'. Captured: '+finalUrl})}
  if(!sameDocument(requestedUrl,finalUrl)&&!redirects.length&&!hasJourney)issues.push({kind:'url-changed',message:'Requested: '+requestedUrl+' · Captured: '+finalUrl})
  return issues
}
export function captureNavigationIssues(capture:Pick<CaptureResult,'manifest'|'status'>):NavigationIssue[]{
  const m=capture.manifest
  if(m.navigationIssues!==undefined)return m.navigationIssues
  // Older snapshots only recorded final URL and the original goto status.
  return describeNavigation(m.requestedUrl,m.finalUrl,[{url:m.finalUrl,status:capture.status}],!!m.rules?.steps?.length)
}
export function manifestNavigationIssues(m:CaptureManifest):NavigationIssue[]{
  return m.navigationIssues??describeNavigation(m.requestedUrl,m.finalUrl,m.httpStatus===undefined?[]:[{url:m.finalUrl,status:m.httpStatus}],!!m.rules?.steps?.length)
}
export function navigationWarnings(a:CaptureResult,b:CaptureResult):NavigationWarnings{return {reference:captureNavigationIssues(a),target:captureNavigationIssues(b)}}
export function hasNavigationWarnings(result:ComparisonResult|undefined):boolean{return !!(result?.navigationWarnings?.reference.length||result?.navigationWarnings?.target.length)}
export function hasHttpFailure(result:ComparisonResult):boolean{return [...(result.navigationWarnings?.reference??[]),...(result.navigationWarnings?.target??[])].some(issue=>issue.kind==='http-status')}
