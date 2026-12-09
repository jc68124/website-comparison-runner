import {navigationWarnings} from './navigation'
import { compareDom } from './dom'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { DEFAULT_COLOUR_TOLERANCE, type CaptureResult, type ComparisonResult, type VisualDiff } from './index'
export function compareImages(a:Buffer,b:Buffer,tolerance=DEFAULT_COLOUR_TOLERANCE,includeImages=true):VisualDiff {
  if(!Number.isFinite(tolerance)||tolerance<0||tolerance>1)throw new Error('Tolerance must be between 0 and 1')
  const first=PNG.sync.read(a), second=PNG.sync.read(b)
  const width=Math.max(first.width,second.width),height=Math.max(first.height,second.height)
  if(width*height>32000000)throw new Error('Comparison image is too large')
  function pad(source:ReturnType<typeof PNG.sync.read>){const result=new PNG({width,height});for(let y=0;y<source.height;y++){const offset=y*source.width*4;source.data.copy(result.data,y*width*4,offset,offset+source.width*4)}return result}
  const left=pad(first),right=pad(second),diff=new PNG({width,height})
  let changedPixels=pixelmatch(left.data,right.data,diff.data,width,height,{threshold:tolerance})
  // Padding is transparent; explicitly count pixels only present on one side.
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const presentA=x<first.width&&y<first.height,presentB=x<second.width&&y<second.height
    if(presentA===presentB)continue
    const i=(y*width+x)*4
    if(diff.data[i]!==255||diff.data[i+1]!==0||diff.data[i+2]!==0){changedPixels++;diff.data.set([255,0,0,255],i)}
  }
  // Reuse the exact counted red pixels; grayscale context and yellow antialiasing
  // are not changes. Transparent pixels keep the original screenshots visible.
  const mask=includeImages?new PNG({width,height}):undefined
  let firstChange:VisualDiff['firstChange']
  for(let i=0;i<diff.data.length;i+=4){
    if(diff.data[i]===255&&diff.data[i+1]===0&&diff.data[i+2]===0){firstChange??={x:(i/4)%width,y:Math.floor(i/4/width)};if(mask){mask.data[i]=255;mask.data[i+1]=35;mask.data[i+2]=75;mask.data[i+3]=155}}
  }
  return {firstChange,mask:mask?PNG.sync.write(mask).toString('base64'):undefined,changedPixels,totalPixels:width*height,ratio:changedPixels/(width*height),width,height,diff:includeImages?PNG.sync.write(diff).toString('base64'):'',dimensionsChanged:first.width!==second.width||first.height!==second.height}
}
export function compareCaptures(a:CaptureResult,b:CaptureResult,tolerance:number,includeImages=true):ComparisonResult{
  const dom=compareDom(a,b)
  const warnings:string[]=[]
  if(!a.manifest.domCaptureVersion&&!b.manifest.domCaptureVersion)warnings.push('Legacy DOM snapshots contain only selected attributes and elements; recapture both pages for full coverage.')
  if((a.manifest.browser??'chromium')!==(b.manifest.browser??'chromium'))warnings.push('Different browsers are being compared; rendering differences may be browser-specific')
  else if(a.manifest.browserVersion!==b.manifest.browserVersion)warnings.push('Browser versions differ')
  if(JSON.stringify(a.manifest.viewport)!==JSON.stringify(b.manifest.viewport)||a.manifest.fullPage!==b.manifest.fullPage||JSON.stringify(a.manifest.rules)!==JSON.stringify(b.manifest.rules))warnings.push('Capture settings differ')
  const visual=compareImages(Buffer.from(a.screenshot,'base64'),Buffer.from(b.screenshot,'base64'),tolerance,includeImages)
  if(visual.dimensionsChanged)warnings.push('Screenshot dimensions differ')
  return {domCaptureVersion:a.manifest.domCaptureVersion,referenceId:a.manifest.id,targetId:b.manifest.id,visual,dom,warnings,navigationWarnings:navigationWarnings(a,b)}
}
