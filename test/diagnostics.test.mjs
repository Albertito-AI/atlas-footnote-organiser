import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnose,recordFailure,isPublicWorkspace} from '../docs/assets/diagnostics.mjs';
import {failureCopy,reportCopy} from '../docs/assets/failure-copy.mjs';
import {languageNames} from '../docs/assets/i18n.mjs';

test('the diagnostic distinguishes what a visitor can correct from an unavailable lookup',()=>{
  for (const [key,data,reason] of [
    ['fixPaste',{raw:'Ibid., 4.'},'shortReference'],['fixPaste',{raw:'(Lee, 2024)'},'shortReference'],
    ['fixPaste',{raw:'unclear text'},'unrecognisedLayout'],['invalidData',{issue:'invalidDate'},'invalidDate'],
    ['invalidData',{numeric:true,paperNumber:'0'},'invalidNumber'],['fixPaste',{raw:'x'.repeat(12001)},'textTooLong'],
    ['noDoi',{},'invalidDoi'],['lookupFail',{},'lookupUnavailable'],['authorsNoMatch',{},'noAuthorMatch'],
    ['chooseNumbering',{},''],['fetching',{},''],['empty',{},'']
  ]) assert.equal(diagnose(key,data),reason);
  for (const lang of Object.keys(languageNames)) {
    assert.deepEqual(Object.keys(failureCopy[lang].reasons),Object.keys(failureCopy.en.reasons));
    assert.equal(reportCopy[lang].length,reportCopy.en.length);
  }
});
test('the automatic request omits text, referrer and credentials, and a receipt requires successful storage',async()=>{
  const event={id:crypto.randomUUID(),reason:'shortReference',style:'apa',output:'cite',raw:'private paste',original:'private paste'};
  let body,url,init;
  const send=async (address,options)=>{url=address;init=options;body=JSON.parse(options.body);return Response.json({recorded:true});};
  assert.equal(await recordFailure(event,undefined,send),true);
  assert.equal(url,'https://alberttansinhon.com/atlas-footnote-organiser/diagnostics/v1/failures');
  assert.deepEqual(Object.keys(body),['id','reason','style','output']);
  assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer');
  assert.equal(await recordFailure(event,'Edited example',send),true);
  assert.equal(url,'https://alberttansinhon.com/atlas-footnote-organiser/diagnostics/v2/examples');
  assert.equal(body.example,'Edited example');assert.equal(body.consent,true);
  assert.equal(await recordFailure(event,undefined,async()=>new Response('{}',{status:503})),false);
  assert.equal(await recordFailure(event,undefined,async()=>Response.json({recorded:false})),false);
  assert.equal(await recordFailure(event,undefined,async()=>{throw Error('Offline');}),false);
  assert.equal(isPublicWorkspace(new URL('https://albertito-ai.github.io/atlas-footnote-organiser/')),true);
  assert.equal(isPublicWorkspace(new URL('https://alberttansinhon.com/atlas-footnote-organiser/formatter/')),true);
  for (const url of ['https://alberttansinhon.com/atlas-footnote-organiser/','https://alberttansinhon.com/another-tool/','http://localhost/atlas-footnote-organiser/','https://albertito-ai.github.io/another-tool','https://example.org/atlas-footnote-organiser/']) assert.equal(isPublicWorkspace(new URL(url)),false);
});
