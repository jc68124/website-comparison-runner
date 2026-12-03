import {useEffect,useState} from 'react'
import {browserLabels,type BrowserInventory,type BrowserId} from '../../packages/core/src/browsers'
export function BrowserPanel(){
  const [inventory,setInventory]=useState<BrowserInventory>(),[busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>{let active=true;const poll=async()=>{try{const result=await window.desktop.browserInventory();if(active)setInventory(result)}catch(e){if(active)setError(String(e))}};void poll();const timer=setInterval(()=>void poll(),700);return()=>{active=false;clearInterval(timer)}},[])
  async function action(fn:()=>Promise<unknown>){setBusy(true);setError('');try{await fn()}catch(e){setError(String(e))}finally{try{setInventory(await window.desktop.browserInventory())}catch{/* polling retries */}setBusy(false)}}
  function remove(id:BrowserId){if(window.confirm('Remove managed '+browserLabels[id]+' files? Saved comparisons are retained.'))void action(()=>window.desktop.removeBrowser(id))}
  const locked=busy||!!inventory?.operation
  return <section className="card space-y-2 p-2.5"><div className="flex items-center justify-between gap-2"><div><h2 className="font-semibold">Browsers</h2><p className="field-description">Install compatible browsers separately from the application. Choose any ready browser for reference and target captures. Managed downloads are matched to the installed Playwright version.</p></div><button className="btn btn-outline btn-small" disabled={locked} onClick={()=>void action(()=>window.desktop.refreshBrowsers())}>Check browsers</button></div>
  {inventory?.operation&&<p role="status" className="flex items-center gap-2 break-all text-xs text-indigo-200"><span className="button-spinner"/>{inventory.operation.message}</p>}
  {error&&<p className="alert-error" role="alert">{error}</p>}
  <div className="divide-y divide-white/10">{inventory?.entries.map(entry=>{const system=entry.id==='chrome'||entry.id==='edge';return <div key={entry.id} className="flex items-center gap-2 py-2"><div className="flex-1"><p className="font-medium">{browserLabels[entry.id]}</p><p className="text-xs text-zinc-400">{system?'System installation':'Managed download'} · <span className={entry.state==='ready'?'text-emerald-300':''}>{entry.state==='ready'?'Ready · '+entry.version:entry.state==='unknown'?'Not checked':entry.message}</span></p></div>{!system&&<><button disabled={locked} className="btn btn-outline btn-small" onClick={()=>void action(()=>window.desktop.installBrowser(entry.id))}>{entry.state==='ready'?'Repair':'Download / repair'}</button><button disabled={locked} className="btn btn-plain btn-small" onClick={()=>remove(entry.id)}>Remove</button></>}</div>})}</div>
  {inventory&&<p className="break-all text-xs text-zinc-500">Managed browser storage: {inventory.directory}</p>}
  <p className="text-xs text-zinc-400">Chrome and Edge are never installed, removed or replaced by this application. WebKit is not the macOS Safari browser.</p></section>
}
