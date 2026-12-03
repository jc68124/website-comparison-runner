import {useEffect,useState} from 'react'
import type {UpdateStatus} from '../../../packages/core/src/index'
export function UpdatePanel(){
  const [status,setStatus]=useState<UpdateStatus>(),[error,setError]=useState('')
  useEffect(()=>{let active=true;const poll=()=>void window.desktop.updateStatus().then(s=>{if(active)setStatus(s)}).catch(()=>undefined);poll();const timer=setInterval(poll,1500);return()=>{active=false;clearInterval(timer)}},[])
  const action=async(fn:()=>Promise<unknown>)=>{try{setError('');await fn()}catch(e){setError(String(e))}}
  return <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><button className="border rounded px-3 py-1" disabled={status?.state==='checking'||status?.state==='downloading'} onClick={()=>void action(async()=>setStatus(await window.desktop.checkUpdates()))}>Check for updates</button><button className="border rounded px-3 py-1" onClick={()=>void action(window.desktop.openReleases)}>GitHub releases</button>{status&&status.state!=='idle'&&<span>{status.state} {status.version??''} {status.percent!==undefined?Math.round(status.percent)+'%':''} {status.message??''}</span>}{status?.state==='available'&&status.canInstall&&<button onClick={()=>void action(window.desktop.downloadUpdate)}>Download signed update</button>}{status?.state==='downloaded'&&status.canInstall&&<button onClick={()=>void action(window.desktop.installUpdate)}>Restart and install</button>}{status?.state==='available'&&!status.canInstall&&<span>Download the replacement from releases.</span>}{error&&<span role="alert">{error}</span>}</div>
}
