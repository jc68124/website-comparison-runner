import {authVariantLabel} from './auth'
import {hasNavigationWarnings,hasHttpFailure} from './navigation'
import {browserPairLabel,resultKey,type CaseResult} from './profiles'
export type ReviewFilter='all'|'changed'|'visual'|'dom'|'warnings'|'redirects'|'http'|'errors'|'unreviewed'|'reviewed'|'expected'|'unexpected'|'unchanged'|'authenticated'|'anonymous'
export type ReviewSort='original'|'visual'|'dom'|'page'
export interface ReviewItem {index:number;row:CaseResult;changed:boolean;warning:boolean;http:boolean;redirect:boolean;error:boolean;expected:boolean;unexpected:boolean;reviewed:boolean;unreviewed:boolean;unchanged:boolean}
export function reviewItems(rows:readonly CaseResult[],approved:readonly string[]=[],reviewed:readonly string[]=[]):ReviewItem[]{
  const expectedKeys=new Set(approved),reviewedKeys=new Set(reviewed)
  return rows.map((row,index)=>{
    const c=row.comparison,key=resultKey(row),changed=!!(c&&(c.visual.changedPixels||c.dom.length)),warning=hasNavigationWarnings(c),error=!!row.error
    const http=!!c&&hasHttpFailure(c),redirect=!!c&&[...(c.navigationWarnings?.reference??[]),...(c.navigationWarnings?.target??[])].some(i=>i.kind==='redirect'||i.kind==='url-changed')
    const expected=!!c&&expectedKeys.has(key),done=!!c&&reviewedKeys.has(key)
    return {index,row,changed,warning,http,redirect,error,expected,unexpected:done&&!expected,reviewed:done,unreviewed:!!c&&(changed||warning)&&!done&&(!expected||warning),unchanged:!!c&&!changed&&!warning&&!error}
  })
}
export function filterReview(items:readonly ReviewItem[],filter:ReviewFilter,sort:ReviewSort,query:string,browser:string):ReviewItem[]{
  const q=query.trim().toLowerCase()
  return items.filter(i=>{
    if(browser!=='all'&&browserPairLabel(i.row.referenceBrowser,i.row.targetBrowser)!==browser)return false
    if(q&&![i.row.label,i.row.target,i.row.error??'',i.row.authMode?authVariantLabel(i.row.authMode):'',...(i.row.comparison?.navigationWarnings?.reference??[]).map(v=>v.message),...(i.row.comparison?.navigationWarnings?.target??[]).map(v=>v.message)].some(s=>s.toLowerCase().includes(q)))return false
    switch(filter){case 'all':return true;case 'visual':return !!i.row.comparison?.visual.changedPixels;case 'dom':return !!i.row.comparison?.dom.length;case 'warnings':return i.warning;case 'redirects':return i.redirect;case 'errors':return i.error;case 'authenticated':return i.row.authMode==='authenticated'||(!i.row.authMode&&!!(i.row.referenceAuthentication||i.row.targetAuthentication));case 'anonymous':return i.row.authMode==='anonymous'||(!i.row.authMode&&!!i.row.comparison&&!i.row.referenceAuthentication&&!i.row.targetAuthentication);default:return i[filter]}
  }).sort((a,b)=>sort==='visual'?(b.row.comparison?.visual.ratio??-1)-(a.row.comparison?.visual.ratio??-1)||a.index-b.index:sort==='dom'?(b.row.comparison?.dom.length??-1)-(a.row.comparison?.dom.length??-1)||a.index-b.index:sort==='page'?a.row.label.localeCompare(b.row.label)||a.index-b.index:a.index-b.index)
}
export function nextUnreviewed(items:readonly ReviewItem[],after?:number):ReviewItem|undefined{
  const start=after===undefined?-1:items.findIndex(i=>i.index===after)
  return [...items.slice(start+1),...items.slice(0,start<0?0:start)].find(i=>i.unreviewed&&!!i.row.referenceId&&!!i.row.targetId)
}

export type ReviewDecision='expected'|'unexpected'|'clear'
export interface ReviewDecisions {approved:string[];reviewed:string[]}
export function applyReviewDecision(current:ReviewDecisions,key:string,decision:ReviewDecision):ReviewDecisions{
 if(!['expected','unexpected','clear'].includes(decision))throw new Error('Invalid review decision')
 const approved=new Set(current.approved),reviewed=new Set(current.reviewed)
 approved.delete(key);reviewed.delete(key)
 if(decision==='expected')approved.add(key)
 if(decision!=='clear')reviewed.add(key)
 return {approved:[...approved],reviewed:[...reviewed]}
}
export type ResultStatus='expected'|'unexpected'|'needs-review'|'unchanged'|'error'|'incomplete'
export function resultStatus(item:ReviewItem):ResultStatus{
 if(item.error)return 'error'
 if(!item.row.comparison)return 'incomplete'
 if(item.expected)return 'expected'
 if(item.unexpected)return 'unexpected'
 return item.changed||item.warning?'needs-review':'unchanged'
}
export const resultStatusLabels:Record<ResultStatus,string>={expected:'Expected',unexpected:'Unexpected','needs-review':'Needs review',unchanged:'Unchanged',error:'Capture error',incomplete:'Incomplete'}
export function initialComparisonView(result:Pick<NonNullable<CaseResult['comparison']>,'visual'|'dom'>):'dom'|'side'{
 return result.visual.changedPixels===0&&result.dom.length>0?'dom':'side'
}
