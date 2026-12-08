import {reviewItems} from './review'
import {hasNavigationWarnings} from './navigation'
import type {RerunPlan} from './rerun'
import type {CaptureRequest,CaptureResult,ComparisonResult} from './index'
import type {Profile,RunState,CaseResult} from './profiles'
export interface QuickSettings {reference:CaptureRequest;target:CaptureRequest;tolerance:number}
export interface QuickOutcome {reference:CaptureResult;target:CaptureResult;result:ComparisonResult}
export interface HistoryRecord {schema:1;kind:'quick'|'collection';name:string;createdAt:number;applicationVersion:string;state:RunState;quick?:QuickSettings;profile?:Profile;parallelPages?:number;rerun?:RerunPlan;reviewed?:string[];approved:string[]}
export interface HistorySummary {id:string;kind:HistoryRecord['kind'];name:string;createdAt:number;finishedAt?:number;status:RunState['status'];total:number;completed:number;changed:number;errors:number;navigationWarnings:number;approved:number;reviewed?:number;unexpected?:number;sourceRunId?:string;browserMatrixEnabled?:boolean;browserLabels:string[];searchText:string;bytes:number}
export function summarizeHistory(record:HistoryRecord,bytes=0):HistorySummary{
  const {state}=record
  const labels=new Set<string>()
  for(const row of state.results){if(row.referenceBrowser)labels.add(row.referenceBrowser);if(row.targetBrowser)labels.add(row.targetBrowser)}
  if(record.quick){if(record.quick.reference.browser)labels.add(record.quick.reference.browser);if(record.quick.target.browser)labels.add(record.quick.target.browser)}
  if(record.profile?.browserPairs)for(const pair of record.profile.browserPairs){labels.add(pair.reference);labels.add(pair.target)}
  const searchText=[record.name,...state.results.flatMap(r=>[r.label,r.target]),record.quick?.reference.url,record.quick?.target.url,record.profile?.reference,...(record.profile?.targets??[]),...(record.profile?.groups??[]).flatMap(g=>[g.reference,...g.targets])].filter(Boolean).join(' ').toLowerCase()
  return {id:state.id,kind:record.kind,name:record.name,createdAt:record.createdAt,finishedAt:state.finishedAt,status:state.status,total:state.total,completed:state.completed,changed:state.results.filter(r=>r.comparison&&(r.comparison.visual.changedPixels>0||r.comparison.dom.length>0)).length,errors:state.results.filter(r=>r.error).length,navigationWarnings:state.results.filter(r=>hasNavigationWarnings(r.comparison)).length,approved:record.approved.length,reviewed:record.reviewed?.length??0,unexpected:reviewItems(state.results,record.approved,record.reviewed??[]).filter(i=>i.unexpected).length,sourceRunId:record.rerun?.sourceRunId,browserMatrixEnabled:state.browserMatrixEnabled,browserLabels:[...labels],searchText,bytes}
}
export function summaryResult(row:CaseResult):CaseResult{return row.comparison?{...row,comparison:{...row.comparison,visual:{...row.comparison.visual,diff:'',mask:undefined}}}:row}
