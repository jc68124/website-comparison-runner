import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateBrowser,managedBrowser,readyBrowsers,preferredBrowser,browsersReady,type BrowserInventory} from '../src/browsers'
test('only known browser IDs are accepted',()=>{assert.equal(validateBrowser('edge'),'edge');for(const value of ['msedge','../chromium','--help',null,{}])assert.throws(()=>validateBrowser(value))})
test('system browsers cannot be installed or removed by managed operations',()=>{assert.equal(managedBrowser('firefox'),'firefox');assert.throws(()=>managedBrowser('chrome'));assert.throws(()=>managedBrowser('edge'))})

const inventory:BrowserInventory={directory:'test',entries:[{id:'chromium',state:'unavailable'},{id:'chrome',state:'ready'},{id:'edge',state:'ready'},{id:'firefox',state:'unknown'}]}
test('ready browser selection excludes unavailable and unchecked browsers',()=>{assert.deepEqual(readyBrowsers(inventory),['chrome','edge']);assert.equal(preferredBrowser(inventory),'chrome');assert.equal(preferredBrowser(undefined),undefined)})
test('run requires available browsers and no active browser operation',()=>{assert.equal(browsersReady(inventory,['chrome','edge']),true);assert.equal(browsersReady(inventory,['chromium']),false);assert.equal(browsersReady(inventory,[]),false);assert.equal(browsersReady({...inventory,operation:{kind:'refresh',message:'Checking'}},['chrome']),false)})
