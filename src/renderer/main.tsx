import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { AppInfo, DesktopApi, CaptureResult, ComparisonResult } from '../../packages/core/src/index'
import './styles.css'
import { UpdatePanel } from './UpdatePanel'
import { HistoryPanel } from './HistoryPanel'
import { ProfilesPanel } from './ProfilesPanel'
declare global { interface Window { desktop: DesktopApi } }
function App() {
  const [tab,setTab]=useState<'quick'|'profiles'|'history'>('quick')
  const [url,setUrl] = useState('https://example.com')
  const [targetUrl,setTargetUrl] = useState('https://example.org')
  const [reference,setReference] = useState<CaptureResult>()
  const [result,setResult] = useState<ComparisonResult>()
  const [tolerance,setTolerance] = useState(0.1)
  const [view,setView] = useState<'side'|'diff'|'overlay'>('side')
  const [opacity,setOpacity] = useState(50)
  const [shot,setShot] = useState<CaptureResult>()
  const [busy,setBusy] = useState(false)
  async function run() { setBusy(true); setError(''); try { setResult(undefined); setShot(undefined); setReference(undefined); const a=await window.desktop.capture({url,viewport:{width:1440,height:900},fullPage:true}); setReference(a); const b=await window.desktop.capture({url:targetUrl,viewport:{width:1440,height:900},fullPage:true});setShot(b);setResult(await window.desktop.compare(a.manifest.id,b.manifest.id,tolerance)) } catch(e) { setError(String(e)) } finally { setBusy(false) } }
  const [info, setInfo] = useState<AppInfo>()
  const [error, setError] = useState('')
  const [dark, setDark] = useState(() => localStorage.getItem('theme') !== 'light')
  useEffect(() => { window.desktop.appInfo().then(setInfo).catch(e => setError(String(e))) }, [])
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  return <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <header className="flex items-center justify-between border-b border-slate-300 px-6 py-4 dark:border-slate-800"><div><h1 className="text-lg font-semibold">Website Comparison Runner</h1><p className="text-xs text-slate-500">Local workspace</p></div><button className="rounded border px-3 py-1 text-sm dark:border-slate-700" onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'} mode</button></header>
    <main className="mx-auto max-w-5xl space-y-5 p-6"><nav className="flex gap-2">{(['quick','profiles','history'] as const).map(t=><button key={t} disabled={busy} className={'rounded px-4 py-2 border '+(tab===t?'bg-blue-600 text-white':'')} onClick={()=>setTab(t)}>{t==='quick'?'Quick comparison':t==='profiles'?'Profiles':'History'}</button>)}</nav>{tab==='profiles'?<ProfilesPanel/>:tab==='history'?<HistoryPanel/>:<section className="rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-xl font-semibold">Workspace</h2><form className="mt-3 flex gap-2" onSubmit={e=>{e.preventDefault();void run()}}><input aria-label="Website URL" type="url" required value={url} onChange={e=>setUrl(e.target.value)} className="flex-1 rounded border bg-transparent p-2"/><input aria-label="Target URL" type="url" required value={targetUrl} onChange={e=>setTargetUrl(e.target.value)} className="flex-1 rounded border bg-transparent p-2"/><button disabled={busy} className="rounded bg-blue-600 px-4 text-white disabled:opacity-50">{busy?'Comparing…':'Compare'}</button></form><label className="mt-3 block text-sm">Pixel colour sensitivity <input type="number" min="0" max="1" step="0.01" value={tolerance} onChange={e=>setTolerance(Number(e.target.value))}/></label>{result&&reference&&shot&&<div className="mt-4 space-y-3"><p className="font-semibold">{(result.visual.ratio*100).toFixed(3)}% pixels changed</p><details open><summary className="cursor-pointer font-semibold">DOM changes ({result.dom.length})</summary><div className="max-h-80 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>Element / field</th><th>Before</th><th>After</th></tr></thead><tbody>{result.dom.map((d,i)=><tr key={i} className="border-b dark:border-slate-700"><td className="p-2 break-all">{d.kind} · {d.path} · {d.field}</td><td className="p-2 break-all text-red-500">{d.before}</td><td className="p-2 break-all text-green-500">{d.after}</td></tr>)}</tbody></table></div></details>{result.warnings.map(w=><p key={w} className="text-amber-600">{w}</p>)}<div className="flex gap-2">{(['side','diff','overlay'] as const).map(v=><button key={v} onClick={()=>setView(v)} className={'rounded border px-3 py-1 '+(view===v?'bg-blue-600 text-white':'')}>{v}</button>)}</div>{view==='side'?<div className="grid grid-cols-2 gap-2"><img alt="Reference" src={'data:image/png;base64,'+reference.screenshot}/><img alt="Target" src={'data:image/png;base64,'+shot.screenshot}/></div>:view==='diff'?<img alt="Pixel differences" src={'data:image/png;base64,'+result.visual.diff}/>:<><input aria-label="Overlay opacity" type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/><div className="relative"><img alt="Reference" src={'data:image/png;base64,'+reference.screenshot}/><img alt="Target overlay" className="absolute left-0 top-0" style={{opacity:opacity/100}} src={'data:image/png;base64,'+shot.screenshot}/></div></>}</div>}{shot&&!result&&<div className="mt-4"><p className="text-sm">{shot.manifest.finalUrl} · {shot.nodes.length} DOM elements · HTTP {shot.status}</p><img className="mt-2 w-full rounded border" alt="Captured website" src={'data:image/png;base64,'+shot.screenshot}/></div>}</section>}
    <section className="rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900"><h2 className="font-semibold">Application information</h2><UpdatePanel/>{error ? <p role="alert">{error}</p> : info ? <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm"><dt>Version</dt><dd>{info.version}</dd><dt>Platform</dt><dd>{info.platform}</dd><dt>Distribution</dt><dd>{info.portable ? 'Portable' : 'Installed / development'}</dd><dt>Data directory</dt><dd className="break-all">{info.dataDirectory}</dd></dl> : <p>Loading…</p>}</section></main>
  </div>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
