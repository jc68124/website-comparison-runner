import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distribution,distributionLabels,runStatusLabels,domKindLabels,updateStatusLabels,domCategory,domFieldLabel} from '../src/presentation'
import {updatePolicy} from '../src/update-policy'
test('distribution labels distinguish installed, portable and development builds',()=>{assert.equal(distributionLabels[distribution(true,false)],'Installed');assert.equal(distributionLabels[distribution(false,false)],'Development');assert.equal(distributionLabels[distribution(true,true)],'Portable')})
test('status labels are user-facing rather than internal state names',()=>{assert.equal(runStatusLabels.completed,'Completed');assert.equal(domKindLabels.added,'Added');assert.equal(updateStatusLabels.available,'Update available')})
test('only installed Windows builds with update config can install',()=>{assert.equal(updatePolicy(true,false,'win32','provider: github').canInstall,true);for(const args of [[false,false,'win32','provider: github'],[true,true,'win32','provider: github'],[true,false,'linux','provider: github'],[true,false,'win32',undefined]] as const)assert.equal(updatePolicy(args[0],args[1],args[2],args[3]).canInstall,false)})
test('unsigned releases require confirmation, publisher configuration is recognized',()=>{assert.equal(updatePolicy(true,false,'win32','provider: github').publisherConfigured,false);assert.equal(updatePolicy(true,false,'win32','publisherName:\n  - Example Publisher').publisherConfigured,true);assert.equal(updatePolicy(true,false,'win32','publisherName: []').publisherConfigured,false)})

test('empty publisher configuration does not enable automatic installation',()=>{for(const config of ['publisherName:\nprovider: github','publisherName: null','publisherName: []','publisherName:\n  - ""'])assert.equal(updatePolicy(true,false,'win32',config).publisherConfigured,false)})

test('DOM field categories separate text from literal text attributes',()=>{
 const examples=[['text','text','Text content'],['@text','attribute','Attribute: text'],['@aria-label','attribute','Attribute: aria-label'],['position','structure','Structure: Element position'],['element','structure','Structure: Element'],['css:color','style','Computed style: color'],['layout:x','layout','Layout: x']] as const
 for(const [field,category,label] of examples){assert.equal(domCategory(field),category);assert.equal(domFieldLabel(field),label)}
})
