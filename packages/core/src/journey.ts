import type {Page} from 'playwright'
import type {JourneyStep} from './index'
export async function executeJourney(page:Page,steps:JourneyStep[],signal?:AbortSignal){
  for(const [index,step] of steps.entries()){
    signal?.throwIfAborted()
    try{
      const loc=page.locator(step.selector).first()
      switch(step.action){
        case 'click':await loc.click();break
        case 'wait':await loc.waitFor({state:'visible'});break
        case 'check':await loc.check();break
        case 'uncheck':await loc.uncheck();break
        case 'fill':await loc.fill(step.value);break
        case 'select':await loc.selectOption(step.value);break
        case 'press':await loc.press(step.value);break
        case 'fillSecret':{const value=process.env[step.env];if(value===undefined)throw new Error('Missing secret');await loc.fill(value);break}
      }
    }catch{throw new Error('Journey step '+(index+1)+' ('+step.action+') failed')}
  }
}
