import {useEffect,useState} from 'react'
import type {UpdateStatus} from '../../packages/core/src/index'
import {ProgressBar} from './ProgressBar'
import {updateStatusLabels} from '../../packages/core/src/presentation'
export function useUpdateStatus(){
  const [status,setStatus]=useState<UpdateStatus>()
  useEffect(()=>{let active=true;const poll=()=>void window.desktop.updateStatus().then(s=>{if(active)setStatus(s)}).catch(()=>undefined);poll();const timer=setInterval(poll,1000);return()=>{active=false;clearInterval(timer)}},[])
  return {status,setStatus}
}
export function UpdatePanel(){
  const {status,setStatus}=useUpdateStatus(),[error,setError]=useState(''),[working,setWorking]=useState(false)
  const action=async(fn:()=>Promise<unknown>)=>{setWorking(true);try{setError('');await fn();setStatus(await window.desktop.updateStatus())}catch(e){setError(String(e))}finally{setWorking(false)}}
  const downloading=status?.state==='downloading',checking=status?.state==='checking'
  return <section className="card p-2.5 space-y-2 mt-2">
    <div className="flex items-center justify-between gap-2"><div><h2 className="font-semibold">Software updates</h2><p className="field-description">Updates are checked at startup and downloaded automatically.</p></div><div className="flex gap-2"><button className="btn btn-outline btn-small" disabled={working||checking||downloading||status?.state==='downloaded'} onClick={()=>void action(()=>window.desktop.checkUpdates())}>Check for updates</button><button className="btn btn-outline btn-small" onClick={()=>void action(()=>window.desktop.openReleases())}>GitHub Releases</button></div></div>
    {status&&<div className="flex flex-wrap items-center gap-2 text-sm" role="status"><span className={status.state==='error'?'text-rose-300':status.state==='downloaded'?'text-emerald-300':'text-zinc-200'}>{updateStatusLabels[status.state]}{status.version?' · Version '+status.version:''}</span>{status.state==='available'&&status.canInstall&&<button className="btn btn-primary btn-small" disabled={working} onClick={()=>void action(()=>window.desktop.downloadUpdate())}>Download update</button>}{status.state==='downloaded'&&status.canInstall&&<button className="btn btn-primary btn-small" disabled={working} onClick={()=>void action(()=>window.desktop.installUpdate())}>Restart and install</button>}</div>}
    {downloading&&<div className="update-progress"><div className="flex items-center justify-between gap-2 text-xs"><span className="text-zinc-400">Download progress</span><strong className="text-indigo-200 tabular-nums">{status.percent!==undefined&&Number.isFinite(status.percent)?Math.round(Math.max(0,Math.min(100,status.percent)))+'%':'Preparing…'}</strong></div><ProgressBar label="Update download progress" value={status.percent}/></div>}
    {status?.message&&<p className="text-xs text-zinc-400">{status.message}</p>}
    {status?.state==='downloaded'&&<p className="text-xs text-zinc-400">{status.publisherConfigured?'The update can also install when you close the application normally.':'This release is unsigned. Confirm installation when prompted; automatic restart is not forced.'}</p>}
    {error&&<p role="alert" className="alert-error">{error}</p>}
  </section>
}
