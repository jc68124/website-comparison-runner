import type {NavigationIssue,NavigationWarnings} from '../../packages/core/src/navigation'
export function NavigationIndicator({issues}:{issues?:NavigationIssue[]}){
  if(!issues?.length)return null
  const http=issues.some(i=>i.kind==='http-status')
  return <details className="mt-1 text-xs break-all">
    <summary className={'cursor-pointer font-medium '+(http?'text-rose-300':'text-amber-200')}>{http?'HTTP status warning':'Redirect / URL warning'}</summary>
    <div className="mt-1 space-y-1 text-zinc-300">{issues.map((issue,index)=><p key={index}>{issue.message}</p>)}</div>
  </details>
}
export function NavigationBanner({warnings}:{warnings:NavigationWarnings}){
  if(!warnings.reference.length&&!warnings.target.length)return null
  return <details className="rounded-md border border-amber-400/30 bg-amber-400/10 p-2 text-xs text-amber-100" open>
    <summary className="cursor-pointer font-semibold">Navigation warning — verify the captured pages before accepting this result</summary>
    <div className="mt-1 max-h-28 overflow-auto space-y-1">{(['reference','target'] as const).flatMap(side=>warnings[side].map((issue,index)=><p className="break-all" key={side+index}><strong>{side==='reference'?'Reference':'Target'}:</strong> {issue.message}</p>))}</div>
  </details>
}
