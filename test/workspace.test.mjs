import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {messages,languageNames} from '../docs/assets/i18n.mjs';
import {helpText} from '../docs/assets/help-text.mjs';
import {locales,examples,styles} from '../docs/assets/catalog.mjs';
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
function convertTo(style,output='cite') {
  change('target',style+':'+output);
  $('convert').click();
}
function loadExample(key) {
  change('sample',key);
  $('convert').click();
}
const sample=examples.article.raw;
let start;
test('the first visit has an empty paste box and a single menu beside Convert now',async()=>{
  assert.equal($('raw').value,'');assert.ok($('copy').disabled);assert.ok($('copy-row').hidden);
  assert.equal($('source-tools').open,false);assert.equal($('citation-options').open,false);
  assert.equal($('target').nextElementSibling,$('convert'));
  const choices=[...$('target').options].map(option=>option.value);
  assert.deepEqual(new Set(choices),new Set(styles.flatMap(style=>style.id==='bluebook-law-review'
    ? [style.id+':cite'] : [style.id+':cite',style.id+':reference'])));
  $('convert').click();assert.equal(document.activeElement,$('raw'));assert.equal($('source-status').textContent,messages.en.pasteFirst);
  loadExample('article');await ready();start=$('citation').textContent;
});
for (const lang of Object.keys(languageNames)) test('interface '+lang+' retains both the source and citation',async ()=>{
  change('ui-lang',lang);await ready();
  assert.equal(document.documentElement.lang,lang);assert.equal(document.documentElement.dir,lang==='ar'?'rtl':'ltr');
  assert.equal(localStorage.getItem('atlas-footnote-organiser.ui'),lang);
  assert.equal($('convert').textContent,messages[lang].convertNow);assert.equal($('demo-link').textContent,messages[lang].tryDemo);
  assert.equal($('help-steps').querySelector('h2').textContent,helpText[lang].stepTitles[0]);
  assert.equal($('raw').value,sample);assert.equal($('locale').value,'');assert.equal($('citation').textContent,start);
});
for (const lang of Object.keys(locales)) test('Arabic interface retains source while citation locale changes to '+lang,async ()=>{
  change('ui-lang','ar');convertTo('apa');change('locale',lang);await ready();
  assert.equal(document.documentElement.dir,'rtl');assert.equal($('raw').value,sample);
  assert.match($('citation').textContent,/Baron/);assert.match($('citation').textContent,/194/);assert.equal($('citation').dir,'auto');
});
test('paste, review, edit, change input type, switch outputs and clear through the form',async ()=>{
  change('ui-lang','en');change('locale','');convertTo('chicago-notes-bibliography');
  click('[data-mode="paste"]');change('raw','Mantel, Hilary. Wolf Hall. Picador, 2010.','input');
  assert.ok($('copy').disabled);$('convert').click();await ready();
  assert.ok(!$('paste-panel').hidden);$('review-details').click();assert.ok(!$('manual-panel').hidden);
  assert.equal($('f-title').value,'Wolf Hall');assert.equal($('f-publisher').value,'Picador');
  change('f-title','The Edited Title','input');assert.ok($('copy').disabled);await ready();assert.match($('citation').textContent,/The Edited Title/);
  convertTo($('target').value.split(':')[0],'reference');await ready();assert.ok($('pin').disabled);
  change('source-type','webpage');await ready();assert.equal($('f-title').value,'The Edited Title');assert.ok($('f-URL'));
  $('clear').click();assert.ok($('copy').disabled);assert.equal(document.activeElement.id,'f-title');
});
test('invalid or multiple records retain the original text for review and cannot copy a stale note',async ()=>{
  loadExample('us');await ready();click('[data-mode="paste"]');const text='[{"title":"A"},{"title":"B"}]';
  change('raw',text,'input');$('convert').click();assert.ok($('copy').disabled);assert.equal($('raw').value,text);
  change('raw','ibid.','input');$('convert').click();assert.ok($('copy').disabled);assert.ok($('source-tools').open);click('[data-mode="manual"]');assert.equal($('f-title').value,'');assert.equal($('original').textContent,'ibid.');
});
test('DOI success, cancellation and an obsolete response through the workspace',async ()=>{
  click('[data-mode="doi"]');change('doi-in','10.1000/study','input');
  remote=async ()=>new Response(JSON.stringify({type:'book',title:'Reviewed Book',DOI:'10.1000/study',publisher:'Study Press'}));
  $('convert').click();await ready();assert.equal($('f-title').value,'Reviewed Book');
  click('[data-mode="doi"]');let resolveLate;remote=async()=>new Promise(ok=>{resolveLate=ok;});
  change('doi-in','10.1000/late','input');$('convert').click();await waitFor(()=>!!resolveLate);
  loadExample('book');await ready();resolveLate(new Response(JSON.stringify({type:'book',title:'Late result',DOI:'10.1000/late'})));
  await new Promise(ok=>setTimeout(ok,30));assert.equal($('raw').value,examples.book.raw);assert.doesNotMatch($('citation').textContent,/Late result/);
});
test('copy has the rich, plain and selected-text paths',async ()=>{
  loadExample('article');convertTo('chicago-notes-bibliography');await ready();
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
  convertTo('ieee');change('paper-number','0','input');await waitFor(()=>$('citation').textContent===messages.en.invalidData);
  assert.ok($('copy').disabled);change('paper-number','99999','input');await ready();assert.match($('citation').textContent,/99999/);
});

test('copy the MLA alternative and switch to APA’s two separate quotation fragments',async()=>{
  change('ui-lang','en');loadExample('article');convertTo('modern-language-association');await ready();
  assert.equal($('parentheses').hidden,false);assert.equal($('named-forms').querySelector('.parenthesis-value').textContent,'(194)');
  let plain;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{plain=text;}}});
  $('named-forms').querySelector('button').click();await waitFor(()=>plain==='(194)');assert.equal($('citation').textContent,'(Baron 194)');
  convertTo('apa');await ready();assert.deepEqual([...$('named-forms').querySelectorAll('.parenthesis-value')].map(n=>n.textContent),['(2013)','(p. 194)']);
  convertTo($('target').value.split(':')[0],'reference');await ready();assert.ok($('parentheses').hidden);
});
test('a case explanation survives a style switch for the same citation and resets when the source changes',async()=>{
  loadExample('us');convertTo('bluebook-law-review');await ready();assert.equal($('explanation-form').hidden,false);
  change('case-explanation','discussing equality','input');await ready();assert.match($('citation').textContent,/\(1954\) \(discussing equality\)\.$/);
  change('case-explanation','incomplete (','input');await waitFor(()=>$('citation').textContent.includes('short phrase'));assert.ok($('copy').disabled);assert.equal($('explanation-form').hidden,false);
  change('case-explanation','discussing equality','input');await ready();convertTo('apa');await ready();assert.ok($('parentheses').hidden);
  convertTo('bluebook-law-review');await ready();assert.match($('citation').textContent,/discussing equality/);
  change('pin','494','input');await ready();assert.equal($('case-explanation').value,'');loadExample('article');await ready();assert.doesNotMatch($('citation').textContent,/discussing equality/);
});
test('Arabic recommendations retain right-to-left instructions and the source language selection',async()=>{
  loadExample('article');convertTo('apa');change('ui-lang','ar');change('locale','ar');await ready();
  assert.equal(document.documentElement.dir,'rtl');assert.ok($('parentheses-heading').textContent.match(/[\u0600-\u06ff]/u));assert.ok($('named-forms').textContent.includes('ص 194'));
  convertTo('ieee');await ready();assert.ok($('parentheses').hidden);
});

test('pasting one source converts directly to the requested output and preserves manual corrections',async()=>{
  change('ui-lang','en');change('locale','');
  click('[data-mode="paste"]');
  change('raw','Mantel, Hilary. Wolf Hall. Picador, 2010.','input');
  change('target','apa:reference');
  assert.equal($('citation').textContent,messages.en.empty);assert.ok($('copy').disabled);
  $('convert').click();await ready();
  assert.equal($('target').value,'apa:reference');
  assert.equal($('citation').textContent.trim(),'Mantel, H. (2010). Wolf Hall. Picador.');
  assert.ok($('citation').querySelector('i'));assert.equal(document.activeElement,$('result-title'));
  change('target','apa:cite');assert.ok($('copy').disabled);assert.ok($('copy-row').hidden);
  $('convert').click();await ready();assert.equal($('citation').textContent,'(Mantel, 2010)');
  $('review-details').click();change('f-title','Reviewed title','input');
  click('[data-mode="paste"]');convertTo('apa','reference');await ready();
  assert.match($('citation').textContent,/Reviewed title/);
});
test('a legal conversion retains the paragraph and reports an unsupported output without substituting a footnote',async()=>{
  change('raw',examples.uk.raw,'input');convertTo('oscola');await ready();
  assert.equal($('pin').value,'120');assert.equal($('label').value,'paragraph');
  assert.equal($('citation').textContent,'Patel v Mirza [2016] UKSC 42, [2017] AC 467 [120].');
  convertTo('oscola','reference');
  await waitFor(()=>$('citation').textContent===messages.en.manualLegal);
  assert.equal($('target').value,'oscola:reference');assert.ok($('copy').disabled);
});
test('the shared demo parses a sample, guides copying and returns the pending personal draft intact',async()=>{
  const draft='Ostrom, Elinor. Governing the Commons. Cambridge University Press, 1990.';
  change('raw',draft,'input');change('target','oscola:reference');
  $('citation-options').open=true;
  location.hash='demo';await waitFor(()=>!$('leave-demo').hidden);
  assert.equal($('raw').value,examples.article.raw);assert.ok($('copy').disabled);
  convertTo('apa');await ready();assert.equal($('citation').textContent,'(Baron, 2013)');
  assert.equal($('demo-tip').textContent,messages.en.demoReady);
  let pasted;
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{pasted=text;}}});
  $('copy').click();await waitFor(()=>$('demo-tip').textContent===messages.en.demoCopied);
  assert.equal(pasted,'(Baron, 2013)');
  location.hash='workspace';await waitFor(()=>!$('demo-link').hidden);
  assert.equal($('raw').value,draft);assert.equal($('target').value,'oscola:reference');
  assert.ok($('copy').disabled);assert.ok($('citation-options').open);assert.ok($('demo-tip').hidden);
});
test('a bare DOI uses one explicit conversion and an obsolete response cannot replace newer pasted input',async()=>{
  let calls=0,finish;
  remote=async()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
  change('raw','10.1000/old','input');
  assert.equal(calls,0);assert.equal($('raw-doi-hint').hidden,false);
  change('target','apa:reference');$('convert').click();await waitFor(()=>!!finish);
  change('raw',examples.article.raw,'input');$('convert').click();await ready();
  finish(new Response(JSON.stringify({type:'book',title:'Obsolete book',DOI:'10.1000/old'})));
  await new Promise(resolve=>setTimeout(resolve,30));assert.match($('citation').textContent,/Redefining reading/i);
  remote=async()=>new Response(JSON.stringify({type:'book',title:'Located source',DOI:'10.1000/new',publisher:'Study Press'}));
  change('raw','https://doi.org/10.1000/new','input');$('convert').click();await ready();
  assert.equal($('target').value,'apa:reference');assert.match($('citation').textContent,/Located source/);
  assert.equal($('raw').value,'https://doi.org/10.1000/new');
});
test('switching from an unfinished DOI back to an edited paste never copies an earlier record',async()=>{
  click('[data-mode="paste"]');change('raw',examples.book.raw,'input');convertTo('apa','reference');await ready();
  change('raw','ibid.','input');click('[data-mode="doi"]');change('doi-in','10.1000/unfinished','input');
  click('[data-mode="paste"]');$('convert').click();
  assert.equal($('raw').value,'ibid.');assert.equal($('source-status').textContent,messages.en.fixPaste);
  assert.ok($('copy').disabled);assert.doesNotMatch($('citation').textContent,/Ostrom/);
});
test('the pasted SSRN citation converts offline in every menu format and keeps its withdrawal notice visible',async()=>{
  change('ui-lang','en');change('locale','');click('[data-mode="paste"]');
  const raw=readFileSync(new URL('./fixtures/ssrn-cheng-owen.txt',import.meta.url),'utf8').trim();
  let lookups=0;remote=async()=>{lookups++;throw new Error('Unexpected lookup');};
  change('raw',raw,'input');
  const choices=[...$('target').options].map(option=>option.value);
  for (const value of choices) {
    change('target',value);$('convert').click();await ready();
    const result=$('citation').textContent;
    assert.equal($('target').value,value);
    assert.ok(result.trim(),value);
    assert.match($('checks').textContent,/withdrawn/iu);assert.equal($('checks').hidden,false);
    const [id,output]=value.split(':');
    if (output==='reference' || styles.find(s=>s.id===id).mode==='note') {
      assert.match(result,/withdrawn/iu,value);assert.match(result,/UTAUT2/iu,value);
      assert.match(result,/Cheng/iu,value);assert.match(result,/Owen/iu,value);
      assert.doesNotMatch(result,/Available at SSRN|\]\(http/iu,value);
    }
    if (value==='apa:cite') assert.equal(result,'(Cheng & Owen, 2024)');
  }
  assert.equal(lookups,0);assert.equal($('raw').value,raw);
  $('review-details').click();await ready();
  assert.equal($('source-type').value,'article');assert.equal($('f-issued').value,'2024-05-15');
  assert.equal($('f-DOI').value,'10.2139/ssrn.5241306');
  assert.equal($('f-URL').value,'https://ssrn.com/abstract=5241306');
});
const publicReferences=JSON.parse(readFileSync(new URL('./fixtures/pasted-references.json',import.meta.url),'utf8'));
test('pasted article number reaches the clipboard and a second reference clears it',async()=>{
  change('ui-lang','en');click('[data-mode="paste"]');
  change('raw',publicReferences.number,'input');convertTo('apa','reference');await ready();
  let copied;
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{copied=value;}}});
  $('copy').click();await waitFor(()=>copied?.includes('Article e0193972'));
  assert.match(copied,/“Dr\. House\.” PLoS ONE, 13\(3\)/);
  change('raw',publicReferences.number+' '+publicReferences.question,'input');
  assert.ok($('copy').disabled);$('convert').click();
  assert.equal($('source-status').textContent,messages.en.singleOnly);
  assert.ok($('copy').disabled);assert.ok($('copy-row').hidden);
  assert.equal($('raw').value,publicReferences.number+' '+publicReferences.question);
  change('raw',publicReferences.chapter,'input');$('convert').click();await ready();
  assert.match($('citation').textContent,/4th ed\., pp\. 115–129/);
  assert.equal($('source-status').textContent,'');
});
test('Singapore footnotes select the supplied report and expose its paragraph in the workspace',async()=>{
  change('raw',publicReferences.court,'input');convertTo('oscola');await ready();
  assert.equal($('citation').textContent,'Public Prosecutor v GCK and another matter [2020] 1 SLR 486, at [126].');
  assert.equal($('citation').querySelector('i').textContent,'Public Prosecutor v GCK and another matter');
  assert.equal($('label').value,'paragraph');assert.equal($('pin').value,'126');
  const neutralOnly=publicReferences.court.replace(', [2020] 1 SLR 486','');
  change('raw',neutralOnly,'input');$('convert').click();await ready();
  assert.match($('checks').textContent,/Singapore Law Reports/);
  convertTo('apa');await waitFor(()=>$('citation').textContent===messages.en.manualLegal);assert.ok($('copy').disabled);
});
test('a failed paste offers explicit DOI recovery and keeps the supplied reference for comparison',async()=>{
  const raw='Unfamiliar layout | Rybaczewska & Sparks | https://doi.org/10.1017/S0144686X20001932?utm_source=copy';
  const calls=[];
  const deposit={type:'journal-article',title:'Ageing consumers and e-commerce activities',author:[{family:'Rybaczewska',given:'M.'},{family:'Sparks',given:'L.'}],volume:'42',issue:'8',page:'1879-1898',issued:{'date-parts':[[2021,1,25]]},'published-print':{'date-parts':[[2022,8]]},'container-title':'Ageing and Society',DOI:'10.1017/S0144686X20001932'};
  remote=async(url)=>{calls.push(url);return Response.json(deposit);};
  change('raw',raw,'input');convertTo('apa');
  const button=$('recover-doi');
  assert.equal(button.hidden,false);assert.equal(button.dataset.doi,'10.1017/S0144686X20001932');
  assert.equal(document.activeElement,button);assert.equal($('source-status').textContent,messages.en.doiHelp);
  await new Promise(ok=>setTimeout(ok,30));assert.deepEqual(calls,[]);
  button.click();await ready();
  assert.deepEqual(calls,['https://doi.org/10.1017/S0144686X20001932']);
  assert.equal($('citation').textContent,'(Rybaczewska & Sparks, 2022)');
  assert.equal($('raw').value,raw);assert.equal($('original').textContent,raw);assert.ok(button.hidden);
  change('raw',raw,'input');$('convert').click();assert.equal(button.hidden,false);
  change('raw','ibid.','input');assert.ok(button.hidden);assert.ok($('copy').disabled);
});
const aloudat=JSON.parse(readFileSync(new URL('./fixtures/crossref-aloudat.json',import.meta.url),'utf8'));
test('the reported Aloudat paste converts in all menu formats with one author lookup and a copyable APA reference',async()=>{
  change('ui-lang','en');change('locale','');click('[data-mode="paste"]');
  const calls=[];let finish;
  remote=(url,options)=>{calls.push({url,options});return new Promise(resolve=>{finish=resolve;});};
  change('raw',aloudat.paste,'input');change('target','chicago-notes-bibliography:cite');
  assert.equal(calls.length,0);assert.equal($('raw-author-hint').hidden,false);
  assert.match($('raw-author-hint').textContent,/article title to Crossref/);
  $('convert').click();assert.equal(calls.length,1);assert.equal($('citation').textContent,messages.en.fetching);
  assert.equal($('convert').disabled,true);assert.ok($('copy-row').hidden);
  finish(Response.json({message:{items:[aloudat.work]}}));await ready();
  assert.equal($('source-status').textContent,messages.en.authorsFound);
  assert.equal($('raw-author-hint').hidden,true);assert.match($('citation').textContent,/Mohammad Z\. Aloudat et al\./);
  assert.match($('citation').textContent,/IEEE Access/);
  let copied;
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async x=>{copied=x;}}});
  const options=[...$('target').options].map(option=>option.value);
  assert.equal(options.length,23);
  for (const target of options) {
    change('target',target);$('convert').click();await ready();
    const text=$('citation').textContent;
    assert.ok(text.trim(),target);assert.equal($('copy-row').hidden,false);
    if (target==='apa:cite') assert.equal(text,'(Aloudat et al., 2025)');
    if (target==='apa:reference') {
      for (const {family} of aloudat.work.author) assert.ok(text.includes(family),family);
      assert.match(text,/IEEE Access, 13, 58302[–-]58350/);
      assert.match(text,/6G/);assert.ok(text.includes(aloudat.work.DOI));
      $('copy').click();await waitFor(()=>copied===text);
    }
  }
  assert.equal(calls.length,1);assert.equal($('raw').value,aloudat.paste);
});
test('selecting a different style during lookup finishes the ongoing conversion in the chosen style',async()=>{
  let finish;let request;let calls=0;
  remote=(_url,options)=>{calls++;request=options;return new Promise(resolve=>{finish=resolve;});};
  change('raw',aloudat.paste,'input');convertTo('chicago-notes-bibliography');
  change('target','apa:cite');
  assert.equal(request.signal.aborted,false);assert.equal($('citation').textContent,messages.en.fetching);
  finish(Response.json({message:{items:[aloudat.work]}}));await ready();
  assert.equal(calls,1);assert.equal($('citation').textContent,'(Aloudat et al., 2025)');
});
test('no match or service failure gives a visible, retryable result and cannot replace a newer citation',async()=>{
  let finish;let request;
  remote=async()=>Response.json({message:{items:[]}});
  change('raw',aloudat.paste,'input');convertTo('apa');
  await waitFor(()=>$('citation').textContent===messages.en.authorsNoMatch);
  assert.equal($('raw').value,aloudat.paste);assert.ok($('copy-row').hidden);
  remote=async()=>new Response('',{status:503});$('convert').click();
  await waitFor(()=>$('citation').textContent===messages.en.authorsUnavailable);
  assert.ok($('copy').disabled);assert.equal($('convert').disabled,false);
  remote=(_url,options)=>{request=options;return new Promise(resolve=>{finish=resolve;});};
  $('convert').click();change('raw','Mantel, Hilary. Wolf Hall. Picador, 2010.','input');
  assert.ok(request.signal.aborted);$('convert').click();await ready();
  finish(Response.json({message:{items:[aloudat.work]}}));await new Promise(ok=>setTimeout(ok,45));
  assert.equal($('citation').textContent,'(Mantel, 2010)');
  change('raw','ibid.','input');$('convert').click();
  assert.equal($('citation').textContent,messages.en.fixPaste);assert.ok($('copy-row').hidden);
});
test.after(()=>dom.window.close());

const multilingual=JSON.parse(readFileSync(new URL('./fixtures/multilingual-pastes.json',import.meta.url),'utf8'));
test('Ukrainian and Thai source pastes convert and copy across all 23 menu targets',async()=>{
  change('ui-lang','en');click('[data-mode="paste"]');change('locale','');
  let copied,lookups=0;
  remote=async()=>{lookups++;throw Error('Unexpected remote query');};
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{copied=text;}}});
  const targets=[...$('target').options].map(option=>option.value);
  assert.equal(targets.length,23);
  for (const [key,raw] of Object.entries(multilingual)) {
    change('raw',raw,'input');
    for (const target of targets) {
      change('target',target);$('convert').click();await ready();
      assert.equal($('conversion-problem').hidden,true);
      const output=$('citation').textContent.replace(/\s+/gu,' ').trim();
      assert.ok(output,target);
      if (target==='apa:cite') assert.equal(output,key==='thai'?'(Thedthong et al., 2023)':'(Костенко, 2025)');
      if (target==='apa:reference') {
        assert.match(output,key==='thai'?/Pichetworakoon, A\..*29\(2\), 69[–-]82/u:/Цифрова юрисдикція: модель.*4\(55\).*24[–-]45/u);
        $('copy').click();await waitFor(()=>copied===output);
      }
    }
    assert.equal($('raw').value,raw);assert.equal($('original').textContent,raw);
    assert.equal($('publisher-record').hidden,false);
  }
  assert.equal(lookups,0);
});
test('a failed attempt explains the problem, retains the paste and clears when the source is corrected',async()=>{
  const cases=[
    ['ibid.','shortened citation'],[multilingual.thai+' '+multilingual.ukrainian,'single source'],
    ['{"type":"book"}','read a title'],['{"title":"Only a title"}','source type'],
    ['{"type":"book","title":"Book","issued":{"date-parts":[[2025,15]]}}','one of the dates'],
    [multilingual.ukrainian.replace('24-45','24-46'),'journal’s record']
  ];
  for (const [raw,expected] of cases) {
    change('raw',raw,'input');assert.ok($('conversion-problem').hidden);
    $('convert').click();
    assert.equal($('conversion-problem').hidden,false);
    assert.ok($('problem-reason').textContent.includes(expected),raw);
    assert.ok($('problem-fix').textContent);assert.ok($('copy-row').hidden);
    assert.equal($('raw').value,raw);assert.ok($('problem-share').hidden);
  }
  $('problem-manual').click();assert.equal($('original').textContent,cases.at(-1)[0]);
  click('[data-mode="paste"]');change('raw',multilingual.ukrainian,'input');convertTo('apa');await ready();
  assert.ok($('conversion-problem').hidden);
});
test('unclear journal numbering offers two choices and does not report a failed conversion',async()=>{
  const raw=multilingual.ukrainian.replace('Інформація і право','Journal of Methods');
  change('raw',raw,'input');convertTo('apa','reference');
  await waitFor(()=>!$('numbering-choice').hidden);
  assert.ok($('conversion-problem').hidden);assert.ok($('copy-row').hidden);
  $('number-combined').click();await ready();
  assert.match($('citation').textContent,/4\(55\)/u);
  change('raw',raw,'input');convertTo('apa','reference');
  await waitFor(()=>!$('numbering-choice').hidden);$('number-separate').click();await ready();
  $('review-details').click();assert.equal($('f-volume').value,'4');assert.equal($('f-issue').value,'55');await ready();
});

test('creator note follows the interface language while keeping the creator’s published name', () => {
  const note = document.querySelector('.atlas-credit');
  for (const lang of Object.keys(languageNames)) {
    change('ui-lang',lang);
    assert.equal(note.querySelector('a[rel="author"]').textContent,'Albert Tan Sin Hon');
    for (const key of ['creator','lawResearch','pageQuestion','compareStyles','training']) {
      assert.equal(note.querySelector('[data-help="'+key+'"]').textContent,helpText[lang][key]);
    }
    assert.equal(note.closest('[dir]').dir,lang === 'ar' ? 'rtl' : 'ltr');
  }
  change('ui-lang','en');
});
