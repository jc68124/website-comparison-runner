import type { CaptureResult, DomChange, DomNode } from './index'
export function compareDom(a:CaptureResult,b:CaptureResult):DomChange[]{
  if((a.manifest.domCaptureVersion??1)!==(b.manifest.domCaptureVersion??1))throw new Error('DOM capture versions differ. Capture both pages again to compare every attribute.')
  const full=(a.manifest.domCaptureVersion??1)>=2
  const output:DomChange[]=[]
  const textMode=b.manifest.rules?.textMode??'exact'
  const normaliseWhitespace=(value:string)=>value.replace(/\s+/g,' ').trim()
  const attrValue=(n:DomNode,attr:string)=>Object.hasOwn(n.attributes,attr)?n.attributes[attr]:undefined
  const counts=(nodes:DomNode[])=>{const map=new Map<string,number>();for(const node of nodes){const id=attrValue(node,'id');if(id)map.set(id,(map.get(id)??0)+1)}return map}
  const ca=counts(a.nodes),cb=counts(b.nodes)
  const key=(n:DomNode)=>{const id=attrValue(n,'id');return id&&ca.get(id)===1&&cb.get(id)===1?'id:'+id:'path:'+n.path}
  const left=new Map(a.nodes.map(n=>[key(n),n])),right=new Map(b.nodes.map(n=>[key(n),n]))
  const normalise=(value:string|undefined,url:string)=>{if(value===undefined)return undefined;try{const u=new URL(value);if(u.origin===new URL(url).origin)return '{origin}'+u.pathname+u.search+u.hash}catch{/* non-URL */}return value}
  for(const [k,n] of left){
    const m=right.get(k)
    if(!m){output.push({kind:'removed',path:n.path,field:'element',before:n.tag,referencePath:n.path});continue}
    const field=(name:string,before:string|undefined,after:string|undefined)=>{if(before!==after)output.push({kind:'changed',path:m.path,field:name,before,after,referencePath:n.path,targetPath:m.path})}
    field('tag',n.tag,m.tag);field('namespace',n.namespace,m.namespace);field('position',n.path,m.path)
    if(textMode!=='ignore-text'&&(textMode!=='ignore-whitespace'||normaliseWhitespace(n.text)!==normaliseWhitespace(m.text)))field('text',n.text,m.text)
    if(b.manifest.rules?.compareStyles)for(const name of new Set([...Object.keys(n.styles),...Object.keys(m.styles)]))field('css:'+name,n.styles[name],m.styles[name])
    if(b.manifest.rules?.compareLayout)for(const name of ['x','y','width','height'] as const){const tolerance=b.manifest.rules.layoutTolerance??1;if(Math.abs(n.rect[name]-m.rect[name])>tolerance)field('layout:'+name,n.rect[name].toFixed(2),m.rect[name].toFixed(2))}
    for(const attr of new Set([...Object.keys(n.attributes),...Object.keys(m.attributes)])){
      const before=attrValue(n,attr),after=attrValue(m,attr)
      // New captures compare literal attribute values; historical snapshots
      // retain the original same-origin URL normalisation for reproducibility.
      field('@'+attr,full?before:normalise(before,a.manifest.finalUrl),full?after:normalise(after,b.manifest.finalUrl))
    }
  }
  for(const [k,n] of right)if(!left.has(k))output.push({kind:'added',path:n.path,field:'element',after:n.tag,targetPath:n.path})
  return output
}
