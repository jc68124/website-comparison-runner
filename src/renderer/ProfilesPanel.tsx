import type {DomTextMode} from '../../packages/core/src/index'
import type {ReviewDecision} from '../../packages/core/src/review'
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
import { isBlankUrlGroup } from '../../packages/core/src/url-groups'
import {CollectionList} from './CollectionList'
import {CollectionJsonDialog} from './CollectionJsonDialog'
import {normalizeCollection,importCopies,serializeCollections,convertToSharedPaths,convertToPairedUrls,parallelPages} from '../../packages/core/src/collection-config'
import {CollectionAuthentication} from './CollectionAuthentication'
import {SharedPaths} from './SharedPaths'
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
  const [editing,setEditing]=useState(!!initialRun)
  const [jsonDialog,setJsonDialog]=useState<{profiles?:Profile[];single?:boolean}>()
  // Different editors must never share a sibling key. Reset local drafts only
  // when switching collections, not when editing the name or saving a profile.
  const [editorRevision,setEditorRevision]=useState(0)
  const [savedFeedback,setSavedFeedback]=useState('')
  const [showResults,setShowResults]=useState(initialResults)
  const [state,setState]=useState<RunState|null>(null)
  const [concurrency,setConcurrency]=useState(initialRun?.concurrency??4)
  const [discovering,setDiscovering]=useState(false)
  const [starting,setStarting]=useState(false)
  const busy=discovering||starting||state?.status==='running'||!!state?.cleanupPending
  const [approved,setApproved]=useState<string[]>([])
  const [reviewed,setReviewed]=useState<string[]>([])
  const [loadedReview,setLoadedReview]=useState('')
  const [reviewSaving,setReviewSaving]=useState(false)
  const approvalRun=useRef('')
  const approvalRevision=useRef(0)
  const model=useResultsReview(state,approved,reviewed)
  async function decision(row:CaseResult,outcome:ReviewDecision):Promise<boolean>{
    if(!state||reviewSaving||loadedReview!==state.id)return false
    setReviewSaving(true);setError('')
    const id=state.id,revision=approvalRevision.current
    try{const next=await window.desktop.decideReview(id,resultKey(row),outcome);if(approvalRevision.current!==revision)return false;setApproved(next.approved);setReviewed(next.reviewed);return true}catch(e){if(approvalRevision.current===revision)setError(errorMessage(e));return false}finally{setReviewSaving(false)}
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
  function prepare():Profile{setShowPairErrors(true);return normalizeCollection({...resolvedProfile,parallelPages:concurrency})}
  function persist(next:Profile[]){localStorage.setItem('profiles',JSON.stringify(next));setSaved(next)}
  function save(){try{const clean=prepare();if(saved.some(p=>p.name.toLowerCase()===clean.name.toLowerCase()&&p.name!==savedName))throw new Error('A collection already uses that name');const next=savedName?saved.map(p=>p.name===savedName?clean:p):[...saved,clean];persist(next);setProfile(clean);setSavedName(clean.name);setSavedFeedback('Collection saved');setShowPairErrors(false);setError('');setEditing(false)}catch(e){setError(errorMessage(e))}}
  function openEditor(value?:Profile){setProfile(structuredClone(value??newCollection()));setSavedName(value?.name??'');setConcurrency(value?.parallelPages??4);setEditorRevision(n=>n+1);setSavedFeedback('');setShowPairErrors(false);setError('');setEditing(true)}
  function closeEditor(){
    const original=saved.find(p=>p.name===savedName)??newCollection()
    if((JSON.stringify(profile)!==JSON.stringify(original)||concurrency!==(original.parallelPages??4))&&!window.confirm('Discard unsaved collection changes?'))return
    setEditing(false);setError('');setSavedFeedback('');setShowPairErrors(false)
  }
  function removeCollection(value:Profile){if(!window.confirm('Delete '+value.name+'? Captures and history will be retained.'))return;try{persist(saved.filter(p=>p.name!==value.name));setSavedFeedback('Collection deleted');setError('')}catch(e){setError(errorMessage(e))}}
  function openExport(value?:Profile){try{const profiles=value?[value]:saved;serializeCollections(profiles,!!value);setJsonDialog({profiles,single:!!value});setError('')}catch(e){setError(errorMessage(e))}}
  function imported(profiles:Profile[]){const copies=importCopies(saved,profiles);persist([...saved,...copies]);setJsonDialog(undefined);setSavedFeedback(copies.length===1?'Imported '+copies[0].name:'Imported '+copies.length+' collections');setError('')}
  function switchMode(mode:'urls'|'paths'){
    if((profile.mode??'paths')===mode)return
    try{
      const blankPairs=profile.mode==='urls'&&!(profile.groups??[]).some(g=>!isBlankUrlGroup(g))
      const blankPaths=profile.mode!=='urls'&&!profile.reference.trim()&&profile.targets.every(t=>!t.trim())
      let next:Profile
      if(blankPairs&&mode==='paths')next={...profile,mode,reference:'',targets:[''],paths:['/'],groups:undefined}
      else if(blankPaths&&mode==='urls')next={...profile,mode,reference:'',targets:[],paths:[],groups:[{reference:'',targets:['']}]}
      else next=mode==='paths'?convertToSharedPaths({...profile,parallelPages:concurrency}):convertToPairedUrls({...profile,parallelPages:concurrency})
      setProfile(next);setEditorRevision(n=>n+1);setSavedFeedback('Converted to '+(mode==='paths'?'shared page paths':'paired URLs'));setError('');setShowPairErrors(false)
    }catch(e){setError(errorMessage(e))}
  }
  useEffect(()=>{
    let alive=true,pending=false
    async function poll(){if(pending)return;pending=true;const revision=approvalRevision.current
      try{const value=await window.desktop.runState();if(!alive||revision!==approvalRevision.current||!value)return
        setState(value)
        if(value.status!=='running'&&!value.cleanupPending&&approvalRun.current!==value.id){approvalRun.current=value.id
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
  async function runSaved(value:Profile){try{const browser=preferredBrowser(inventory),candidate:Profile=value.browserPairs===undefined&&browser?{...value,browserPairs:[{reference:browser,target:browser}]}:value;const clean=normalizeCollection(candidate),cases=planProfile(clean);if(!browsersReady(inventory,cases.flatMap(c=>[c.reference.browser??'chromium',...c.targets.map(t=>t.browser??'chromium')])))throw new Error('A selected browser is unavailable. Check Settings → Browsers.');setSavedFeedback('');await startRun(()=>window.desktop.startRun(clean,parallelPages(clean.parallelPages)))}catch(e){setError(errorMessage(e))}}
  async function run(){if(!canRun)return;let clean:Profile;try{clean=prepare()}catch(e){setError(errorMessage(e));return}setShowPairErrors(false);await startRun(()=>window.desktop.startRun(clean,concurrency))}
  async function inspect(row:CaseResult){if(!row.referenceId||!row.targetId||!row.comparison)return;setInspecting(true);setSelected(row);setInspection(undefined);setImages([]);setError('');try{const [a,b,result]=await Promise.all([window.desktop.loadCapture(row.referenceId),window.desktop.loadCapture(row.targetId),window.desktop.compare(row.referenceId,row.targetId,state?.tolerance??profile.tolerance)]);setImages([a,b]);setInspection({...row.comparison,navigationWarnings:row.comparison.navigationWarnings??result.navigationWarnings,visual:{...row.comparison.visual,diff:result.visual.diff,mask:result.visual.mask}})}catch(e){setSelected(undefined);setError(errorMessage(e))}finally{setInspecting(false)}}
  async function rerun(indices:number[],reuseReference:boolean){if(!state||state.status==='running'||loadedReview!==state.id)return;const sourceRunId=state.id;await startRun(()=>window.desktop.rerunSelected({sourceRunId,indices,reuseReference}))}
  function returnToResults(){setSelected(undefined);setInspection(undefined);setImages([])}
  const reviewActions={disabled:!!busy||inspecting||reviewSaving,canReview:!!state&&state.status!=='running'&&!state.cleanupPending&&!state.historyError&&loadedReview===state.id,onReturn:returnToResults,onInspect:(row:CaseResult)=>void inspect(row),onDecision:decision,onRerun:(indices:number[],reuse:boolean)=>void rerun(indices,reuse)}
  let urlComparisons=profile.mode==='urls'?(profile.groups??[]).filter(g=>!isBlankUrlGroup(g)).reduce((n,g)=>n+g.targets.filter(t=>t.trim()).length,0):profile.paths.length*profile.targets.length
  try{urlComparisons=planProfile({...profile,browserPairs:undefined}).reduce((n,c)=>n+c.targets.length,0)}catch{/* editor may be incomplete */}
  return <section className="card p-2.5 space-y-2">
    {!editing?<><CollectionList profiles={saved} busy={!!busy||inspecting||reviewSaving} onCreate={()=>openEditor()} onEdit={openEditor} onRun={value=>void runSaved(value)} onDelete={removeCollection} onImport={()=>{setJsonDialog({});setError('')}} onExport={openExport}/>{savedFeedback&&<p className="text-xs text-emerald-300" role="status">{savedFeedback}</p>}{error&&!showResults&&<p className="alert-error" role="alert">{error}</p>}</>:<fieldset disabled={busy} className="space-y-2 disabled:opacity-70 min-w-0">
    <div className="collection-actions"><button type="button" className="btn btn-outline btn-small" onClick={closeEditor}>← Collections</button><h2 className="text-base font-semibold flex-1">{savedName?'Edit collection':'Create collection'}</h2><button type="button" onClick={save} className="btn btn-primary">Save collection</button><button type="button" disabled={inspecting||reviewSaving||!canRun||!Number.isInteger(concurrency)||concurrency<1||concurrency>8} onClick={()=>void run()} className="btn btn-outline">{busy?'Running…':'Run collection'}</button><button type="button" className="btn btn-outline" onClick={()=>{try{openExport(prepare())}catch(e){setError(errorMessage(e))}}}>Export JSON</button></div>
    <label className="field-label">Collection name<input className="block w-full" value={profile.name} onChange={e=>patch('name',e.target.value)}/></label>
    {savedFeedback&&<p role="status" className="text-xs text-emerald-300">{savedFeedback}</p>}
    {error&&!showResults&&<div role="alert" className="alert-error flex flex-wrap items-center justify-between gap-2"><span>{error}</span>{showPairErrors&&profile.mode==='urls'&&/^Row \d+:/.test(error)&&<button type="button" className="btn btn-outline btn-small" onClick={()=>{const field=document.querySelector<HTMLInputElement>('.url-pair-table input[aria-invalid=true]');field?.focus();field?.scrollIntoView({block:'center'})}}>Go to invalid URL</button>}</div>}
    <div className="flex flex-wrap gap-2" aria-label="URL pairing mode"><button type="button" className="btn btn-outline" aria-pressed={profile.mode==='urls'} onClick={()=>switchMode('urls')}>Paired URLs</button><button type="button" className="btn btn-outline" aria-pressed={profile.mode!=='urls'} onClick={()=>switchMode('paths')}>Shared page paths</button></div><p className="field-description">Switching modes converts the current URLs without changing the comparisons, when possible.</p>
    <CollectionAuthentication key={'auth-'+editorRevision} profile={profile} onChange={value=>patch('authentication',value)}/>
    {profile.mode==='urls'?<UrlPairs key={'urls-'+editorRevision} groups={profile.groups??[]} onChange={groups=>patch('groups',groups)} showErrors={showPairErrors} authentication={profile.authentication} onAuthChange={value=>patch('authentication',value)}/>:<div className="space-y-2"><p className="field-description">Compare the same page paths across multiple websites.</p>    <label className="field-label">Reference URL<input className="block w-full" value={profile.reference} onChange={e=>patch('reference',e.target.value)}/></label>
    <div className="space-y-2"><label className="field-label">Target URLs (one per line)<textarea aria-label="Target URLs (one per line)" className="block w-full" rows={3} value={profile.targets.join('\n')} onChange={e=>patch('targets',e.target.value.split('\n'))}/></label>
    <SharedPaths key={'paths-'+editorRevision} paths={profile.paths} reference={profile.reference} targets={profile.targets} authentication={profile.authentication} onChange={paths=>patch('paths',paths)} onAuthChange={value=>patch('authentication',value)}/></div>
    <div className="flex gap-2"><button className="btn btn-outline btn-small" disabled={!browsersReady(inventory,[discoveryBrowser])} onClick={async()=>{setDiscovering(true);try{const paths=await window.desktop.discover(profile.reference,50,discoveryBrowser);patch('paths',[...new Set([...profile.paths,...paths])]);setError('')}catch(e){setError(String(e))}finally{setDiscovering(false)}}}>{discovering?'Discovering…':'Discover internal links'}</button><label className="btn btn-outline btn-small cursor-pointer">Import text / CSV<input className="sr-only" type="file" accept=".txt,.csv" onChange={async e=>{const file=e.target.files?.[0];if(file){try{if(file.size>100000)throw new Error('Import too large');const rows=(await file.text()).split(/\r?\n/).map(s=>s.trim().replace(/^"|"$/g,'')).filter(s=>s.startsWith('/')&&!s.startsWith('//'));patch('paths',[...new Set([...profile.paths,...rows])].slice(0,200))}catch(error){setError(String(error))}}e.target.value=''}}/></label></div></div>}
    <section className="options border border-white/10 rounded-md p-2 space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">Browser selection</h3><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={matrixEnabled} onChange={e=>toggleMatrix(e.target.checked)}/> Enable browser matrix</label></div>{matrixEnabled?<BrowserMatrix pairs={pairs} comparisons={urlComparisons} onChange={pairs=>patch('browserPairs',pairs)}/>:<div className="max-w-80"><BrowserSelect label="Browser for all comparisons" value={singleBrowser} onChange={selectBrowser}/></div>}</section>
    <div className="flex flex-wrap items-end gap-2"><label className="field-label">Width <input className="max-w-24" type="number" value={profile.viewport.width} onChange={e=>patch('viewport',{...profile.viewport,width:Number(e.target.value)})}/></label><label className="field-label">Height <input className="max-w-24" type="number" value={profile.viewport.height} onChange={e=>patch('viewport',{...profile.viewport,height:Number(e.target.value)})}/></label><label><input type="checkbox" checked={profile.fullPage} onChange={e=>patch('fullPage',e.target.checked)}/> Full page</label></div>
    <details className="options"><summary>Visual comparison settings · {Math.round(profile.tolerance*100)}% colour tolerance</summary><ColourTolerance value={profile.tolerance} onChange={value=>patch('tolerance',value)}/></details><details className="options"><summary className="cursor-pointer">Dynamic content rules</summary><p className="field-description">All accessible elements and attributes are compared by default. Exclude only intentionally dynamic or sensitive content. Saved evidence may contain hidden fields, tokens and inline scripts.</p><label className="field-label">Mask selectors (one per line)<textarea aria-label="Mask selectors (one per line)" className="block w-full" value={profile.rules?.maskSelectors.join('\n')??''} onChange={e=>patch('rules',{...profile.rules,maskSelectors:e.target.value.split('\n').filter(Boolean),ignoreAttributes:profile.rules?.ignoreAttributes??[],readySelector:profile.rules?.readySelector,steps:profile.rules?.steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/></label><label className="field-label">Ignore DOM attributes (comma separated)<input className="block w-full" value={profile.rules?.ignoreAttributes.join(',')??''} onChange={e=>patch('rules',{...profile.rules,maskSelectors:profile.rules?.maskSelectors??[],ignoreAttributes:e.target.value.split(',').filter(Boolean),readySelector:profile.rules?.readySelector,steps:profile.rules?.steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/></label><label className="field-label">DOM text comparison<select className="block w-full" value={profile.rules?.textMode??'exact'} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,textMode:e.target.value as DomTextMode})}><option value="exact">Exact text (default)</option><option value="ignore-whitespace">Ignore whitespace formatting</option><option value="ignore-text">Ignore text content differences</option></select></label><p className="field-description">Text is not an attribute. Whitespace mode trims and collapses whitespace for comparison; changes in word content are still reported. These options do not change attribute or screenshot comparisons, and raw text remains in saved evidence.</p><label className="field-label">Wait for visible selector<input className="block w-full" value={profile.rules?.readySelector??''} onChange={e=>patch('rules',{...profile.rules,maskSelectors:profile.rules?.maskSelectors??[],ignoreAttributes:profile.rules?.ignoreAttributes??[],readySelector:e.target.value||undefined,steps:profile.rules?.steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/></label></details><JourneyEditor key={'journey-'+editorRevision} steps={profile.rules?.steps??[]} onChange={steps=>patch('rules',{...profile.rules,maskSelectors:profile.rules?.maskSelectors??[],ignoreAttributes:profile.rules?.ignoreAttributes??[],readySelector:profile.rules?.readySelector,steps,compareStyles:profile.rules?.compareStyles,compareLayout:profile.rules?.compareLayout,layoutTolerance:profile.rules?.layoutTolerance})}/><details className="options space-y-2"><summary>Advanced comparison checks</summary><label className="block"><input type="checkbox" checked={profile.rules?.compareStyles??false} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,compareStyles:e.target.checked})}/> Computed styles</label><label className="block"><input type="checkbox" checked={profile.rules?.compareLayout??false} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,compareLayout:e.target.checked})}/> Element positions and dimensions</label><label className="field-label max-w-48">Layout tolerance (px) <input type="number" min="0" max="100" step="0.5" value={profile.rules?.layoutTolerance??1} onChange={e=>patch('rules',{maskSelectors:[],ignoreAttributes:[],...profile.rules,layoutTolerance:Number(e.target.value)})}/></label></details><label className="field-label max-w-40">Parallel pages <input type="number" min="1" max="8" step="1" value={concurrency} onChange={e=>setConcurrency(Number(e.target.value))}/></label><p className="field-description">Higher parallelism can speed up collections but uses more CPU and memory. Start with 4, or reduce it for large pages or slower websites.</p></fieldset>}
    {jsonDialog&&<CollectionJsonDialog profiles={jsonDialog.profiles} single={jsonDialog.single} onClose={()=>setJsonDialog(undefined)} onImport={imported}/>}
    {state&&<div className="flex items-center justify-between gap-2"><span className="text-xs text-zinc-400">Last run: {runStatusLabels[state.status]} · {state.completed} / {state.total}</span><button className="btn btn-outline" onClick={()=>setShowResults(true)}>View collection results</button></div>}
    {showResults&&<ResultsWorkspace title="Collection results" onBack={()=>setShowResults(false)} busy={inspecting||reviewSaving||starting}>
      {inspecting?<WorkspaceProgress stage="Opening comparison…"/>:selected&&inspection&&images.length===2?<><div className="inspector-toolbar flex flex-wrap items-center gap-2"><button className="btn btn-outline btn-small" disabled={reviewSaving} onClick={returnToResults}>← All comparisons</button><span className="truncate text-xs text-zinc-400 flex-1">{selected.label} → {selected.target}</span></div><div className="inspector-toolbar"><ReviewInspectorActions model={model} row={selected} actions={reviewActions}/></div>{error&&<p className="alert-error m-2" role="alert">{error}</p>}<ComparisonInspector key={inspection.referenceId+inspection.targetId} reference={images[0]} target={images[1]} result={inspection}/></>:<>
      {state&&<CollectionProgress state={state} onCancel={()=>void window.desktop.cancelRun().catch(e=>setError(String(e)))}/>}
      <div className="result-scroll p-2.5 space-y-2">{error&&<p role="alert" className="alert-error">{error}</p>}{state?<><ResultsReview model={model} state={state} actions={reviewActions} canExport={state.status!=='running'&&(!!state.historyError||loadedReview===state.id)} onExport={()=>void window.desktop.exportReport(approved).catch(e=>setError(String(e)))}/></>:<p className="text-zinc-400">Loading run…</p>}</div></>}
    </ResultsWorkspace>}
  </section>
}
