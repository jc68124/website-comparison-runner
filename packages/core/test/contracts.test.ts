import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateCaptureRequest } from '../src/index'
const valid = { url: 'https://example.com', viewport: { width: 1920, height: 1080 }, fullPage: true }
test('validates and normalises capture requests', () => assert.equal(validateCaptureRequest(valid).url, 'https://example.com/'))
test('rejects unsafe schemes and embedded credentials', () => {
  for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'https://u:p@example.com']) assert.throws(() => validateCaptureRequest({ ...valid, url }))
})
test('rejects invalid viewport', () => assert.throws(() => validateCaptureRequest({ ...valid, viewport: { width: 0, height: 1080 } })))

test('capture browser is optional and validates explicit choices',()=>{const request={url:'https://example.com',viewport:{width:1440,height:900},fullPage:true};assert.equal(validateCaptureRequest(request).browser,undefined);assert.equal(validateCaptureRequest({...request,browser:'firefox'}).browser,'firefox');assert.throws(()=>validateCaptureRequest({...request,browser:'custom executable'}))})
