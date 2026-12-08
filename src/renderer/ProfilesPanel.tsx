import { useEffect,useRef,useState } from 'react'
import {ResultsReview,ReviewInspectorActions,useResultsReview} from './ResultsReview'
import { runStatusLabels } from '../../packages/core/src/presentation'
import { useBrowserInventory } from './BrowserInventory'
import { BrowserSelect } from './BrowserSelect'
import { CollectionProgress } from './CollectionProgress'
import { preferredBrowser,browsersReady,type BrowserId } from '../../packages/core/src/browsers'
import { BrowserMatrix } from './BrowserMatrix'
import { ResultsWorkspace, WorkspaceProgress } from './ResultsWorkspace'
import { ComparisonInspector } from './ComparisonInspector'
import { ColourTolerance } from './ColourTolerance'
import { normalizeUrlGroups,isBlankUrlGroup } from '../../packages/core/src/url-groups'
import {CollectionAuthentication} from './CollectionAuthentication'
import { UrlPairs } from './UrlPairs'
import { JourneyEditor } from './JourneyEditor'
import { isMatrixRun, resultKey, defaultProfile, planProfile, type Profile, type CaseResult, type RunState } from '../../packages/core/src/profiles'
const newCollection=():Profile=>({...defaultProfile,name:'New collection',mode:'urls',groups:[{reference:'',targets:['']}]})
function loadProfiles():Profile[]{try{const data=JSON.parse(localStorage.getItem('profiles')??'[]');return Array.isArray(data)?data:[]}catch{return []}}
export function ProfilesPanel({initialRun,initialResults=false}:{initialRun?:{profile:Profile;concurrency:number};initialResults?:boolean}={}){
  const inventory=useBrowserInventory()
  const [saved,setSaved]=useState(loadProfiles)
  const [profile,setProfile]=useState<Profile>(()=>initialRun?.profile??newCollection())
  const [savedName,setSavedName]=useState('')
  // Different editors must never share a sibling key. Reset local drafts only
  // when switching collections, not when editing the name or saving a profile.
  const [editorRevision,setEditorRevision]=useState(0)
  const [savedFeedback,setSavedFeedback]=useState('')
  const [showResults,setShowResults]=useState(initialResults)
  const [state,setState]=useState<RunState|null>(null)
  const [concurrency,setConcurrency]=useState(initialRun?.concurrency??4)
  const [discovering,setDiscovering]=useState(false)
  const [starting,setStarting]=useState(false)
  const busy=discovering||starting||state?.status==='running'
  const [approved,setApproved]=useState<string[]>([])
  const [reviewed,setReviewed]=useState<string[]>([])
  const [loadedReview,setLoadedReview]=useState('')
  const [reviewSaving,setReviewSaving]=useState(false)
  const approvalRun=useRef('')
  const approvalRevision=useRef(0)
  const model=useResultsReview(state,approved,reviewed)
  async function decision(row:CaseResult,checked:boolean,kind:'expected'|'reviewed'){
    if(!state||reviewSaving||loadedReview!==state.id)return
    setReviewSaving(true);setError('')
    const id=state.id,revision=approvalRevision.current,key=resultKey(row),current=kind==='expected'?approved:reviewed
    const next=checked?[...new Set([...current,key])]:current.filter(k=>k!==key)
    try{const keys=await (kind==='expected'?window.desktop.approveHistory(id,next):window.desktop.reviewHistory(id,next));if(approvalRevision.current===revision)(kind==='expected'?setApproved:setReviewed)(keys)}catch(e){if(approvalRevision.current===revision)setError(errorMessage(e))}finally{setReviewSaving(false)}
  }
  const [selected,setSelected]=useState<CaseResult>()
  const [inspecting,setInspecting]=useState(false)
  const [inspection,setInspection]=useState<import('../../packages/core/src/index').ComparisonResult>()
  const [images,setImages]=useState<import('../../packages/core/src/index').CaptureResult[]>([])
  const [error,setError]=useState('')
  const [showPairErrors,setShowPairErrors]=useState(false)
  const errorMessage=(e:unknown)=>e instanceof Error?e.message:String(e)
  const matrixEnabled=isMatrixRun(profile)
  const singleBrowser=profile.browserPairs?.[0]?.reference??preferredBrowser(inventory)
  const pairs=matrixEnabled?(profile.browserPairs??[]):singleBrowser?[{reference:singleBrowser,target:singleBrowser}]:[]
  const canRun=browsersReady(inventory,pairs.flatMap(pair=>[pair.reference,pair.target]))
  const discoveryBrowser=pairs[0]?.reference
  const resolvedProfile:Profile={...profile,browserMatrixEnabled:matrixEnabled,browserPairs:pairs.length||matrixEnabled?pairs:undefined}
  function selectBrowser(browser:BrowserId){setProfile(p=>({...p,browserPairs:[{reference:browser,target:browser}],browserMatrixEnabled:false}));setSavedFeedback('')}
  function toggleMatrix(enabled:boolean){setProfile(p=>({...p,browserMatrixEnabled:enabled,browserPairs:enabled?pairs:singleBrowser?[{reference:singleBrowser,target:singleBrowser}]:undefined}));setSavedFeedback('')}
  function patch<K extends keyof Profile>(key:K,value:Profile[K]){setSavedFeedback('');setError('');setProfile(p=>({...p,[key]:value}))}
  function prepare():Profile{setShowPairErrors(true);const clean=resolvedProfile.mode==='urls'?{...resolvedProfile,groups:normalizeUrlGroups(resolvedProfile.groups)}:resolvedProfile;planProfile(clean);return clean}
  function save(){try{const clean=prepare();if(saved.some(p=>p.name===profile.name&&p.name!==savedName))throw new Error('A collection already uses that name');const next=[...saved.filter(p=>p.name!==savedName),clean];localStorage.setItem('profiles',JSON.stringify(next));setSaved(next);setSavedName(profile.name);setSavedFeedback('Collection saved');setShowPairErrors(false);setError('')}catch(e){setError(errorMessage(e))}}
  useEffect(()=>{
    let alive=true,pending=false
    async function poll(){if(pending)return;pending=true;const revision=approvalRevision.current
      try{const value=await window.desktop.runState();if(!alive||revision!==approvalRevision.current||!value)return
        setState(value)
        if(value.status!=='running'&&approvalRun.current!==value.id){approvalRun.current=value.id
          try{const record=await window.desktop.loadHistory(value.id);if(alive&&approvalRevision.current===revision&&approvalRun.current===value.id){setApproved(record.approved);setReviewed(record.reviewed??[]);setLoadedReview(value.id)}}catch{if(alive&&approvalRun.current===value.id)approvalRun.current=''}
        }
      }catch(e){if(alive)setError(String(e))}finally{pending=false}
    }
    void poll();const timer=setInterval(()=>void poll(),1000);return()=>{alive=false;clearInterval(timer)}
  },[])
  function resetRun(){approvalRevision.current++;approvalRun.current='';setLoadedReview('');setApproved([]);setReviewed([]);setSelected(undefined);setInspection(undefined);setImages([]);setError('')}
  async function startRun(start:()=>Promise<string>){
    setStarting(true);resetRun()
    try{const id=await start();approvalRevision.current++;approvalRun.current='';const latest=await window.desktop.runState();if(latest?.id!==id)throw new Error('Could not locate started run');setState(latest);setShowResults(true)}catch(e){setError(errorMessage(e))}finally{setStarting(false)}
  }
  async function run(){if(!canRun)return;let clean:Profile;try{clean=prepare()}catch(e){setError(errorMessage(e));return}setShowPairErrors(false);await startRun(()=>window.desktop.startRun(clean,concurrency))}
  async function inspect(row:CaseResult){if(!row.referenceId||!row.targetId||!row.comparison)return;setInspecting(true);setSelected(row);setInspection(undefined);setImages([]);setError('');try{const [a,b,result]=await Promise.all([window.desktop.loadCapture(row.referenceId),window.desktop.loadCapture(row.targetId),window.desktop.compare(row.referenceId,row.targetId,state?.tolerance??profile.tolerance)]);setImages([a,b]);setInspection({...row.comparison,navigationWarnings:row.comparison.navigationWarnings??result.navigationWarnings,visual:{...row.comparison.visual,diff:result.visual.diff,mask:result.visual.mask}})}catch(e){setSelected(undefined);setError(errorMessage(e))}finally{setInspecting(false)}}
  async function rerun(indices:number[],reuseReference:boolean){if(!state||state.status==='running'||loadedReview!==state.id)return;const sourceRunId=state.id;await startRun(()=>window.desktop.rerunSelected({sourceRunId,indices,reuseReference}))}
  const reviewActions={disabled:!!busy||inspecting||reviewSaving,canReview:!!state&&state.status!=='running'&&!state.historyError&&loadedReview===state.id,canApprove:true,onInspect:(row:CaseResult)=>void inspect(row),onReviewed:(row:CaseResult,checked:boolean)=>void decision(row,checked,'reviewed'),onExpected:(row:CaseResult,checked:boolean)=>void decision(row,checked,'expected'),onRerun:(indices:number[],reuse:boolean)=>void rerun(indices,reuse)}
  const urlComparisons=profile.mode==='urls'?(profile.groups??[]).filter(g=>!isBlankUrlGroup(g)).reduce((n,g)=>n+g.targets.filter(t=>t.trim()).length,0):profile.paths.length*profile.targets.length
  return <section className="card p-2.5 space-y-2"><h2 className="text-base font-semibold text-white">URL collections</h2><p className="field-description">Save a collection of URL comparisons and rerun it whenever needed.</p><fieldset disabled={busy} className="space-y-2 disabled:opacity-70">
    <div className="grid grid-cols-2 items-end gap-2"><label className="field-label">Saved collection<select aria-label="Saved collection" value={savedName} onChange={e=>{const p=saved.find(s=>s.name===e.target.value);setSavedName(e.target.value);setEditorRevision(n=>n+1);setSavedFeedback('');setProfile(structuredClone(p??newCollection()));setShowPairErrors(false);setError('')}} className="w-full"><option value="">Create new collection</option>{saved.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}</select></label>
    <label className="field-label">Collection name<input className="block w-full" value={profile.name} onChange={e=>patch('name',e.target.value)}/></label></div>
    <div className="collection-actions"><button onClick={save} className="btn btn-outline">Save collection</button><button disabled={inspecting||reviewSaving||!canRun||!Number.isInteger(concurrency)||concurrency<1||concurrency>8} onClick={()=>void run()} className="btn btn-primary">{busy?'Running…':'Run collection'}</button>{savedFeedback&&<span role="status" className="self-center text-xs text-emerald-300">{savedFeedback}</span>}{savedName&&<button type="button" className="btn btn-danger btn-small ml-auto" onClick={()=>{if(!window.confirm('Delete saved collection? Captures will be retained.'))return;const next=saved.filter(p=>p.name!==savedName);localStorage.setItem('profiles',JSON.stringify(next));setSaved(next);setSavedName('');setEditorRevision(n=>n+1);setProfile(newCollection());setSavedFeedback('');setShowPairErrors(false);setError('')}}>Delete collection</button>}</div>
    {error&&!showResults&&<div role="alert" className="alert-error flex flex-wrap items-center justify-between gap-2"><span>{error}</span>{showPairErrors&&profile.mode==='urls'&&/^Row \d+:/.test(error)&&<button type="button" className="btn btn-outline btn-small" onClick={()=>{const field=document.querySelector<HTMLInputElement>('.url-pair-table input[aria-invalid=true]');field?.focus();field?.scrollIntoView({block:'center'})}}>Go to invalid URL</button>}</div>}
    <div className="flex flex-wrap gap-2" aria-label="URL pairing mode"><button type="button" className="btn btn-outline" aria-pressed={profile.mode==='urls'} onClick={()=>setProfile(p=>({...p,mode:'urls',groups:p.groups??[{reference:'',targets:['']}]}))}>Paired URLs</button><button type="button" className="btn btn-outline" aria-pressed={profile.mode!=='urls'} onClick={()=>patch('mode','paths')}>Shared page paths</button></div>
    {profile.mode==='urls'?<UrlPairs key={'urls-'+editorRevision} groups={profile.groups??[]} onChange={groups=>patch('groups',groups)} showErrors={showPairErrors}/>:<div className="space-y-2"><p className="field-description">Compare the same page paths across multiple websites.</p>    <label className="field-label">Reference URL<input className="block w-full" value={profile.reference} onChange={e=>patch('reference',e.target.value)}/></label>
    <div className="grid grid-cols-2 gap-2"><label className="field-label">Target URLs (one per line)<textarea className="block w-full" rows={3} value={profile.targets.join('\n')} onChange={e=>patch('targets',e.target.value.split('\n'))}/></label>
    <label className="field-label">Page paths (one per line)<textarea className="block w-full" rows={4} value={profile.paths.join('\n')} onChange={e=>patch('paths',e.target.value.split('\n'))}/></label></div>
    <div className="flex gap-2"><button className="btn btn-outline btn-small" disabled={!browsersReady(inventory,[discoveryBrowser])} onClick={async()=>{setDiscovering(true);try{const paths=await window.desktop.discover(profile.reference,50,discoveryBrowser);patch('paths',[...new Set([...profile.paths,...paths])]);setError('')}catch(e){setError(String(e))}finally{setDiscovering(false)}}}>{discovering?'Discovering…':'Discover internal links'}</button><label className="btn btn-outline btn-small cursor-pointer">Import text / CSV<input className="sr-only" type="file" accept=".txt,.csv" onChange={async e=>{const file=e.target.files?.[0];if(file){try{if(file.size>100000)throw new Error('Import too large');const rows=(await file.text()).split(/\r?\n/).map(s=>s.trim().replace(/^"|"$/g,'')).filter(s=>s.startsWith('/')&&!s.startsWith('//'));patch('paths',[...new Set([...profile.paths,...rows])].slice(0,200))}catch(error){setError(String(error))}}e.target.value=''}}/></label></div></div>}
    <CollectionAuthentication key={'auth-'+editorRevision} profile={profile} onChange={value=>patch('authentication',value)}/>
    <section className="options border border-white/10 rounded-md p-2 space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">Browser selection</h3><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={matrixEnabled} onChange={e=>toggleMatrix(e.target.checked)}/> Enable browser matrix</label></div>{matrixEnabled?<BrowserMatrix pairs={pairs} comparisons={urlComparisons} onChange={pairs=>patch('browserPairs',pairs)}/>:<div className="max-w-80"><BrowserSelect label="Browser for all comparisons" value={singleBrowser} onChange={selectBrowser}/></div>}</section>
    <div className="flex flex-wrap items-end gap-2"><label className="field-label">Width <input className="max-w-24" type="number" value={profile.viewport.width} onChange={e=>patch('viewport',{...profile.viewport,width:Number(e.target.value)})}/></label><label className="field-label">Height <input className="max-w-24" type="number" value={profile.viewport.height} onChange={e=>patch('viewport',{...profile.viewport,height:Number(e.target.value)})}/></label><label><input type="checkbox" checked={profile.fullPage} onChange={e=>patch('fullPage',e.target.checked)}/> Full page</label></div>
    <details className="options"><summary>Visual comparison settings · {Math.round(profile.tolerance*100)}% colour tolerance</summary><ColourTolerance value={profile.tolerance} onChange={value=>patch('tolerance',value)}/></details><details className="options"><summary className="cursor-pointer">Dynamic content rules</summary><label className="field-label">Mask selectors (one per line)<textarea className="block w-full" value={profile.rules?.maskSelectors.join('\n')??''} onChange={e=>patch('rules',{maskSelectors:e.target.value.split('\n').filter(Boolean),ignoreAttributes:profile.rules?.ignoreAttributes??[],readySelector:profile.rules?.readySelector,steps:profile.rules?.steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/></label><label className="field-label">Ignore DOM attributes (comma separated)<input className="block w-full" value={profile.rules?.ignoreAttributes.join(',')??''} onChange={e=>patch('rules',{maskSelectors:profile.rules?.maskSelectors??[],ignoreAttributes:e.target.value.split(',').filter(Boolean),readySelector:profile.rules?.readySelector,steps:profile.rules?.steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/></label><label className="field-label">Wait for visible selector<input className="block w-full" value={profile.rules?.readySelector??''} onChange={e=>patch('rules',{maskSelectors:profile.rules?.maskSelectors??[],ignoreAttributes:profile.rules?.ignoreAttributes??[],readySelector:e.target.value||undefined,steps:profile.rules?.steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/></label></details><JourneyEditor key={'journey-'+editorRevision} steps={profile.rules?.steps??[]} onChange={steps=>patch('rules',{maskSelectors:profile.rules?.maskSelectors??[],ignoreAttributes:profile.rules?.ignoreAttributes??[],readySelector:profile.rules?.readySelector,steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/><details className="options space-y-2"><summary>Advanced comparison checks</summary><label className="block"><input type="checkbox" checked={profile.rules?.compareStyles??false} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,compareStyles:e.target.checked})}/> Computed styles</label><label className="block"><input type="checkbox" checked={profile.rules?.compareLayout??false} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,compareLayout:e.target.checked})}/> Element positions and dimensions</label><label className="field-label max-w-48">Layout tolerance (px) <input type="number" min="0" max="100" step="0.5" value={profile.rules?.layoutTolerance??1} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,layoutTolerance:Number(e.target.value)})}/></label></details><label className="field-label max-w-40">Parallel pages <input type="number" min="1" max="8" step="1" value={concurrency} onChange={e=>setConcurrency(Number(e.target.value))}/></label><p className="field-description">Higher parallelism can speed up collections but uses more CPU and memory. Start with 4, or reduce it for large pages or slower websites.</p></fieldset>
    {state&&<div className="flex items-center justify-between gap-2"><span className="text-xs text-zinc-400">Last run: {runStatusLabels[state.status]} · {state.completed} / {state.total}</span><button className="btn btn-outline" onClick={()=>setShowResults(true)}>View collection results</button></div>}
    {showResults&&<ResultsWorkspace title="Collection results" onBack={()=>setShowResults(false)} busy={inspecting||reviewSaving||starting}>
      {inspecting?<WorkspaceProgress stage="Opening comparison…"/>:selected&&inspection&&images.length===2?<><div className="inspector-toolbar flex flex-wrap items-center gap-2"><button className="btn btn-outline btn-small" onClick={()=>{setSelected(undefined);setInspection(undefined);setImages([])}}>← All comparisons</button><span className="truncate text-xs text-zinc-400 flex-1">{selected.label} → {selected.target}</span><ReviewInspectorActions model={model} row={selected} actions={reviewActions}/></div>{error&&<p className="alert-error m-2" role="alert">{error}</p>}<ComparisonInspector key={inspection.referenceId+inspection.targetId} reference={images[0]} target={images[1]} result={inspection}/></>:<>
      {state&&<CollectionProgress state={state} onCancel={()=>void window.desktop.cancelRun().catch(e=>setError(String(e)))}/>}
      <div className="result-scroll p-2.5 space-y-2">{error&&<p role="alert" className="alert-error">{error}</p>}{state?<><ResultsReview model={model} state={state} actions={reviewActions}/>{state.status!=='running'&&<button className="btn btn-outline" disabled={reviewSaving||starting||(!state.historyError&&loadedReview!==state.id)} onClick={()=>void window.desktop.exportReport(approved).catch(e=>setError(String(e)))}>Export HTML evidence</button>}</>:<p className="text-zinc-400">Loading run…</p>}</div></>}
    </ResultsWorkspace>}
  </section>
}
