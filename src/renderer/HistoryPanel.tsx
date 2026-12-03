import {useEffect,useState} from 'react'
import type { CaptureManifest, CaptureResult, ComparisonResult } from '../../packages/core/src/index'
export function HistoryPanel(){
  const [items,setItems]=useState<CaptureManifest[]>([])
  const [a,setA]=useState(''),[b,setB]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [result,setResult]=useState<ComparisonResult>()
  const [shots,setShots]=useState<CaptureResult[]>([])
  const [url,setUrl]=useState('https://example.com')
  async function refresh(){try{setItems(await window.desktop.listCaptures())}catch(e){setError(String(e))}}
  useEffect(()=>{void refresh()},[])
  async function capture(){setBusy(true);setError('');try{const baseline=items.find(i=>i.id===a);const shot=await window.desktop.capture({url,viewport:baseline?.viewport??{width:1440,height:900},fullPage:baseline?.fullPage??true});setB(shot.manifest.id);await refresh()}catch(e){setError(String(e))}finally{setBusy(false)}}
  async function compare(){setBusy(true);setError('');try{setResult(await window.desktop.compare(a,b,0.1));setShots(await Promise.all([window.desktop.loadCapture(a),window.desktop.loadCapture(b)]))}catch(e){setError(String(e))}finally{setBusy(false)}}
  return <section className="card p-4 space-y-3"><h2 className="text-base font-semibold text-white">Snapshot history</h2><p className="text-sm text-zinc-400">Capture before deployment, then capture again or select any two saved snapshots.</p><fieldset disabled={busy} className="space-y-3">
    <div className="grid grid-cols-2 gap-3"><label className="field-label">Reference snapshot<select className="block w-full" value={a} onChange={e=>{setA(e.target.value);const item=items.find(i=>i.id===e.target.value);if(item)setUrl(item.requestedUrl)}}><option value="">Select reference</option>{items.map(i=><option key={i.id} value={i.id}>{i.capturedAt} · {i.requestedUrl}</option>)}</select></label>
    <label className="field-label">Target snapshot<select className="block w-full" value={b} onChange={e=>setB(e.target.value)}><option value="">Select target</option>{items.map(i=><option key={i.id} value={i.id}>{i.capturedAt} · {i.requestedUrl}</option>)}</select></label></div>
    <div className="flex gap-2"><input aria-label="URL to capture" className="flex-1" value={url} onChange={e=>setUrl(e.target.value)}/><button className="btn btn-outline" onClick={()=>void capture()}>{busy?'Working…':'Capture new'}</button></div>
    <button disabled={!a||!b||a===b} onClick={()=>void compare()} className="btn btn-primary">Compare snapshots</button></fieldset>
    {error&&<p role="alert" className="alert-error">{error}</p>}{result&&<div className="space-y-2"><p>{(result.visual.ratio*100).toFixed(3)}% visual difference · {result.dom.length} DOM changes</p>{result.warnings.map(w=><p key={w} className="alert-warning">{w}</p>)}<div className="grid grid-cols-2 gap-2">{shots.map(s=><img key={s.manifest.id} alt={s.manifest.requestedUrl} src={'data:image/png;base64,'+s.screenshot}/>)}</div><img alt="Visual diff" src={'data:image/png;base64,'+result.visual.diff}/></div>}</section>
}
