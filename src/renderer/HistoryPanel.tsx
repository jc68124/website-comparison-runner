import {AuthSelect,useAuthProfiles} from './AuthSelect'
import {manifestNavigationIssues} from '../../packages/core/src/navigation'
import {NavigationIndicator} from './NavigationWarnings'
import {useEffect,useState} from 'react'
import { useBrowserInventory } from './BrowserInventory'
import { BrowserSelect } from './BrowserSelect'
import {browserLabels,preferredBrowser,browsersReady,type BrowserId} from '../../packages/core/src/browsers'
import { ResultsWorkspace, WorkspaceProgress } from './ResultsWorkspace'
import { ComparisonInspector } from './ComparisonInspector'
import { ColourTolerance } from './ColourTolerance'
import { DEFAULT_COLOUR_TOLERANCE, type CaptureManifest, type CaptureResult, type ComparisonResult } from '../../packages/core/src/index'
export function HistoryPanel(){
  const [items,setItems]=useState<CaptureManifest[]>([])
  const [a,setA]=useState(''),[b,setB]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [showResults,setShowResults]=useState(false)
  const [result,setResult]=useState<ComparisonResult>()
  const [shots,setShots]=useState<CaptureResult[]>([])
  const [tolerance,setTolerance]=useState(DEFAULT_COLOUR_TOLERANCE)
  const inventory=useBrowserInventory()
  const {profiles}=useAuthProfiles()
  const [authProfileId,setAuthProfileId]=useState<string>()
  const [browserChoice,setBrowser]=useState<BrowserId>()
  const browser=browserChoice??preferredBrowser(inventory)
  const [url,setUrl]=useState('https://example.com')
  async function refresh(){try{setItems(await window.desktop.listCaptures())}catch(e){setError(String(e))}}
  useEffect(()=>{void refresh()},[])
  async function capture(){if(!browsersReady(inventory,[browser]))return;setBusy(true);setError('');try{const baseline=items.find(i=>i.id===a);const shot=await window.desktop.capture({url,browser,authProfileId,viewport:baseline?.viewport??{width:1440,height:900},fullPage:baseline?.fullPage??true,rules:baseline?.rules});setB(shot.manifest.id);await refresh()}catch(e){setError(String(e))}finally{setBusy(false)}}
  async function compare(){setShowResults(true);setBusy(true);setError('');try{setResult(undefined);setShots([]);const [comparison,left,right]=await Promise.all([window.desktop.compare(a,b,tolerance),window.desktop.loadCapture(a),window.desktop.loadCapture(b)]);setShots([left,right]);setResult(comparison)}catch(e){setError(String(e))}finally{setBusy(false)}}
  return <section className="card p-2.5 space-y-2"><h2 className="text-base font-semibold text-white">Snapshot history</h2><p className="text-sm text-zinc-400">Capture before deployment, then capture again or select any two saved snapshots.</p><fieldset disabled={busy} className="space-y-2">
    <div className="grid grid-cols-2 gap-2"><label className="field-label">Reference snapshot<select className="block w-full" value={a} onChange={e=>{setA(e.target.value);const item=items.find(i=>i.id===e.target.value);if(item){setUrl(item.requestedUrl);setBrowser(item.browser??'chromium');setAuthProfileId(item.authentication?.id)}}}><option value="">Select reference</option>{items.map(i=><option key={i.id} value={i.id}>{i.capturedAt} · {browserLabels[i.browser??'chromium']} {i.browserVersion} · {i.requestedUrl}{manifestNavigationIssues(i).length?' · Navigation warning':''}</option>)}</select><NavigationIndicator issues={items.find(i=>i.id===a)?manifestNavigationIssues(items.find(i=>i.id===a)!):undefined}/></label>
    <label className="field-label">Target snapshot<select className="block w-full" value={b} onChange={e=>setB(e.target.value)}><option value="">Select target</option>{items.map(i=><option key={i.id} value={i.id}>{i.capturedAt} · {browserLabels[i.browser??'chromium']} {i.browserVersion} · {i.requestedUrl}</option>)}</select><NavigationIndicator issues={items.find(i=>i.id===b)?manifestNavigationIssues(items.find(i=>i.id===b)!):undefined}/></label></div>
    <BrowserSelect label="Browser for new capture" value={browser} onChange={setBrowser}/><AuthSelect label="Authentication for new capture" profiles={profiles} value={authProfileId} url={url} onChange={v=>setAuthProfileId(v??undefined)}/><div className="flex gap-2"><input aria-label="URL to capture" className="flex-1" value={url} onChange={e=>setUrl(e.target.value)}/><button className="btn btn-outline" disabled={!browsersReady(inventory,[browser])} onClick={()=>void capture()}>{busy?'Working…':'Capture new'}</button></div>
    <details className="options"><summary>Visual comparison settings · {Math.round(tolerance*100)}% colour tolerance</summary><ColourTolerance value={tolerance} onChange={setTolerance}/></details><button disabled={!a||!b||a===b} onClick={()=>void compare()} className="btn btn-primary">Compare snapshots</button>{result&&shots.length===2&&<button className="btn btn-outline ml-2" onClick={()=>setShowResults(true)}>View last comparison</button>}</fieldset>
    {error&&<p role="alert" className="alert-error">{error}</p>}{showResults&&<ResultsWorkspace title="Snapshot comparison" busy={busy} onBack={()=>setShowResults(false)}>{busy?<WorkspaceProgress stage="Comparing saved snapshots…"/>:result&&shots.length===2?<ComparisonInspector key={result.referenceId+result.targetId} reference={shots[0]} target={shots[1]} result={result}/>:<div className="result-scroll p-4"><p className="alert-error" role="alert">{error||'Comparison failed'}</p></div>}</ResultsWorkspace>}</section>
}
