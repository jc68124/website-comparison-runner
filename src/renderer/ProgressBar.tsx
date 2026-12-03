type Tone='running'|'completed'|'failed'|'cancelled'
export function ProgressBar({label,value,max=100,tone='running'}:{label:string;value?:number;max?:number;tone?:Tone}){
  const maximum=Number.isFinite(max)&&max>0?max:100
  const current=value!==undefined&&Number.isFinite(value)?Math.max(0,Math.min(maximum,value)):undefined
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={current} className={'progress-track '+tone+(current===undefined?' indeterminate':'')}>
    <div className="progress-fill" style={current===undefined?undefined:{width:(current/maximum*100)+'%'}}/>
  </div>
}
