import {useId,useLayoutEffect,useRef,type ReactNode} from 'react'

export function ResultsWorkspace({title,onBack,backLabel='Back to setup',busy=false,children}:{title:string;onBack:()=>void;backLabel?:string;busy?:boolean;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null),id=useId()
  useLayoutEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();return()=>{if(el.open)el.close()}},[])
  return <dialog ref={dialog} className="results-workspace" aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)onBack()}}>
    <header className="workspace-topbar">
      <button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={onBack}>← {backLabel}</button>
      <h1 id={id} className="font-semibold truncate">{title}</h1>
      {!busy&&<span className="ml-auto text-xs text-zinc-500 hidden sm:block">Esc to go back</span>}
    </header>
    <div className="workspace-body">{children}</div>
  </dialog>
}
export function WorkspaceProgress({stage,detail}:{stage:string;detail?:string}){
  return <div className="flex flex-1 min-h-0 items-center justify-center p-6" role="status" aria-live="polite"><div className="flex flex-col items-center gap-3 text-center"><span className="button-spinner text-indigo-300 !h-6 !w-6"/><h2 className="text-base font-semibold">{stage}</h2>{detail&&<p className="max-w-xl break-all text-xs text-zinc-400">{detail}</p>}</div></div>
}
