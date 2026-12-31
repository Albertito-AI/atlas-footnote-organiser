import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

test('public failure receipt, explicit example, delivery retry, stale responses and demo isolation',async()=>{
  const read=name=>readFileSync(new URL('../docs/'+name,import.meta.url),'utf8');
  const dom=new JSDOM(read('index.html'),{url:'https://alberttansinhon.com/atlas-footnote-organiser/formatter/',pretendToBeVisual:true});
  const {window}=dom;
  for (const key of ['window','document','navigator','location','Option','localStorage']) Object.defineProperty(globalThis,key,{value:key==='window'?window:window[key],configurable:true});
  window.scrollTo=()=>{};
  const $=id=>window.document.getElementById(id), sent=[];
  globalThis.fetch=(url,options)=>{
    if (String(url).startsWith('https://alberttansinhon.com/atlas-footnote-organiser/diagnostics/')) {
      return new Promise(resolve=>sent.push({url,body:JSON.parse(options.body),reply:ok=>resolve(Response.json({recorded:ok},{status:ok?200:503}))}));
    }
    return Promise.resolve(new Response(url instanceof URL?readFileSync(url,'utf8'):read(url)));
  };
  const change=(id,value,event='input')=>{const el=$(id);el.value=value;el.dispatchEvent(new window.Event(event,{bubbles:true}));};
  const wait=async condition=>{for(let i=0;i<100;i++){if(condition())return;await new Promise(resolve=>setTimeout(resolve,10));}assert.fail('The expected report status did not appear');};
  try {
    await import(new URL('../docs/'+document.querySelector('script[type="module"]').getAttribute('src'),import.meta.url));
    assert.equal(sent.length,0);assert.ok($('conversion-problem').hidden);
    change('raw','Ibid., 44.');assert.equal(sent.length,0);$('convert').click();
    assert.equal(sent.length,1);assert.match($('problem-log').textContent,/Recording/u);
    assert.deepEqual(Object.keys(sent[0].body),['id','reason','style','output']);
    assert.equal(sent[0].body.reason,'shortReference');
    change('ui-lang','fr','change');change('ui-lang','en','change');assert.equal(sent.length,1);
    sent[0].reply(false);await wait(()=>!$('problem-retry').hidden);
    $('problem-retry').click();assert.equal(sent.length,2);assert.deepEqual(sent[1].body,sent[0].body);
    sent[1].reply(true);await wait(()=>$('problem-log').textContent.includes('was recorded'));
    assert.equal($('share-text').value,'Ibid., 44.');
    $('problem-share').open=true;
    // A visitor can type before the browser delivers its queued details toggle.
    change('share-text','Redacted example');
    await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal($('share-text').value,'Redacted example');assert.equal(sent.length,2);
    $('problem-share').open=false;$('problem-share').open=true;
    assert.equal($('share-text').value,'Redacted example');
    $('share-send').click();assert.equal(sent.length,3);assert.equal(sent[2].body.example,'Redacted example');
    assert.equal(sent[2].body.id,sent[0].body.id);assert.equal(sent[2].body.consent,true);
    sent[2].reply(true);await wait(()=>$('share-status').textContent.includes('sent for private review'));
    assert.ok($('share-send').disabled);
    change('raw','Ibid.');$('convert').click();assert.equal(sent.length,4);
    change('raw','Fresh reference');sent[3].reply(false);
    await new Promise(resolve=>setTimeout(resolve,25));assert.ok($('conversion-problem').hidden);
    window.location.hash='#demo';await wait(()=>$('demo-link').hidden);
    change('raw','Ibid.');$('convert').click();assert.equal(sent.length,4);assert.ok($('problem-log').hidden);assert.ok($('problem-share').hidden);
  } finally {dom.window.close();}
});
