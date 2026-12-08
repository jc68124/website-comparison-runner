import {useState} from 'react'
import {DetailDialog} from './NavigationWarnings'
import {MAX_CONFIG_BYTES,parseCollections,serializeCollections} from '../../packages/core/src/collection-config'
import type {Profile} from '../../packages/core/src/profiles'
export function CollectionJsonDialog({profiles,single=false,onClose,onImport}:{profiles?:Profile[];single?:boolean;onClose:()=>void;onImport:(profiles:Profile[])=>void}){
 const exporting=profiles!==undefined
 const [text,setText]=useState(()=>exporting?serializeCollections(profiles,single):''),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false)
 async function action(fn:()=>Promise<void>){setBusy(true);setError('');setFeedback('');try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 function importNow(){try{setError('');onImport(parseCollections(text))}catch(e){setError(e instanceof Error?e.message:String(e))}}
 return <DetailDialog title={exporting?'Export collection JSON':'Import collection JSON'} onClose={()=>{if(!busy)onClose()}}>
 <div className="space-y-2">
 <p className="field-description">{exporting?'Copy or save the raw configuration. A single collection is compatible with the CLI profile format.':'Paste a collection object or an array of collections, or choose a JSON file. Duplicate names are imported as separate copies.'}</p>
 <p className="text-xs text-amber-200">Authentication profile IDs are included, not saved sessions. Review URLs and journey values for sensitive data before sharing. Imported profiles may need local authentication assignments.</p>
 <label className="field-label">Configuration JSON<textarea aria-label="Configuration JSON" className="font-mono collection-json" spellCheck={false} autoComplete="off" readOnly={exporting} disabled={busy} value={text} rows={16} onChange={e=>{setText(e.target.value);setError('')}}/></label>
 <div className="flex flex-wrap items-center gap-2">{exporting?<><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>void action(async()=>{await window.desktop.copyCollections(profiles,single);setFeedback('Copied to clipboard')})}>Copy JSON</button><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>void action(async()=>{if(await window.desktop.exportCollections(profiles,single))setFeedback('JSON file saved')})}>Save JSON file</button></>:<><label className="btn btn-outline cursor-pointer">Choose JSON file<input type="file" accept=".json,application/json" className="sr-only" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;void action(async()=>{if(file.size>MAX_CONFIG_BYTES)throw new Error('Configuration exceeds 2 MB');setText(await file.text())})}}/></label><button type="button" className="btn btn-primary" disabled={busy||!text.trim()} onClick={importNow}>Import collections</button></>}</div>
 {error&&<p className="alert-error" role="alert">{error}</p>}{feedback&&<p className="text-xs text-emerald-300" role="status">{feedback}</p>}
 </div></DetailDialog>
}
