import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { AppInfo, DesktopApi, CaptureResult, ComparisonResult } from '../../packages/core/src/index'
import './styles.css'
import { UpdatePanel } from './UpdatePanel'
import { HistoryPanel } from './HistoryPanel'
import { ProfilesPanel } from './ProfilesPanel'

declare global { interface Window { desktop: DesktopApi } }
type Page = 'quick' | 'profiles' | 'history' | 'settings'
type Inspector = 'side' | 'diff' | 'overlay' | 'dom'
const tabs: {id: Page; label: string}[] = [
  { id: 'quick', label: 'Quick comparison' }, { id: 'profiles', label: 'Profiles' },
  { id: 'history', label: 'Snapshot history' }, { id: 'settings', label: 'Settings' },
]
const inspectors: {id: Inspector; label: string}[] = [
  { id: 'side', label: 'Side by side' }, { id: 'diff', label: 'Visual diff' },
  { id: 'overlay', label: 'Overlay' }, { id: 'dom', label: 'DOM changes' },
]
const png = (data: string) => 'data:image/png;base64,' + data
const message = (error: unknown) => error instanceof Error ? error.message : String(error)

function Screenshot({shot,label}:{shot:CaptureResult;label:string}) {
  return <figure className="screen-frame"><figcaption className="screen-caption"><span className="font-semibold text-white">{label}</span> · {shot.manifest.finalUrl}</figcaption>
    <img className="screenshot" alt={label+' website'} src={png(shot.screenshot)}/>
  </figure>
}

function ComparisonInspector({reference,target,result}:{reference:CaptureResult;target:CaptureResult;result:ComparisonResult}) {
  const [view,setView] = useState<Inspector>('side')
  const [opacity,setOpacity] = useState(50)
  const changed=result.visual.changedPixels>0||result.dom.length>0
  return <section className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
      <div><h2 className="font-semibold text-white">Comparison results</h2><p className="mt-1 text-xs text-zinc-400">{result.visual.width} × {result.visual.height} px · Chromium {reference.manifest.browserVersion}</p></div>
      <div className="flex flex-wrap gap-2 text-xs font-medium tabular-nums">
        <span className={'rounded-md border px-2 py-1 '+(changed?'border-amber-400/30 bg-amber-500/10 text-amber-200':'border-emerald-400/30 bg-emerald-500/10 text-emerald-200')}>{changed?'Differences found':'No differences'}</span>
        <span className="rounded-md border border-white/15 px-2 py-1">{(result.visual.ratio*100).toFixed(3)}% visual</span>
        <span className="rounded-md border border-white/15 px-2 py-1">{result.dom.length} DOM changes</span>
      </div>
    </div>
    <div className="space-y-3 p-4">
      {result.warnings.map(w=><p key={w} className="alert-warning" role="status">{w}</p>)}
      <div className="flex flex-wrap items-center gap-2" aria-label="Comparison view">{inspectors.map(item=><button key={item.id} type="button" className="btn btn-outline btn-small" aria-pressed={view===item.id} onClick={()=>setView(item.id)}>{item.label}{item.id==='dom'?' ('+result.dom.length+')':''}</button>)}</div>
      {view==='side'&&<div className="grid grid-cols-2 gap-3"><Screenshot shot={reference} label="Reference"/><Screenshot shot={target} label="Target"/></div>}
      {view==='diff'&&<figure className="screen-frame"><figcaption className="screen-caption">Pixel differences · changed areas highlighted in red</figcaption><img alt="Pixel differences" className="screenshot" src={png(result.visual.diff)}/></figure>}
      {view==='overlay'&&<div className="space-y-2"><label className="flex items-center gap-3 text-xs text-zinc-400">Target opacity <input type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/><span className="tabular-nums">{opacity}%</span></label><div className="screen-frame relative"><img alt="Reference" className="screenshot" src={png(reference.screenshot)}/><img alt="Target overlay" className="screenshot absolute left-0 top-0" style={{opacity:opacity/100}} src={png(target.screenshot)}/></div></div>}
      {view==='dom'&&(result.dom.length?<div className="max-h-[65vh] overflow-auto rounded-lg border border-white/10"><table className="data-table text-xs"><thead><tr><th>Change</th><th>Element / field</th><th>Reference</th><th>Target</th></tr></thead><tbody>{result.dom.map((d,i)=><tr key={i}><td className={d.kind==='added'?'text-emerald-300':d.kind==='removed'?'text-rose-300':'text-amber-200'}>{d.kind}</td><td className="max-w-xs break-all">{d.path}<span className="block text-zinc-400">{d.field}</span></td><td className="max-w-xs text-rose-300">{d.before??'—'}</td><td className="max-w-xs text-emerald-300">{d.after??'—'}</td></tr>)}</tbody></table></div>:<p className="rounded-lg border border-white/10 p-4 text-zinc-400">No DOM changes detected.</p>)}
    </div>
  </section>
}

function App() {
  const [tab,setTab]=useState<Page>('quick')
  const [url,setUrl] = useState('https://example.com')
  const [targetUrl,setTargetUrl] = useState('https://example.org')
  const [reference,setReference] = useState<CaptureResult>()
  const [result,setResult] = useState<ComparisonResult>()
  const [tolerance,setTolerance] = useState(0.1)
  const [shot,setShot] = useState<CaptureResult>()
  const [busy,setBusy] = useState(false)
  const [stage,setStage] = useState('')
  const [info,setInfo] = useState<AppInfo>()
  const [error,setError] = useState('')
  const [infoError,setInfoError] = useState('')
  useEffect(() => { window.desktop.appInfo().then(setInfo).catch(e=>setInfoError(message(e))) }, [])
  async function run() {
    setBusy(true); setError(''); setResult(undefined); setShot(undefined); setReference(undefined)
    try {
      const options={viewport:{width:1440,height:900},fullPage:true}
      setStage('Capturing reference…')
      const a=await window.desktop.capture({url,...options}); setReference(a)
      setStage('Capturing target…')
      const b=await window.desktop.capture({url:targetUrl,...options}); setShot(b)
      setStage('Comparing captures…')
      setResult(await window.desktop.compare(a.manifest.id,b.manifest.id,tolerance))
    } catch(e) { setError(message(e)) } finally { setBusy(false); setStage('') }
  }
  return <div className="min-h-screen">
    <nav className="toolbar" aria-label="Workspace">
      {tabs.map(item=><button type="button" key={item.id} className="nav-button" disabled={busy} aria-current={tab===item.id?'page':undefined} onClick={()=>setTab(item.id)}>{item.label}</button>)}
      <span className="ml-auto text-xs text-zinc-500">{info?.version?'v'+info.version:'Local workspace'}</span>
    </nav>
    <main className="mx-auto max-w-[1800px] space-y-4 px-4 py-4">
      {tab==='quick'&&<>
        <section className="card p-4">
          <h1 className="text-base font-semibold text-white">Quick comparison</h1>
          <p className="field-description mt-1">Capture two live pages using the same browser settings and inspect visual and structural differences.</p>
          <form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();void run()}}>
            <fieldset disabled={busy} className="grid grid-cols-2 gap-3">
              <label className="field-label">Reference URL<input type="url" required value={url} onChange={e=>setUrl(e.target.value)}/></label>
              <label className="field-label">Target URL<input type="url" required value={targetUrl} onChange={e=>setTargetUrl(e.target.value)}/></label>
              <label className="field-label max-w-40">Pixel colour sensitivity<input type="number" min="0" max="1" step="0.01" required value={tolerance} onChange={e=>setTolerance(Number(e.target.value))}/></label>
              <div className="flex items-end justify-end gap-3 pb-1"><span className="text-xs text-zinc-400">1440 × 900 · Full page</span><button disabled={busy} type="submit" className="btn btn-primary" aria-busy={busy||undefined}>{busy&&<span className="button-spinner" aria-hidden="true"/>}{busy?'Comparing…':'Compare websites'}</button></div>
            </fieldset>
          </form>
          {busy&&<p role="status" className="mt-3 text-sm text-indigo-200">{stage}</p>}
          {error&&<div role="alert" className="alert-error mt-3"><p className="font-semibold">Comparison failed</p><p className="mt-1 text-xs">{error}</p></div>}
        </section>
        {result&&reference&&shot?<ComparisonInspector key={result.referenceId+result.targetId} reference={reference} target={shot} result={result}/>:!busy&&(reference||shot)&&<section className="card p-4"><h2 className="mb-3 font-semibold">Captured pages</h2><div className="grid grid-cols-2 gap-3">{reference&&<Screenshot shot={reference} label="Reference"/>}{shot&&<Screenshot shot={shot} label="Target"/>}</div></section>}
      </>}
      {tab==='profiles'&&<ProfilesPanel/>}
      {tab==='history'&&<HistoryPanel/>}
      {tab==='settings'&&<section className="settings-section"><h1 className="text-base font-semibold text-white">Application settings</h1><p className="field-description mt-1">Application details and software updates.</p><UpdatePanel/>{infoError?<p role="alert" className="alert-error mt-3">{infoError}</p>:info?<dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm"><dt className="text-zinc-400">Version</dt><dd>{info.version}</dd><dt className="text-zinc-400">Platform</dt><dd>{info.platform}</dd><dt className="text-zinc-400">Distribution</dt><dd>{info.portable?'Portable':'Installed / development'}</dd><dt className="text-zinc-400">Data directory</dt><dd className="break-all">{info.dataDirectory}</dd></dl>:<p className="mt-3 text-zinc-400">Loading…</p>}</section>}
    </main>
  </div>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
