import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lookupDoi,parseInput,fromDate,normalise,setField,fieldValue} from '../docs/assets/records.mjs';
import {renderCitation} from '../docs/assets/format.mjs';
import {styles,examples} from '../docs/assets/catalog.mjs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/crossref-grady.json',import.meta.url),'utf8'));
const read=p=>readFileSync(new URL('../docs/'+p,import.meta.url),'utf8');
const locales={'en-US':read('locales/locales-en-US.xml')};
const input=(id,item,settings={})=>({style:styles.find(s=>s.id===id),item,xml:read('styles/'+id+'.csl'),locales,...settings});
const cite=(id,item,settings)=>renderCitation(input(id,item,settings));

test('a captured DOI provider response resolves all five authors in order',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(fixture)));
  const item=await lookupDoi(fixture.DOI);assert.equal(item.type,'article-journal');assert.equal(item.DOI,fixture.DOI);
  assert.deepEqual(item.author.map(n=>n.family),['Grady','Her','Moreno','Perez','Yelinek']);
  assert.equal(cite('apa',item).html,'(Grady et al., 2019)');assert.equal(item.page,'207-217');
});
const dated=(...values)=>({'date-parts':[values]});
// Bibliographic fields from the Crossref deposit for 10.1017/S0144686X20001932.
const ageingDeposit={
  type:'journal-article',title:'Ageing consumers and e-commerce activities',DOI:'10.1017/s0144686x20001932',
  author:[{given:'Maria',family:'Rybaczewska'},{given:'Leigh',family:'Sparks'}],'container-title':'Ageing and Society',
  volume:'42',issue:'8',page:'1879-1898',issued:dated(2021,1,25),'published-online':dated(2021,1,25),
  'published-print':dated(2022,8),'journal-issue':{issue:'8','published-print':dated(2022,8)}
};
for (const [name,overrides,expected] of [
  ['issue with an earlier online-first date',{},[2022,8]],
  ['print date recorded only on the matching issue',{'published-print':undefined},[2022,8]],
  ['online publication of the matching issue',{'published-print':undefined,'journal-issue':{issue:'8','published-online':dated(2022,8)}},[2022,8]],
  ['date belonging to another issue',{'published-print':undefined,'journal-issue':{issue:'9','published-print':dated(2022,9)}},[2021,1,25]],
  ['online-first article with no volume or issue',{volume:undefined,issue:undefined},[2021,1,25]],
  ['impossible issue date',{'published-print':dated(2022,2,31),'journal-issue':undefined},[2021,1,25]],
  ['standalone preprint',{type:'posted-content',subtype:'preprint'},[2021,1,25]]
]) {
  test('DOI metadata uses the appropriate date for '+name,async t=>{
    t.mock.method(globalThis,'fetch',async()=>Response.json({...ageingDeposit,...overrides}));
    const item=await lookupDoi(ageingDeposit.DOI);
    assert.deepEqual(item.issued,dated(...expected));
    assert.match(cite('apa',item).html,new RegExp(String(expected[0])));
  });
}
test('a deposited preprint retains the date returned by explicit DOI lookup',async t=>{
  const record={type:'posted-content',subtype:'preprint',title:'A deposited preprint',DOI:'10.2139/ssrn.12345',issued:{'date-parts':[[2025]]}};
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(record)));
  const item=await lookupDoi(record.DOI);
  assert.equal(item.type,'article');assert.deepEqual(item.issued,record.issued);
});
test('unsupported registry types fall back and a provider corporate author remains literal',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(++calls===1 ? {...fixture,type:'unknown-registry-type'} : {...fixture,type:'proceedings-article',author:[{name:'International Science Council'}]})));
  const item=await lookupDoi(fixture.DOI);assert.equal(calls,2);assert.equal(item.type,'paper-conference');assert.deepEqual(item.author,[{literal:'International Science Council'}]);
});
test('lookup escapes a complex DOI path, omits credentials, and retries unreadable data',async t=>{
  const doi='10.1000/A(1)/B+C';const calls=[];t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push([url,opts]);return calls.length===1 ? new Response('unreadable response') : new Response(JSON.stringify({...fixture,DOI:doi}));
  });assert.equal((await lookupDoi(doi)).DOI,doi);assert.equal(calls.length,2);
  for(const [url,opts] of calls){assert.match(url,/B%2BC/);assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');}
});
test('impossible calendar dates cannot be copied or silently enter from CSL',()=>{
  for(const date of [[2023,2,29],[2024,4,31],[2024,13],[2024,0,1],[1900,2,29]])
    assert.throws(()=>normalise({type:'book',title:'Calendar',issued:{'date-parts':[date]}}),/invalidData/);
  const item={type:'book',title:'Calendar'};setField(item,'issued','2023-02-29');assert.equal(cite('apa',item).message,'invalidData');
  setField(item,'issued','2000-02-29');assert.deepEqual(item.issued,{'date-parts':[[2000,2,29]]});assert.ok(cite('apa',item).html);
  assert.deepEqual(fromDate('forthcoming'),{literal:'forthcoming'});
});
test('editing a seasonal date span keeps the closing date, season and circa flag',()=>{
  const item=normalise({type:'book',title:'A',issued:{'date-parts':[[2008],[2012]],season:2,circa:true}});
  setField(item,'issued',fieldValue(item,'issued').replace('2008','2007'));assert.deepEqual(item.issued,{'date-parts':[[2007],[2012]],season:2,circa:true});
  const named=normalise({type:'book',title:'B',issued:{'date-parts':[[2008]],season:'Monsoon'}});
  setField(named,'issued',fieldValue(named,'issued').replace('2008','2009'));assert.equal(named.issued.season,'Monsoon');
});
test('the same glyph can occur inside a legal identifier or between provisions',()=>{
  const item={type:'legislation',title:'United States Code',volume:'42','container-title':'U.S.C.',atlas:{jurisdiction:'us'}};
  for(const [n,expected] of [['2000e–2','§ 2000e–2'],['2000e-2–2000e-3','§§ 2000e-2–2000e-3'],['2000e-2(a)–(c)','§ 2000e-2(a)–(c)'],['2000e-2 and 2000e-3','§§ 2000e-2 and 2000e-3']]) {
    assert.equal(cite('bluebook-law-review',{...item,number:n}).html,'42 U.S.C. '+expected+'.');
  }
  assert.equal(cite('bluebook-law-review',{...item,number:'1332 and unknown'}).message,'manualLegal');
});
test('empty and multi-record structured data never becomes a copyable single source',()=>{
  for (const v of ['[]','[null,null]','[{},{}]']) assert.throws(()=>parseInput(v),/singleOnly/);
  assert.throws(()=>parseInput('{"type":"book"}'),/invalidData/);
});
test('the reviewed country and pinpoint agree with the source used by the legal formatter',()=>{
  const item={type:'legal_case',title:'Patel v Mirza',jurisdiction:'GB:England',atlas:{neutral:'[2016] UKSC 42'}};
  assert.equal(fieldValue(item,'atlas.jurisdiction'),'uk');
  assert.equal(cite('oscola',item,{locator:'120',label:'page'}).message,'manualLegal');
  assert.match(cite('oscola',item,{locator:'120',label:'paragraph'}).html,/\[120\]/u);
  setField(item,'atlas.jurisdiction','');assert.equal(fieldValue(item,'atlas.jurisdiction'),'');
  assert.equal(cite('oscola',item,{locator:'120',label:'paragraph'}).message,'manualLegal');
});
test('the latest worker job survives rapid switching and worker failure preserves the active result',async t=>{
  let worker;class TestWorker {payloads=[];constructor(){worker=this;}postMessage(job){this.payloads.push(job);} terminate(){this.closed=true;}}
  const old=Object.getOwnPropertyDescriptor(globalThis,'Worker');Object.defineProperty(globalThis,'Worker',{value:TestWorker,configurable:true});
  t.after(()=>old?Object.defineProperty(globalThis,'Worker',old):delete globalThis.Worker);
  const {formatAsync}=await import('../docs/assets/render-client.mjs?worker-trial');
  const first=input('apa',examples.article.item),last=input('modern-language-association',examples.article.item,{locator:'194'});
  const a=formatAsync(first),b=formatAsync(last),c=formatAsync(last);assert.deepEqual(await b,{cancelled:true});
  worker.onmessage({data:{result:renderCitation(first)}});assert.deepEqual(await a,renderCitation(first));assert.equal(worker.payloads.length,2);
  assert.ok(worker.payloads[0].locales);assert.ok(!worker.payloads[1].locales);
  worker.onerror(new Error('Rendering worker unavailable'));assert.deepEqual(await c,renderCitation(last));assert.ok(worker.closed);
  assert.deepEqual(await formatAsync(first),renderCitation(first));
});
