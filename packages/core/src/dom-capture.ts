import type {Frame,Page} from 'playwright'
import type {CaptureRules,DomNode} from './index'

export const DOM_CAPTURE_VERSION=2
interface SnapshotOptions {prefix:string;offset:{x:number;y:number};maskSelectors:string[];ignoreAttributes:string[]}
type BrowserNode=Omit<DomNode,'attributes'>&{attributes:[string,string][]}
interface DocumentSnapshot {nodes:BrowserNode[];scroll:{x:number;y:number}}
// Executed in the browser. Iterative traversal avoids stack overflows on deep
// documents and does not silently discard elements or truncate attribute values.
export function snapshotDocument(options:SnapshotOptions):DocumentSnapshot{
 const nodes:BrowserNode[]=[]
 const ignored=new Set(options.ignoreAttributes)
 const scroll={x:window.scrollX,y:window.scrollY}
 const offset=options.offset
 const stack:{el:Element;path:string}[]=[]
 // Validate even on empty or entirely masked documents.
 for(const selector of options.maskSelectors)document.querySelector(selector)
 for(let i=document.children.length-1;i>=0;i--){const el=document.children[i];stack.push({el,path:options.prefix+el.localName+':nth-child('+(i+1)+')'})}
 while(stack.length){
  const {el,path}=stack.pop()!
  if(options.maskSelectors.some(selector=>el.matches(selector)))continue
  const rect=el.getBoundingClientRect(),style=getComputedStyle(el)
  // Use pairs over the browser transport to preserve names such as __proto__.
  // Namespace-qualified names distinguish attributes even when local names match.
  const attributes:[string,string][]=Array.from(el.attributes).filter(a=>!ignored.has(a.name)).map(a=>[a.namespaceURI?'{'+a.namespaceURI+'}'+a.name:a.name,a.name==='nonce'&&'nonce' in el&&typeof el.nonce==='string'?el.nonce:a.value])
  nodes.push({path,tag:el.localName,namespace:el.namespaceURI??'',text:Array.from(el.childNodes).filter(n=>n.nodeType===3||n.nodeType===4).map(n=>n.nodeValue??'').join(''),attributes,
   rect:{x:rect.x+offset.x,y:rect.y+offset.y,width:rect.width,height:rect.height},
   styles:Object.fromEntries(['color','background-color','font-size','font-family','display','visibility','padding','margin','border'].map(k=>[k,style.getPropertyValue(k)]))})
  const branches:{children:HTMLCollection;prefix:string}[]=[]
  if(el.shadowRoot)branches.push({children:el.shadowRoot.children,prefix:path+' ::shadow > '})
  if(el instanceof HTMLTemplateElement)branches.push({children:el.content.children,prefix:path+' ::template > '})
  branches.push({children:el.children,prefix:path+' > '})
  for(const branch of branches)for(let i=branch.children.length-1;i>=0;i--){const child=branch.children[i];stack.push({el:child,path:branch.prefix+child.localName+':nth-child('+(i+1)+')'})}
 }
 return {nodes,scroll}
}
// Evaluated against an iframe's owning element in its parent document. Match
// the paths used by snapshotDocument, including owners inside open shadow roots.
function ownerLocation(el:Element,maskSelectors:string[]){
 const parts:string[]=[]
 let current:Element|null=el,masked=false
 while(current){
  if(maskSelectors.some(selector=>current!.matches(selector)))masked=true
  const parent:ParentNode|null=current.parentNode as ParentNode|null
  const index=parent?Array.prototype.indexOf.call(parent.children,current)+1:1
  parts.unshift(current.localName+':nth-child('+index+')')
  if(parent instanceof ShadowRoot){parts.unshift('::shadow');current=parent.host}
  else current=current.parentElement
 }
 const rect=el.getBoundingClientRect()
 return {masked,path:parts.join(' > ').replace(/ > ::shadow > /g,' ::shadow > '),x:rect.x+el.clientLeft,y:rect.y+el.clientTop}
}
export async function captureDom(page:Page,rules:CaptureRules|undefined,fullPage:boolean,signal?:AbortSignal):Promise<DomNode[]>{
 const main=page.mainFrame(),nodes:DomNode[]=[]
 const expected=new Set(page.frames()),visited=new Set<Frame>()
 const excluded=new Set<Frame>()
 const options={maskSelectors:rules?.maskSelectors??[],ignoreAttributes:rules?.ignoreAttributes??[]}
 async function visit(frame:Frame,prefix:string,offset:{x:number;y:number}){
  signal?.throwIfAborted()
  const snapshot=await frame.evaluate(snapshotDocument,{...options,prefix,offset})
  if(frame===main&&fullPage)for(const node of snapshot.nodes){node.rect.x+=snapshot.scroll.x;node.rect.y+=snapshot.scroll.y}
  for(const node of snapshot.nodes)nodes.push({...node,attributes:Object.fromEntries(node.attributes)})
  visited.add(frame)
  const paths=new Set(snapshot.nodes.map(n=>n.path))
  const childOffset=frame===main&&fullPage?{x:snapshot.scroll.x,y:snapshot.scroll.y}:offset
  for(const child of frame.childFrames()){
   signal?.throwIfAborted()
   const owner=await child.frameElement()
   let location:ReturnType<typeof ownerLocation>
   try{location=await owner.evaluate(ownerLocation,options.maskSelectors)}finally{await owner.dispose()}
   const ownerPath=prefix+location.path
   if(!paths.has(ownerPath)){
    // The owner or an ancestor was explicitly masked. Do not capture its
    // document (or any descendant frames) as an unmasked subtree.
    if(!location.masked)throw new Error('Iframe owner is inaccessible or changed during DOM capture; retry with a readiness selector')
    const mark=(f:Frame)=>{excluded.add(f);for(const c of f.childFrames())mark(c)}
    mark(child);continue
   }
   await visit(child,ownerPath+' ::frame > ',{x:childOffset.x+location.x,y:childOffset.y+location.y})
  }
 }
 const changed=new Set<Frame>()
 const noteChange=(frame:Frame)=>{changed.add(frame)}
 page.on('framenavigated',noteChange);page.on('frameattached',noteChange);page.on('framedetached',noteChange)
 try{
  await visit(main,'',{x:0,y:0})
  signal?.throwIfAborted()
  if([...changed].some(frame=>!excluded.has(frame))||[...expected,...page.frames()].some(frame=>!visited.has(frame)&&!excluded.has(frame))||[...visited].some(frame=>frame.isDetached()))throw new Error('Page frames changed during DOM capture; retry with a readiness selector')
  return nodes
 }finally{page.off('framenavigated',noteChange);page.off('frameattached',noteChange);page.off('framedetached',noteChange)}
}
