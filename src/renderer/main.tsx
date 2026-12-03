import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { AppInfo, DesktopApi } from '../../packages/core/src/index'
import './styles.css'
declare global { interface Window { desktop: DesktopApi } }
function App() {
  const [info, setInfo] = useState<AppInfo>()
  const [error, setError] = useState('')
  const [dark, setDark] = useState(() => localStorage.getItem('theme') !== 'light')
  useEffect(() => { window.desktop.appInfo().then(setInfo).catch(e => setError(String(e))) }, [])
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  return <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <header className="flex items-center justify-between border-b border-slate-300 px-6 py-4 dark:border-slate-800"><div><h1 className="text-lg font-semibold">Website Comparison Runner</h1><p className="text-xs text-slate-500">Local workspace</p></div><button className="rounded border px-3 py-1 text-sm dark:border-slate-700" onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'} mode</button></header>
    <main className="mx-auto max-w-5xl space-y-5 p-6"><section className="rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-xl font-semibold">Workspace</h2><p className="mt-2 text-sm text-slate-500">Application foundation. Website capture and comparisons are not enabled in this build.</p></section>
    <section className="rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900"><h2 className="font-semibold">Application information</h2>{error ? <p role="alert">{error}</p> : info ? <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm"><dt>Version</dt><dd>{info.version}</dd><dt>Platform</dt><dd>{info.platform}</dd><dt>Distribution</dt><dd>{info.portable ? 'Portable' : 'Installed / development'}</dd><dt>Data directory</dt><dd className="break-all">{info.dataDirectory}</dd></dl> : <p>Loading…</p>}</section></main>
  </div>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
