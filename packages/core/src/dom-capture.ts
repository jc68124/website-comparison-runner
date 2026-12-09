import type {Frame,Page} from 'playwright'
import type {CaptureRules,DomNode} from './index'

export const DOM_CAPTURE_VERSION=2
interface SnapshotOptions {prefix:string;fullPage:boolean;offset:{x:number;y:number};maskSelectors:string[];ignoreAttributes:string[]}
interface DocumentSnapshot {nodes:DomNode[];scroll:{x:number;y:number}}
// Executed in the browser. Iterative traversal avoids stack overflows on deep
// documents and does not silently discard elements or truncate attribute values.
export function snapshotDocument(options:SnapshotOptions):DocumentSnapshot{
 const nodes:DomNode[]=[]
 const ignored=new Set(options.ignoreAttributes)
 const scroll={x:window.scrollX,y:window.scrollY}
 const offset=options.offset
 const stack:{el:Element;path:string}[]=[]
 function enqueue(children:HTMLCollection|Element[],prefix:string){
  for(let i=children.length-1;i>=0;i--){const el=children[i];stack.push({el,path:prefix+el.localName+':nth-child('+(i+1)+')'})}
 }
 // Validate even on empty or entirely masked documents.
 for(const selector of options.maskSelectors)document.querySelector(selector)
 enqueue(document.children,options.prefix)
 while(stack.length){
  const {el,path}=stack.pop()!
  if(options.maskSelectors.some(selector=>el.matches(selector)))continue
  const rect=el.getBoundingClientRect(),style=getComputedStyle(el)
  const attributes=Object.fromEntries(Array.from(el.attributes).filter(a=>!ignored.has(a.name)).map(a=>[a.name,a.value]))
  // Browsers hide CSP nonce attribute values from getAttribute()/Attr.value.
  // The reflected nonce property is the actual value on HTML and SVG elements.
  if(Object.hasOwn(attributes,'nonce')&&'nonce' in el&&typeof el.nonce==='string')attributes.nonce=el.nonce
  nodes.push({path,tag:el.localName,namespace:el.namespaceURI??'',text:Array.from(el.childNodes).filter(n=>n.nodeType===3||n.nodeType===4).map(n=>n.nodeValue??'').join(''),attributes,
   rect:{x:rect.x+offset.x,y:rect.y+offset.y,width:rect.width,height:rect.height},
   styles:Object.fromEntries(['color','background-color','font-size','font-family','display','visibility','padding','margin','border'].map(k=>[k,style.getPropertyValue(k)]))})
  if(el.shadowRoot)enqueue(el.shadowRoot.children,path+' ::shadow > ')
  if(el instanceof HTMLTemplateElement)enqueue(el.content.children,path+' ::template > ')
  enqueue(el.children,path+' > ')
 }
 return {nodes,scroll}
}
// Evaluated against an iframe's owning element in its parent document. Match
// the paths used by snapshotDocument, including owners inside open shadow roots.
function ownerLocation(el:Element){
 const parts:string[]=[]
 let current:Element|null=el
 while(current){
  const parent:ParentNode|null=current.parentNode as ParentNode|null
  const index=parent?Array.prototype.indexOf.call(parent.children,current)+1:1
  parts.unshift(current.localName+':nth-child('+index+')')
  if(parent instanceof ShadowRoot){parts.unshift('::shadow');current=parent.host}
  else current=current.parentElement
 }
 const rect=el.getBoundingClientRect()
 return {path:parts.join(' > ').replace(/ > ::shadow > /g,' ::shadow > '),x:rect.x+el.clientLeft,y:rect.y+el.clientTop}
}
export async function captureDom(page:Page,rules:CaptureRules|undefined,fullPage:boolean,signal?:AbortSignal):Promise<DomNode[]>{
 const main=page.mainFrame(),nodes:DomNode[]=[]
 const expected=new Set(page.frames()),visited=new Set<Frame>()
 const excluded=new Set<Frame>()
 const options={maskSelectors:rules?.maskSelectors??[],ignoreAttributes:rules?.ignoreAttributes??[]}
 async function visit(frame:Frame,prefix:string,offset:{x:number;y:number}){
  signal?.throwIfAborted()
  const snapshot=await frame.evaluate(snapshotDocument,{...options,prefix,offset,fullPage})
  if(frame===main&&fullPage)for(const node of snapshot.nodes){node.rect.x+=snapshot.scroll.x;node.rect.y+=snapshot.scroll.y}
  nodes.push(...snapshot.nodes);visited.add(frame)
  const paths=new Set(snapshot.nodes.map(n=>n.path))
  const childOffset=frame===main&&fullPage?{x:snapshot.scroll.x,y:snapshot.scroll.y}:offset
  for(const child of frame.childFrames()){
   signal?.throwIfAborted()
   const owner=await child.frameElement()
   let location:ReturnType<typeof ownerLocation>
   try{location=await owner.evaluate(ownerLocation)}finally{await owner.dispose()}
   const ownerPath=prefix+location.path
   if(!paths.has(ownerPath)){
    // The owner or an ancestor was explicitly masked. Do not capture its
    // document (or any descendant frames) as an unmasked subtree.
    if(!options.maskSelectors.length)throw new Error('Iframe changed during DOM capture')
    const mark=(f:Frame)=>{excluded.add(f);for(const c of f.childFrames())mark(c)}
    mark(child);continue
   }
   await visit(child,ownerPath+' ::frame > ',{x:childOffset.x+location.x,y:childOffset.y+location.y})
  }
 }
 await visit(main,'',{x:0,y:0})
 signal?.throwIfAborted()
 if([...expected,...page.frames()].some(frame=>!visited.has(frame)&&!excluded.has(frame))||[...visited].some(frame=>frame.isDetached()))throw new Error('Page frames changed during DOM capture; retry with a readiness selector')
 return nodes
}
