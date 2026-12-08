import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DEFAULT_COLOUR_TOLERANCE, type AppInfo, type DesktopApi, type CaptureResult, type ComparisonResult } from '../../packages/core/src/index'
import './styles.css'
import { Logo } from './Logo'
import { ResultsWorkspace, WorkspaceProgress } from './ResultsWorkspace'
import { ComparisonInspector } from './ComparisonInspector'
import { ColourTolerance } from './ColourTolerance'
import { BrowserSelect } from './BrowserSelect'
import { preferredBrowser,browsersReady,type BrowserId } from '../../packages/core/src/browsers'
import { BrowserInventoryProvider,useBrowserInventory } from './BrowserInventory'
import { BrowserPanel } from './BrowserPanel'
import { distributionLabels,platformLabels } from '../../packages/core/src/presentation'
import { UpdatePanel,useUpdateStatus } from './UpdatePanel'
import { RunHistoryPanel } from './RunHistoryPanel'
import type {Profile} from '../../packages/core/src/profiles'
import {AuthenticationPanel} from './AuthenticationPanel'
import {AuthSelect,useAuthProfiles} from './AuthSelect'
import { ProfilesPanel } from './ProfilesPanel'

declare global { interface Window { desktop: DesktopApi } }
type Page = 'quick' | 'profiles' | 'history' | 'auth' | 'settings'
const tabs: {id: Page; label: string}[] = [
  { id: 'quick', label: 'Quick comparison' }, { id: 'profiles', label: 'URL collections' },
  { id: 'history', label: 'History' }, {id:'auth',label:'Authentication profiles'}, { id: 'settings', label: 'Settings' },
]
const png = (data: string) => 'data:image/png;base64,' + data
const message = (error: unknown) => error instanceof Error ? error.message : String(error)

function Screenshot({shot,label}:{shot:CaptureResult;label:string}) {
  return <figure className="screen-frame !overflow-hidden"><figcaption className="screen-caption"><span className="font-semibold text-white">{label}</span> · {shot.manifest.finalUrl}</figcaption>
    <img className="screenshot" alt={label+' website'} src={png(shot.screenshot)}/>
  </figure>
}

function App() {
  const {status:update}=useUpdateStatus()
  const [rerun,setRerun]=useState<{profile:Profile;concurrency:number}>()
  const [initialResults,setInitialResults]=useState(false)
  const [tab,setTab]=useState<Page>('quick')
  const [url,setUrl] = useState('https://example.com')
  const inventory=useBrowserInventory()
  const [authLocked,setAuthLocked]=useState(false)
  const {profiles:authProfiles}=useAuthProfiles(tab)
  const [referenceAuth,setReferenceAuth]=useState<string>(),[targetAuth,setTargetAuth]=useState<string>()
  const [referenceChoice,setReferenceBrowser]=useState<BrowserId>()
  const [targetChoice,setTargetBrowser]=useState<BrowserId>()
  const referenceBrowser=referenceChoice??preferredBrowser(inventory),targetBrowser=targetChoice??preferredBrowser(inventory)
  const canCompare=browsersReady(inventory,[referenceBrowser,targetBrowser])
  const [targetUrl,setTargetUrl] = useState('https://example.org')
  const [reference,setReference] = useState<CaptureResult>()
  const [result,setResult] = useState<ComparisonResult>()
  const [tolerance,setTolerance] = useState(DEFAULT_COLOUR_TOLERANCE)
  const [shot,setShot] = useState<CaptureResult>()
  const [showResults,setShowResults]=useState(false)
  const [busy,setBusy] = useState(false)
  const [stage,setStage] = useState('')
  const [info,setInfo] = useState<AppInfo>()
  const [error,setError] = useState('')
  const [infoError,setInfoError] = useState('')
  useEffect(() => { window.desktop.appInfo().then(setInfo).catch(e=>setInfoError(message(e))) }, [])
  useEffect(()=>{if(!busy)return;let active=true;const timer=setInterval(()=>void window.desktop.quickStage().then(s=>{if(active&&s)setStage(s)}).catch(()=>undefined),250);return()=>{active=false;clearInterval(timer)}},[busy])
  async function run() {
    if(!canCompare)return
    setShowResults(true); setBusy(true); setError(''); setResult(undefined); setShot(undefined); setReference(undefined)
    try {
      const options={viewport:{width:1440,height:900},fullPage:true}
      setStage('Capturing reference…')
      const {reference:a,target:b,result:comparison}=await window.desktop.quickRun({reference:{url,...options,browser:referenceBrowser,authProfileId:referenceAuth},target:{url:targetUrl,...options,browser:targetBrowser,authProfileId:targetAuth},tolerance})
      setReference(a);setShot(b);setResult(comparison)
    } catch(e) { setError(message(e)) } finally { setBusy(false); setStage('') }
  }
  function swap(){setUrl(targetUrl);setTargetUrl(url);setReferenceBrowser(targetBrowser);setTargetBrowser(referenceBrowser);setReferenceAuth(targetAuth);setTargetAuth(referenceAuth)}
  return <div className="min-h-screen w-full min-w-0">
    <nav className="toolbar" aria-label="Workspace"><Logo/>
      {tabs.map(item=><button type="button" key={item.id} className="nav-button" disabled={busy||authLocked} aria-current={tab===item.id?'page':undefined} onClick={()=>{if(item.id!==tab){setRerun(undefined);setInitialResults(false)}setTab(item.id)}}>{item.label}</button>)}
      {(update?.state==='available'||update?.state==='downloading'||update?.state==='downloaded')&&<button type="button" className="btn btn-outline btn-small ml-auto" disabled={busy||authLocked} onClick={()=>setTab('settings')}>{update.state==='downloaded'?'Update ready to install':update.state==='downloading'?'Downloading update'+(update.percent===undefined?'…':' · '+Math.round(update.percent)+'%'):'Update available'}{update.version?' · Version '+update.version:''}</button>}
      <span className={'text-xs text-zinc-500 '+(update&&['available','downloading','downloaded'].includes(update.state)?'':'ml-auto')}>{info?.version?'Version '+info.version:'Local workspace'}</span>
    </nav>
    <main className="workspace-main space-y-2 px-2 py-2">
      {tab==='quick'&&<>
        <section className="card p-2.5">
          <h1 className="text-base font-semibold text-white">Quick comparison</h1>
          <p className="field-description mt-1">Compare two live pages. Install a managed browser or check system browsers in <button type="button" className="text-indigo-200 hover:underline" disabled={busy} onClick={()=>setTab('settings')}>Settings → Browsers</button> before the first capture. For multiple URL pairs or repeatable runs, use <button type="button" className="text-indigo-200 hover:underline" disabled={busy} onClick={()=>setTab('profiles')}>URL collections</button>.</p>
          <form className="mt-2" onSubmit={e=>{e.preventDefault();void run()}}>
            <fieldset disabled={busy} className="grid grid-cols-2 gap-2">
              <label className="field-label">Reference URL<input type="url" required value={url} onChange={e=>setUrl(e.target.value)}/></label>
              <label className="field-label">Target URL<input type="url" required value={targetUrl} onChange={e=>setTargetUrl(e.target.value)}/></label>
              <div className="col-span-2 flex flex-wrap gap-2"><button type="button" className="btn btn-outline btn-small" onClick={swap}>⇄ Swap reference and target</button><button type="button" className="btn btn-outline btn-small" onClick={()=>setTargetUrl(url)}>Use reference URL as target</button></div><BrowserSelect label="Reference browser" value={referenceBrowser} onChange={setReferenceBrowser}/><BrowserSelect label="Target browser" value={targetBrowser} onChange={setTargetBrowser}/><AuthSelect label="Reference authentication" profiles={authProfiles} value={referenceAuth} url={url} onChange={v=>setReferenceAuth(v??undefined)}/><AuthSelect label="Target authentication" profiles={authProfiles} value={targetAuth} url={targetUrl} onChange={v=>setTargetAuth(v??undefined)}/><details className="options col-span-2"><summary>Visual comparison settings · {Math.round(tolerance*100)}% colour tolerance</summary><ColourTolerance value={tolerance} onChange={setTolerance}/></details>
              <div className="quick-actionbar col-span-2"><span className="text-xs text-zinc-400">1440 × 900 · Full page</span><button disabled={busy||!canCompare} type="submit" className="btn btn-primary" aria-busy={busy||undefined}>{busy&&<span className="button-spinner" aria-hidden="true"/>}{busy?'Comparing…':'Compare pages'}</button><div className="justify-self-end">{result&&reference&&shot&&<button type="button" className="btn btn-outline btn-small" onClick={()=>setShowResults(true)}>View last comparison</button>}</div></div>
            </fieldset>
          </form>
          {busy&&<p role="status" className="mt-3 text-sm text-indigo-200">{stage}</p>}
          {error&&<div role="alert" className="alert-error mt-3"><p className="font-semibold">Comparison failed</p><p className="mt-1 text-xs">{error}</p></div>}
        </section>
        {showResults&&<ResultsWorkspace title="Quick comparison" busy={busy} onBack={()=>setShowResults(false)}>{busy?<WorkspaceProgress stage={stage||'Preparing comparison…'} detail={stage.startsWith('Capturing reference')?url:stage.startsWith('Capturing target')?targetUrl:undefined}/>:result&&reference&&shot?<ComparisonInspector key={result.referenceId+result.targetId} reference={reference} target={shot} result={result}/>:<div className="result-scroll p-2.5 space-y-2"><p role="alert" className="alert-error">{error||'Comparison could not be completed.'}</p>{(reference||shot)&&<div className="grid grid-cols-2 gap-2">{reference&&<Screenshot shot={reference} label="Reference"/>}{shot&&<Screenshot shot={shot} label="Target"/>}</div>}</div>}</ResultsWorkspace>}
      </>}
      {tab==='profiles'&&<ProfilesPanel initialRun={rerun} initialResults={initialResults}/> }
      {tab==='history'&&<RunHistoryPanel onCollectionRerun={(profile,concurrency)=>{setInitialResults(false);setRerun({profile,concurrency});setTab('profiles')}} onSelectiveRerun={()=>{setRerun(undefined);setInitialResults(true);setTab('profiles')}}/>}
      {tab==='auth'&&<AuthenticationPanel onLock={setAuthLocked}/>}
      {tab==='settings'&&<section className="settings-section"><h1 className="text-base font-semibold text-white">Application settings</h1><p className="field-description mt-1">Application details and software updates.</p><BrowserPanel/><UpdatePanel/>{infoError?<p role="alert" className="alert-error mt-3">{infoError}</p>:info?<dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm"><dt className="text-zinc-400">Version</dt><dd>{info.version}</dd><dt className="text-zinc-400">Platform</dt><dd>{platformLabels[info.platform]??info.platform}</dd><dt className="text-zinc-400">Distribution</dt><dd>{distributionLabels[info.distribution]}</dd><dt className="text-zinc-400">Data directory</dt><dd className="break-all">{info.dataDirectory}</dd></dl>:<p className="mt-3 text-zinc-400">Loading…</p>}</section>}
    </main>
  </div>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserInventoryProvider><App /></BrowserInventoryProvider></React.StrictMode>)
