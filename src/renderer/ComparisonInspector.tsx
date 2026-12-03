import {useEffect,useMemo,useRef,useState} from 'react'
import {browserLabels} from '../../packages/core/src/browsers'
import type {CaptureResult,ComparisonResult,DomChange,DomNode} from '../../packages/core/src/index'
type View='side'|'diff'|'overlay'|'dom'
type Zoom='width'|'page'|number
type Rect=DomNode['rect']
const png=(data:string)=>'data:image/png;base64,'+data
function size(data:string,width:number,height:number){
  try{const bytes=atob(data.slice(0,32));const read=(i:number)=>bytes.charCodeAt(i)*16777216+bytes.charCodeAt(i+1)*65536+bytes.charCodeAt(i+2)*256+bytes.charCodeAt(i+3)
    return {width:read(16)||width,height:read(20)||height}
  }catch{return {width,height}}
}
interface Pane { label:string; image:string; overlay?:string; opacity?:number; mask?:string; rect?:Rect }
function ImageViewer({panes,width,height,zoom,focus=false}:{panes:Pane[];width:number;height:number;zoom:Zoom;focus?:boolean}){
  const viewport=useRef<HTMLDivElement>(null)
  const [area,setArea]=useState({width:800,height:480})
  useEffect(()=>{const el=viewport.current;if(!el)return;const measure=()=>setArea({width:el.clientWidth,height:el.clientHeight});measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[])
  const fitWidth=Math.max(0.01,(area.width-20-(panes.length-1)*12)/(width*panes.length))
  const scale=typeof zoom==='number'?zoom/100:zoom==='page'?Math.min(fitWidth,Math.max(0.01,(area.height-50)/height),1):Math.min(fitWidth,1)
  const focusIndex=panes.findIndex(p=>p.rect&&p.rect.width>0&&p.rect.height>0),focusRect=panes[focusIndex]?.rect
  useEffect(()=>{if(focus&&focusRect&&viewport.current){const el=viewport.current;el.scrollTo({left:Math.max(0,focusIndex*(width*scale+12)+(focusRect.x+focusRect.width/2)*scale-el.clientWidth/2),top:Math.max(0,(focusRect.y+focusRect.height/2)*scale-el.clientHeight/2),behavior:'instant'})}},[focus,focusRect,focusIndex,scale,width])
  return <div ref={viewport} className="image-viewport" tabIndex={0} aria-label="Scrollable screenshot viewer">
    <div className="flex w-max min-w-full items-start justify-center gap-3 p-2">
      {panes.map(p=>{const native=size(p.image,width,height),over=p.overlay?size(p.overlay,width,height):undefined;return <figure key={p.label} className="shrink-0" style={{width:width*scale}}><figcaption className="screen-caption sticky top-0 z-10 truncate" title={p.label}>{p.label}</figcaption>
        <div className="relative overflow-hidden bg-zinc-800" style={{width:width*scale,height:height*scale}}>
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
function Selector({label,node,path}:{label:string;node?:DomNode;path?:string}){
  const [copied,setCopied]=useState('')
  const selector=path?'body > '+path:''
  return <div className="min-w-0 space-y-2 rounded-md border border-white/10 p-3">
    <div className="flex items-center justify-between gap-2"><h4 className="font-semibold">{label}</h4>{selector&&<button type="button" className="btn btn-outline btn-small" onClick={()=>void navigator.clipboard.writeText(selector).then(()=>setCopied(selector)).catch(()=>setCopied('failed'))}>{copied===selector?'Copied':copied==='failed'?'Copy failed':'Copy selector'}</button>}</div>
    {selector?<><code className="block select-all break-all text-xs text-indigo-200">{selector}</code>{node&&<><p className="break-all text-xs text-zinc-300">{node.tag}{node.attributes.id?' #'+node.attributes.id:''}{node.attributes.class?' .'+node.attributes.class:''}</p>{node.text&&<p className="break-words text-xs">{node.text}</p>}<details><summary className="cursor-pointer text-xs text-zinc-400">Captured attributes</summary><dl className="mt-2 space-y-1 text-xs">{Object.entries(node.attributes).map(([key,value])=><div key={key} className="break-all"><dt className="inline text-zinc-400">{key}: </dt><dd className="inline">{value}</dd></div>)}</dl></details></>}</>:<p className="text-xs text-zinc-400">Element not present on this side.</p>}
  </div>
}
const views:{id:View;label:string}[]=[{id:'side',label:'Side by side'},{id:'diff',label:'Visual diff'},{id:'overlay',label:'Overlay'},{id:'dom',label:'DOM changes'}]
export function ComparisonInspector({reference,target,result}:{reference:CaptureResult;target:CaptureResult;result:ComparisonResult}){
  const [view,setView]=useState<View>('side'),[zoom,setZoom]=useState<Zoom>('width'),[highlight,setHighlight]=useState(true),[opacity,setOpacity]=useState(50)
  const [query,setQuery]=useState(''),[kind,setKind]=useState<'all'|DomChange['kind']>('all'),[selected,setSelected]=useState<DomChange>(),[limit,setLimit]=useState(100)
  const filtered=useMemo(()=>result.dom.filter(d=>(kind==='all'||d.kind===kind)&&[d.path,d.referencePath,d.targetPath,d.field,d.before,d.after].some(s=>s?.toLowerCase().includes(query.toLowerCase()))),[result.dom,kind,query])
  const refPath=selected?.referencePath??(selected&&selected.kind!=='added'?selected.path:undefined)
  const targetPath=selected?.targetPath??(selected&&selected.kind!=='removed'?selected.path:undefined)
  const refNode=reference.nodes.find(n=>n.path===refPath),targetNode=target.nodes.find(n=>n.path===targetPath)
  const mask=highlight?result.visual.mask:undefined
  const panes=[{label:'Reference · '+browserLabels[reference.manifest.browser??'chromium']+' '+reference.manifest.browserVersion+' · '+reference.manifest.finalUrl,image:reference.screenshot,mask,rect:view==='dom'?refNode?.rect:undefined},{label:'Target · '+browserLabels[target.manifest.browser??'chromium']+' '+target.manifest.browserVersion+' · '+target.manifest.finalUrl,image:target.screenshot,mask,rect:view==='dom'?targetNode?.rect:undefined}]
  const {width,height,changedPixels,ratio}=result.visual
  return <section className="card overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3"><div><h2 className="font-semibold text-white">Comparison results</h2><p className="text-xs text-zinc-400">{width} × {height} px</p></div><div className="flex flex-wrap gap-2 text-xs tabular-nums"><span className={changedPixels||result.dom.length?'text-amber-200':'text-emerald-300'}>{changedPixels||result.dom.length?'Differences found':'No differences'}</span><span>{(ratio*100).toFixed(3)}% visual</span><span>{result.dom.length} DOM changes</span></div></header>
    <div className="space-y-3 p-4">
      {result.warnings.map(w=><p key={w} className="alert-warning">{w}</p>)}
      <nav className="flex flex-wrap gap-2">{views.map(v=><button type="button" key={v.id} className="btn btn-outline btn-small" aria-pressed={view===v.id} onClick={()=>{setView(v.id);setZoom(v.id==='diff'?'page':'width')}}>{v.label}{v.id==='dom'?' ('+result.dom.length+')':''}</button>)}</nav>
      {view!=='dom'&&<div className="flex flex-wrap items-center justify-between gap-2"><ZoomControl zoom={zoom} onChange={setZoom}/>{(view==='side'||view==='overlay')&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={highlight} disabled={!result.visual.mask} onChange={e=>setHighlight(e.target.checked)}/> Highlight pixel differences</label>}{view==='overlay'&&<label className="flex items-center gap-2 text-xs">Target opacity <input type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/>{opacity}%</label>}</div>}
      {view==='side'&&<ImageViewer key="side" panes={panes} width={width} height={height} zoom={zoom}/>}
      {view==='diff'&&<ImageViewer key="diff" panes={[{label:'Visual difference · red pixels changed',image:result.visual.diff}]} width={width} height={height} zoom={zoom}/>}
      {view==='overlay'&&<ImageViewer key="overlay" panes={[{label:'Reference + target',image:reference.screenshot,overlay:target.screenshot,opacity:opacity/100,mask}]} width={width} height={height} zoom={zoom}/>}
      {view==='dom'&&<div className="space-y-3">
        <div className="flex gap-2"><input aria-label="Search DOM changes" placeholder="Search element, attribute or value…" value={query} onChange={e=>{setQuery(e.target.value);setLimit(100);setSelected(undefined)}}/><select aria-label="Change type" className="max-w-40" value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setLimit(100);setSelected(undefined)}}><option value="all">All changes</option><option value="added">Added</option><option value="removed">Removed</option><option value="changed">Changed</option></select></div>
        <div className="max-h-[38vh] overflow-auto rounded-md border border-white/10"><table className="data-table text-xs"><thead><tr><th>Change</th><th>Element / field</th><th>Before</th><th>After</th></tr></thead><tbody>{filtered.slice(0,limit).map((d,i)=><tr key={i} className={selected===d?'bg-indigo-500/15':''}><td className={d.kind==='added'?'text-emerald-300':d.kind==='removed'?'text-rose-300':'text-amber-200'}>{d.kind}</td><td className="max-w-xs"><button type="button" className="text-left text-indigo-200 hover:underline break-all" onClick={()=>{setSelected(d);setZoom('width')}}>{d.path}</button><span className="block text-zinc-400">{d.field}</span></td><td className="max-w-xs break-all text-rose-300">{d.before??'—'}</td><td className="max-w-xs break-all text-emerald-300">{d.after??'—'}</td></tr>)}{!filtered.length&&<tr><td colSpan={4} className="text-zinc-400">No matching changes.</td></tr>}</tbody></table></div>
        <div className="flex justify-between text-xs text-zinc-400"><span>{Math.min(limit,filtered.length)} of {filtered.length} changes</span>{limit<filtered.length&&<button className="btn btn-outline btn-small" onClick={()=>setLimit(n=>n+100)}>Show more</button>}</div>
        {selected?<><div className="grid grid-cols-2 gap-3"><Selector key={'ref'+refPath} label="Reference element" path={refPath} node={refNode}/><Selector key={'target'+targetPath} label="Target element" path={targetPath} node={targetNode}/></div><p className="text-xs text-zinc-400">Indigo outlines locate the selected element on the saved screenshots. Hidden or off-screen elements may not have a visible outline.</p><ZoomControl zoom={zoom} onChange={setZoom}/><ImageViewer key="dom" panes={panes.map(p=>({...p,mask:undefined}))} width={width} height={height} zoom={zoom} focus/></>:<p className="text-xs text-zinc-400">Select an element path to inspect its captured attributes, copy its CSS selector and locate it on the screenshots.</p>}
      </div>}
    </div>
  </section>
}
