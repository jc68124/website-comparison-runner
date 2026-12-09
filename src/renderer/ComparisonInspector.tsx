import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'
import {initialComparisonView} from '../../packages/core/src/review'
import {navigationWarnings} from '../../packages/core/src/navigation'
import {NavigationBanner} from './NavigationWarnings'
import {domKindLabels,domCategoryLabels,domCategory,domFieldLabel,type DomCategory} from '../../packages/core/src/presentation'
import {browserLabels} from '../../packages/core/src/browsers'
import type {CaptureResult,ComparisonResult,DomChange,DomNode} from '../../packages/core/src/index'
type View='side'|'diff'|'overlay'|'dom'
type Zoom='width'|'page'|number
type Rect=DomNode['rect']
type Jump={x:number;y:number}
const png=(data:string)=>'data:image/png;base64,'+data
function size(data:string,width:number,height:number){
  try{const bytes=atob(data.slice(0,32));const read=(i:number)=>bytes.charCodeAt(i)*16777216+bytes.charCodeAt(i+1)*65536+bytes.charCodeAt(i+2)*256+bytes.charCodeAt(i+3)
    return {width:read(16)||width,height:read(20)||height}
  }catch{return {width,height}}
}
interface Pane { label:string; image:string; overlay?:string; opacity?:number; mask?:string; rect?:Rect }
function ImageViewer({panes,width,height,zoom,jump,focus=false}:{panes:Pane[];width:number;height:number;zoom:Zoom;jump?:Jump;focus?:boolean}){
  const viewport=useRef<HTMLDivElement>(null)
  const canvas=useRef<HTMLDivElement>(null)
  const drag=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null)
  const [area,setArea]=useState({width:800,height:480})
  useEffect(()=>{const el=viewport.current;if(!el)return;const measure=()=>setArea({width:el.clientWidth,height:el.clientHeight});measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[])
  const fitWidth=Math.max(0.001,(area.width-24-(panes.length-1)*12)/(width*panes.length))
  const scale=typeof zoom==='number'?zoom/100:zoom==='page'?Math.min(fitWidth,Math.max(0.001,(area.height-52)/height),1):Math.min(fitWidth,1)
  const focusIndex=panes.findIndex(p=>p.rect&&p.rect.width>0&&p.rect.height>0),focusRect=panes[focusIndex]?.rect
  useEffect(()=>{const el=viewport.current;if(!el||!canvas.current)return;const index=focus&&focusRect?focusIndex:0;const point=focus&&focusRect?{x:focusRect.x+focusRect.width/2,y:focusRect.y+focusRect.height/2}:jump
    if(!point)return
    const image=canvas.current.querySelectorAll<HTMLElement>('[data-pan]')[index]
    if(!image)return
    const bounds=image.getBoundingClientRect(),outer=el.getBoundingClientRect()
    el.scrollTo({left:el.scrollLeft+bounds.left-outer.left+point.x*scale-el.clientWidth/2,top:el.scrollTop+bounds.top-outer.top+point.y*scale-el.clientHeight/2,behavior:'instant'})
  },[focus,focusRect,focusIndex,scale,jump])
  function startPan(e:ReactPointerEvent<HTMLDivElement>){if(e.pointerType==='touch'||e.button!==0||!(e.target instanceof Element)||!e.target.closest('[data-pan]'))return
    const el=e.currentTarget;e.preventDefault();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop};el.dataset.dragging='true'
  }
  function movePan(e:ReactPointerEvent<HTMLDivElement>){const d=drag.current;if(!d||d.id!==e.pointerId)return;e.currentTarget.scrollLeft=d.left+d.x-e.clientX;e.currentTarget.scrollTop=d.top+d.y-e.clientY}
  function endPan(e:ReactPointerEvent<HTMLDivElement>){if(drag.current?.id!==e.pointerId)return;drag.current=null;delete e.currentTarget.dataset.dragging;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}
  return <div ref={viewport} className="image-viewport" tabIndex={0} aria-label="Scrollable screenshot viewer" onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan} onLostPointerCapture={endPan}>
    <div ref={canvas} className="flex w-max min-w-full items-start justify-center gap-2 p-2">
      {panes.map(p=>{const native=size(p.image,width,height),over=p.overlay?size(p.overlay,width,height):undefined;return <figure key={p.label} className="shrink-0" style={{width:width*scale}}><figcaption className="screen-caption sticky top-0 z-10 truncate" title={p.label}>{p.label}</figcaption>
        <div data-pan className="relative overflow-hidden bg-zinc-800" style={{width:width*scale,height:height*scale}}>
          <img className="absolute left-0 top-0 max-w-none" alt={p.label} src={png(p.image)} style={{width:native.width*scale,height:native.height*scale}} draggable={false}/>
          {p.overlay&&over&&<img alt="Target overlay" className="pointer-events-none absolute left-0 top-0 max-w-none" src={png(p.overlay)} style={{width:over.width*scale,height:over.height*scale,opacity:p.opacity}} draggable={false}/>}
          {p.mask&&<img alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 max-w-none" src={png(p.mask)} style={{width:width*scale,height:height*scale}} draggable={false}/>}
          {p.rect&&p.rect.width>0&&p.rect.height>0&&<div className="pointer-events-none absolute border-2 border-indigo-400 bg-indigo-500/20 shadow-[0_0_0_1px_white]" style={{left:p.rect.x*scale,top:p.rect.y*scale,width:Math.max(2,p.rect.width*scale),height:Math.max(2,p.rect.height*scale)}}/>}
        </div>
      </figure>})}
    </div>
  </div>
}
function ZoomControl({zoom,onChange}:{zoom:Zoom;onChange:(z:Zoom)=>void}){
  return <div className="flex flex-wrap items-center gap-1" aria-label="Screenshot zoom">{(['width','page',50,100,150,200] as const).map(z=><button type="button" className="btn btn-outline btn-small" key={z} aria-pressed={zoom===z} onClick={()=>onChange(z)}>{z==='width'?'Fit width':z==='page'?'Fit page':z+'%'}</button>)}</div>
}
function Selector({label,node,path,version}:{label:string;node?:DomNode;path?:string;version?:number}){
  const [copied,setCopied]=useState('')
  const selector=path?(version===undefined?'body > '+path:path):''
  return <div className="min-w-0 space-y-2 rounded-md border border-white/10 p-2">
    <div className="flex items-center justify-between gap-2"><h4 className="font-semibold">{label}</h4>{selector&&<button type="button" className="btn btn-outline btn-small" onClick={()=>void navigator.clipboard.writeText(selector).then(()=>setCopied(selector)).catch(()=>setCopied('failed'))}>{copied===selector?'Copied':copied==='failed'?'Copy failed':'Copy selector'}</button>}</div>
    {selector?<><code className="block select-all break-all text-xs text-indigo-200">{selector}</code>{node&&<><p className="break-all text-xs text-zinc-300">{node.tag}{node.attributes.id?' #'+node.attributes.id:''}{node.attributes.class?' .'+node.attributes.class:''}</p>{node.text&&<p className="break-words text-xs">{node.text}</p>}<details><summary className="cursor-pointer text-xs text-zinc-400">Captured attributes</summary><dl className="mt-2 space-y-1 text-xs">{Object.entries(node.attributes).map(([key,value])=><div key={key} className="break-all"><dt className="inline text-zinc-400">{key}: </dt><dd className="inline">{value}</dd></div>)}</dl></details></>}</>:<p className="text-xs text-zinc-400">Element not present on this side.</p>}
  </div>
}
const views:{id:View;label:string}[]=[{id:'side',label:'Side by side'},{id:'diff',label:'Visual diff'},{id:'overlay',label:'Overlay'},{id:'dom',label:'DOM changes'}]
export function ComparisonInspector({reference,target,result}:{reference:CaptureResult;target:CaptureResult;result:ComparisonResult}){
  const [view,setView]=useState<View>(()=>initialComparisonView(result)),[zoom,setZoom]=useState<Zoom>('width'),[highlight,setHighlight]=useState(true),[opacity,setOpacity]=useState(50)
  const [jump,setJump]=useState<Jump>()
  const [showAttributes,setShowAttributes]=useState(false)
  const [query,setQuery]=useState(''),[kind,setKind]=useState<'all'|DomChange['kind']>('all'),[selected,setSelected]=useState<DomChange>(),[limit,setLimit]=useState(100)
  const [category,setCategory]=useState<'all'|DomCategory>('all')
  const filtered=useMemo(()=>result.dom.filter(d=>(kind==='all'||d.kind===kind)&&(category==='all'||domCategory(d.field)===category)&&[d.path,d.referencePath,d.targetPath,d.field,domFieldLabel(d.field),d.before,d.after].some(s=>s?.toLowerCase().includes(query.toLowerCase()))),[result.dom,kind,category,query])
  const refPath=selected?.referencePath??(selected&&selected.kind!=='added'?selected.path:undefined)
  const targetPath=selected?.targetPath??(selected&&selected.kind!=='removed'?selected.path:undefined)
  const refNode=reference.nodes.find(n=>n.path===refPath),targetNode=target.nodes.find(n=>n.path===targetPath)
  const mask=highlight?result.visual.mask:undefined
  const panes=[{label:'Reference · '+browserLabels[reference.manifest.browser??'chromium']+' '+reference.manifest.browserVersion+' · '+reference.manifest.finalUrl,image:reference.screenshot,mask,rect:view==='dom'?refNode?.rect:undefined},{label:'Target · '+browserLabels[target.manifest.browser??'chromium']+' '+target.manifest.browserVersion+' · '+target.manifest.finalUrl,image:target.screenshot,mask,rect:view==='dom'?targetNode?.rect:undefined}]
  const navigation=result.navigationWarnings??navigationWarnings(reference,target)
  const navigationWarning=!!(navigation.reference.length||navigation.target.length)
  const {width,height,changedPixels,ratio}=result.visual
  const selectedIndex=selected?filtered.indexOf(selected):-1
  function selectChange(change:DomChange|undefined){setSelected(change);setShowAttributes(false);setZoom('width')}
  function changeView(next:View){setView(next);setJump(undefined);setZoom(next==='diff'?'page':'width');if(next==='dom')selectChange(undefined)}
  function jumpToFirst(){if(!result.visual.firstChange)return;setZoom('width');setHighlight(true);setJump({...result.visual.firstChange})}
  return <section className="inspector-workspace">
    <header className="inspector-toolbar space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"><h2 className="font-semibold text-sm text-white">Comparison results</h2><span className="text-zinc-400">{width} × {height} px</span><span className={navigationWarning||changedPixels||result.dom.length?'text-amber-200':'text-emerald-300'}>{navigationWarning?'Review navigation warnings':changedPixels||result.dom.length?'Differences found':'No differences'}</span><span className={changedPixels?'text-amber-200':'text-emerald-300'}>{(ratio*100).toFixed(3)}% visual · {changedPixels.toLocaleString()} pixels</span><span className={result.dom.length?'text-amber-200':'text-emerald-300'}>{result.dom.length} DOM changes</span></div>
      {(reference.manifest.authentication||target.manifest.authentication)&&<div className="flex flex-wrap gap-3 text-xs text-indigo-200">{reference.manifest.authentication&&<span title={reference.manifest.authentication.id}>Reference authenticated · revision {reference.manifest.authentication.revision}</span>}{target.manifest.authentication&&<span title={target.manifest.authentication.id}>Target authenticated · revision {target.manifest.authentication.revision}</span>}</div>}
      {!reference.manifest.domCaptureVersion&&<p className="text-xs text-amber-200">Legacy DOM evidence: recapture both pages to check every attribute.</p>}
      <NavigationBanner warnings={navigation}/>
      {!!result.warnings.length&&<p className="truncate text-xs text-amber-200" title={result.warnings.join(' · ')}>{result.warnings.join(' · ')}</p>}
      <nav className="flex flex-wrap gap-2" aria-label="Comparison views">{views.map(v=><button type="button" key={v.id} className="btn btn-outline btn-small" aria-pressed={view===v.id} onClick={()=>changeView(v.id)}>{v.label}{v.id==='dom'?' ('+result.dom.length+')':''}</button>)}</nav>
      {view!=='dom'&&<div className="flex flex-wrap items-center gap-2"><ZoomControl zoom={zoom} onChange={z=>{setJump(undefined);setZoom(z)}}/>{(view==='side'||view==='overlay')&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={highlight} disabled={!result.visual.mask} onChange={e=>setHighlight(e.target.checked)}/> Highlight differences</label>}{view==='overlay'&&<label className="flex items-center gap-2 text-xs">Opacity <input type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/>{opacity}%</label>}<button type="button" className="btn btn-outline btn-small" disabled={!result.visual.firstChange} onClick={jumpToFirst}>First visual difference</button><span className="ml-auto text-xs text-zinc-500">Drag to pan</span></div>}
      {view==='dom'&&(selected?<><div className="flex flex-wrap items-center gap-2"><button className="btn btn-outline btn-small" onClick={()=>selectChange(undefined)}>← DOM list</button><button className="btn btn-outline btn-small" disabled={selectedIndex<=0} onClick={()=>selectChange(filtered[selectedIndex-1])}>Previous</button><span className="text-xs tabular-nums text-zinc-400">{selectedIndex+1} / {filtered.length}</span><button className="btn btn-outline btn-small" disabled={selectedIndex>=filtered.length-1} onClick={()=>selectChange(filtered[selectedIndex+1])}>Next</button><button className="btn btn-outline btn-small" aria-pressed={showAttributes} onClick={()=>setShowAttributes(v=>!v)}>{showAttributes?'View screenshots':'Inspect element details'}</button></div><p className="text-xs truncate text-indigo-200" title={selected.path}>{domKindLabels[selected.kind]} · {domFieldLabel(selected.field)} · {selected.path}</p>{!showAttributes&&<ZoomControl zoom={zoom} onChange={setZoom}/>}</>:<div className="flex flex-wrap items-center gap-2"><input aria-label="Search DOM changes" placeholder="Search element, attribute or value…" value={query} onChange={e=>{setQuery(e.target.value);setLimit(100)}}/><select aria-label="Change type" className="max-w-40" value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setLimit(100)}}><option value="all">All changes</option><option value="added">Added</option><option value="removed">Removed</option><option value="changed">Changed</option></select><select aria-label="Difference category" className="max-w-48" value={category} onChange={e=>{setCategory(e.target.value as typeof category);setLimit(100)}}><option value="all">All categories</option>{Object.entries(domCategoryLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><span className="text-xs whitespace-nowrap text-zinc-400">{filtered.length} changes</span></div>)}
    </header>
    {view==='side'&&<ImageViewer key="side" panes={panes} width={width} height={height} zoom={zoom} jump={jump}/>}
    {view==='diff'&&<ImageViewer key="diff" panes={[{label:'Visual difference · red pixels changed',image:result.visual.diff}]} width={width} height={height} zoom={zoom} jump={jump}/>}
    {view==='overlay'&&<ImageViewer key="overlay" panes={[{label:'Reference + target',image:reference.screenshot,overlay:target.screenshot,opacity:opacity/100,mask}]} width={width} height={height} zoom={zoom} jump={jump}/>}
    {view==='dom'&&!selected&&<div className="result-scroll"><table className="data-table text-xs table-fixed"><thead><tr><th className="w-20">Change</th><th>Element / field</th><th>Before</th><th>After</th></tr></thead><tbody>{filtered.slice(0,limit).map((d,i)=><tr key={i}><td className={d.kind==='added'?'text-emerald-300':d.kind==='removed'?'text-rose-300':'text-amber-200'}>{domKindLabels[d.kind]}</td><td><button type="button" className="text-left text-indigo-200 hover:underline break-all" onClick={()=>selectChange(d)}>{d.path}</button><span className="block text-zinc-400">{domFieldLabel(d.field)}</span></td><td className="break-all whitespace-pre-wrap text-rose-300">{d.before===undefined?'—':d.before===''?'(empty)':d.before}</td><td className="break-all whitespace-pre-wrap text-emerald-300">{d.after===undefined?'—':d.after===''?'(empty)':d.after}</td></tr>)}{!filtered.length&&<tr><td colSpan={4} className="text-zinc-400">No matching changes.</td></tr>}</tbody></table><div className="flex items-center justify-between p-2 text-xs text-zinc-400"><span>{Math.min(limit,filtered.length)} of {filtered.length} changes · Select an element to locate it</span>{limit<filtered.length&&<button className="btn btn-outline btn-small" onClick={()=>setLimit(n=>n+100)}>Show more</button>}</div></div>}
    {view==='dom'&&selected&&(showAttributes?<div className="result-scroll p-2.5 space-y-2"><div className="grid grid-cols-2 gap-2"><Selector key={'ref'+refPath} label="Reference element" path={refPath} node={refNode} version={reference.manifest.domCaptureVersion}/><Selector key={'target'+targetPath} label="Target element" path={targetPath} node={targetNode} version={target.manifest.domCaptureVersion}/></div><div className="grid grid-cols-2 gap-2"><div className="card p-2 break-all whitespace-pre-wrap"><h3 className="font-semibold">Before</h3>{selected.before===undefined?'—':selected.before===''?'(empty)':selected.before}</div><div className="card p-2 break-all whitespace-pre-wrap"><h3 className="font-semibold">After</h3>{selected.after===undefined?'—':selected.after===''?'(empty)':selected.after}</div></div></div>:<><p className="shrink-0 px-4 py-2 text-xs text-zinc-400">Indigo outlines locate the selected element. Hidden or off-screen elements may not have a visible outline.</p><ImageViewer key="dom" panes={panes.map(p=>({...p,mask:undefined}))} width={width} height={height} zoom={zoom} focus/></>)}
  </section>
}
