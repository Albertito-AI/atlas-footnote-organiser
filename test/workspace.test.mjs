import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {messages,languageNames} from '../docs/assets/i18n.mjs';
import {helpText} from '../docs/assets/help-text.mjs';
import {locales,examples} from '../docs/assets/catalog.mjs';
import {safeFragment} from '../docs/assets/format.mjs';

const read=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
const dom=new JSDOM(read('index.html'),{url:'https://example.org/atlas/',pretendToBeVisual:true});
const {window}=dom;
for (const key of ['window','document','navigator','location','Option','localStorage'])
  Object.defineProperty(globalThis,key,{value:key==='window'?window:window[key],configurable:true});
window.scrollTo=()=>{};
let remote;
globalThis.fetch=async (url,options)=>String(url).startsWith('https:') ? remote(url,options) : new Response(url instanceof URL?readFileSync(url,'utf8'):read(url));
const entry=document.querySelector('script[type="module"]').getAttribute('src');
await import(new URL('../docs/'+entry,import.meta.url));
const $=id=>document.getElementById(id);
const click=selector=>document.querySelector(selector).click();
function change(id,value,event='change') {
  const input=$(id);input.value=value;input.dispatchEvent(new window.Event(event,{bubbles:true}));
}
async function waitFor(predicate) {
  for(let i=0;i<300;i++) {if(predicate()) return;await new Promise(ok=>setTimeout(ok,20));}
  assert.fail('Timed out waiting for the application. Preview: '+$('citation').textContent);
}
const ready=()=>waitFor(()=>!$('copy').disabled);
const sample=$('raw').value;
await ready();
const start=$('citation').textContent;
for (const lang of Object.keys(languageNames)) test('interface '+lang+' retains both the source and citation',async ()=>{
  change('ui-lang',lang);await ready();
  assert.equal(document.documentElement.lang,lang);assert.equal(document.documentElement.dir,lang==='ar'?'rtl':'ltr');
  assert.equal(localStorage.getItem('atlas-footnote-organiser.ui'),lang);
  assert.equal($('help-steps').querySelector('h2').textContent,helpText[lang].stepTitles[0]);
  assert.equal($('raw').value,sample);assert.equal($('locale').value,'');assert.equal($('citation').textContent,start);
});
for (const lang of Object.keys(locales)) test('Arabic interface retains source while citation locale changes to '+lang,async ()=>{
  change('ui-lang','ar');change('style','apa');change('locale',lang);await ready();
  assert.equal(document.documentElement.dir,'rtl');assert.equal($('raw').value,sample);
  assert.match($('citation').textContent,/Baron/);assert.match($('citation').textContent,/194/);assert.equal($('citation').dir,'auto');
});
test('paste, review, edit, change input type, switch outputs and clear through the form',async ()=>{
  change('ui-lang','en');change('locale','');change('style','chicago-notes-bibliography');
  click('[data-mode="paste"]');change('raw','Mantel, Hilary. Wolf Hall. Picador, 2010.','input');
  assert.ok($('copy').disabled);$('read').click();await ready();
  assert.equal($('f-title').value,'Wolf Hall');assert.equal($('f-publisher').value,'Picador');
  change('f-title','The Edited Title','input');assert.ok($('copy').disabled);await ready();assert.match($('citation').textContent,/The Edited Title/);
  click('[data-output="reference"]');await ready();assert.ok($('pin').disabled);
  change('source-type','webpage');await ready();assert.equal($('f-title').value,'The Edited Title');assert.ok($('f-URL'));
  $('clear').click();assert.ok($('copy').disabled);assert.equal(document.activeElement.id,'f-title');
});
test('invalid or multiple records retain the original text for review and cannot copy a stale note',async ()=>{
  change('sample','us');await ready();click('[data-mode="paste"]');const text='[{"title":"A"},{"title":"B"}]';
  change('raw',text,'input');$('read').click();assert.ok($('copy').disabled);assert.equal($('raw').value,text);
  change('raw','ibid.','input');$('read').click();assert.ok($('copy').disabled);assert.equal($('f-title').value,'');
});
test('DOI success, cancellation and an obsolete response through the workspace',async ()=>{
  click('[data-mode="doi"]');change('doi-in','10.1000/study','input');
  remote=async ()=>new Response(JSON.stringify({type:'book',title:'Reviewed Book',DOI:'10.1000/study',publisher:'Study Press'}));
  $('lookup').click();await ready();assert.equal($('f-title').value,'Reviewed Book');
  click('[data-mode="doi"]');let resolveLate;remote=async()=>new Promise(ok=>{resolveLate=ok;});
  change('doi-in','10.1000/late','input');$('lookup').click();await waitFor(()=>!!resolveLate);
  change('sample','book');await ready();resolveLate(new Response(JSON.stringify({type:'book',title:'Late result',DOI:'10.1000/late'})));
  await new Promise(ok=>setTimeout(ok,30));assert.equal($('raw').value,examples.book.raw);assert.doesNotMatch($('citation').textContent,/Late result/);
});
test('copy has the rich, plain and selected-text paths',async ()=>{
  change('sample','article');change('style','chicago-notes-bibliography');await ready();
  let formats,plain;
  globalThis.ClipboardItem=class {constructor(data){this.formats=data;}};
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async ([item])=>{formats=item.formats;}}});
  $('copy').click();await waitFor(()=>!!formats);assert.match(await formats['text/html'].text(),/<i>PMLA<\/i>/);
  const expected=await formats['text/plain'].text();assert.equal(expected,$('citation').textContent);
  navigator.clipboard.write=async()=>{throw new Error('Rich clipboard unavailable');};navigator.clipboard.writeText=async text=>{plain=text;};
  $('copy').click();await waitFor(()=>!!plain);assert.equal(plain,expected);
  navigator.clipboard.writeText=async()=>{throw new Error('Permission declined');};$('copy').click();await waitFor(()=>$('copy-status').textContent===messages.en.copyFail);
  assert.equal(window.getSelection().toString(),expected);
});
test('styled reference preserves its title and permitted inline formatting in the clipboard fragment',()=>{
  const box=document.createElement('div');box.append(safeFragment('<div class="csl-entry"><i>Éthique</i> &amp; <sup>[2]260</sup> <span style="font-variant:small-caps">Law</span></div>'));
  assert.equal(box.textContent,'Éthique & [2]260 Law');assert.equal(box.querySelector('span').style.fontVariant,'small-caps');
});
test('invalid paper number disables copy until a valid number is supplied',async ()=>{
  change('style','ieee');change('paper-number','0','input');await waitFor(()=>$('citation').textContent===messages.en.invalidData);
  assert.ok($('copy').disabled);change('paper-number','99999','input');await ready();assert.match($('citation').textContent,/99999/);
});
test.after(()=>dom.window.close());

test('copy the MLA alternative and switch to APA’s two separate quotation fragments',async()=>{
  change('ui-lang','en');change('sample','article');change('style','modern-language-association');await ready();
  assert.equal($('parentheses').hidden,false);assert.equal($('named-forms').querySelector('.parenthesis-value').textContent,'(194)');
  let plain;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{plain=text;}}});
  $('named-forms').querySelector('button').click();await waitFor(()=>plain==='(194)');assert.equal($('citation').textContent,'(Baron 194)');
  change('style','apa');await ready();assert.deepEqual([...$('named-forms').querySelectorAll('.parenthesis-value')].map(n=>n.textContent),['(2013)','(p. 194)']);
  click('[data-output="reference"]');await ready();assert.ok($('parentheses').hidden);
});
test('a case explanation survives a style switch for the same citation and resets when the source changes',async()=>{
  change('sample','us');change('style','bluebook-law-review');await ready();assert.equal($('explanation-form').hidden,false);
  change('case-explanation','discussing equality','input');await ready();assert.match($('citation').textContent,/\(1954\) \(discussing equality\)\.$/);
  change('case-explanation','incomplete (','input');await waitFor(()=>$('citation').textContent.includes('short phrase'));assert.ok($('copy').disabled);assert.equal($('explanation-form').hidden,false);
  change('case-explanation','discussing equality','input');await ready();change('style','apa');await ready();assert.ok($('parentheses').hidden);
  change('style','bluebook-law-review');await ready();assert.match($('citation').textContent,/discussing equality/);
  change('pin','494','input');await ready();assert.equal($('case-explanation').value,'');change('sample','article');await ready();assert.doesNotMatch($('citation').textContent,/discussing equality/);
});
test('Arabic recommendations retain right-to-left instructions and the source language selection',async()=>{
  change('sample','article');change('style','apa');change('ui-lang','ar');change('locale','ar');await ready();
  assert.equal(document.documentElement.dir,'rtl');assert.ok($('parentheses-heading').textContent.match(/[\u0600-\u06ff]/u));assert.ok($('named-forms').textContent.includes('ص 194'));
  change('style','ieee');await ready();assert.ok($('parentheses').hidden);
});
