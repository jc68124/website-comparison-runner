import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import type {NavigationIssue,NavigationWarnings} from '../../packages/core/src/navigation'

export function DetailDialog({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),id=useId()
 useLayoutEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();return()=>{if(el.open)el.close()}},[])
 return <dialog ref={dialog} className="detail-dialog" aria-labelledby={id} onCancel={e=>{e.preventDefault();e.stopPropagation();onClose()}} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)onClose()}}>
 <div className="detail-dialog-content"><header><h2 id={id} className="font-semibold">{title}</h2><button type="button" className="btn btn-outline btn-small" onClick={onClose} autoFocus>Close</button></header><div className="detail-dialog-body">{children}</div></div></dialog>
}
export function DetailButton({title,label,children,tone='warning'}:{title:string;label:string;children:ReactNode;tone?:'warning'|'error'}){
 const [open,setOpen]=useState(false)
 return <><button type="button" className={'detail-link '+(tone==='error'?'text-rose-300':'text-amber-200')} onClick={()=>setOpen(true)} aria-haspopup="dialog">{label}</button>{open&&<DetailDialog title={title} onClose={()=>setOpen(false)}>{children}</DetailDialog>}</>
}
export function NavigationIndicator({issues,side}:{issues?:NavigationIssue[];side?:string}){
 if(!issues?.length)return null
 const http=issues.some(i=>i.kind==='http-status')
 const label=http?'HTTP warning':'Redirect warning'
 return <div className="mt-0.5"><DetailButton title={(side?side+' · ':'')+'Navigation details'} label={label} tone={http?'error':'warning'}><div className="space-y-2">{issues.map((issue,index)=><p className="break-all" key={index}>{issue.message}</p>)}</div></DetailButton></div>
}
export function NavigationBanner({warnings}:{warnings:NavigationWarnings}){
 if(!warnings.reference.length&&!warnings.target.length)return null
 return <div className="flex items-center gap-2 text-xs text-amber-200"><span>Navigation warning</span><DetailButton title="Navigation details" label="View details"><p className="mb-2 text-amber-200">Verify the captured pages before accepting this result.</p>{(['reference','target'] as const).map(side=>warnings[side].length>0&&<section key={side} className="space-y-1 mb-3"><h3 className="font-semibold">{side==='reference'?'Reference':'Target'}</h3>{warnings[side].map((issue,index)=><p key={index} className="break-all">{issue.message}</p>)}</section>)}</DetailButton></div>
}
