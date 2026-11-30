import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {styles,locales,examples} from '../docs/assets/catalog.mjs';
import {renderCitation} from '../docs/assets/format.mjs';
import {parseInput, normalise, cleanDoi, lookupDoi, readNames, nameLines, setField, fromDate} from '../docs/assets/records.mjs';
import {messages,languageNames} from '../docs/assets/i18n.mjs';
const read = path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
const pasted = JSON.parse(readFileSync(new URL('./fixtures/pasted-references.json',import.meta.url),'utf8'));
const files=Object.fromEntries(Object.keys(locales).map(tag=>[tag,read('locales/locales-'+tag+'.xml')]));
function render(id,ex=examples.article, options={}) {
  const style=styles.find(s=>s.id===id);
  return renderCitation({style,xml:read('styles/'+id+'.csl'),locales:files,item:ex.item,locator:ex.locator,label:ex.label,...options});
}
for (const [style,key,pattern] of [
  ['apa','number',/Article e0193972/],['ieee','number',/Art\. no\. e0193972/],
  ['harvard-university-of-leeds','leeds',/article no: 25809 \[no pagination\]/],
  ['apa','undated',/U\.S\. Census Bureau\. \(n\.d\.\).*Retrieved January 9, 2020/s],
  ['apa','chapter',/J\. Bryant \(Eds\.\).*4th ed\., pp\. 115–129/s]
]) {
  test(style+' renders published paste '+key+' with the expected identifying details',()=>{
    const result=render(style,parseInput(pasted[key]),{output:'reference'});
    assert.match(result.html.replace(/<[^>]+>/gu,''),pattern);
  });
}
for (const style of ['oscola','oscola-5-preview']) {
  test(style+' gives the supplied Singapore Law Reports citation and the cited paragraph',()=>{
    const ex=parseInput(pasted.court);
    assert.equal(render(style,ex).html,'<i>Public Prosecutor v GCK and another matter</i> [2020] 1 SLR 486, at [126].');
    assert.equal(render(style,ex,{label:'page'}).message,'manualLegal');
    const neutral=parseInput(pasted.court.replace(', [2020] 1 SLR 486',''));
    assert.equal(render(style,neutral).html,'<i>Public Prosecutor v GCK and another matter</i> [2020] SGCA 2, at [126].');
    assert.equal(render(style,neutral,{output:'reference'}).message,'manualLegal');
    ex.item.atlas.fullReport='[2020] 1 AC 486';
    assert.equal(render(style,ex).message,'manualLegal');
  });
}
for (const style of styles) test(style.name+' produces the expected citation and reference type',()=>{
  const got=render(style.id);
  assert.ok(got.html,JSON.stringify(got)); assert.doesNotMatch(got.html,/undefined|STYLE ERROR|NO_PRINTED_FORM/);
  if(style.mode==='note') assert.match(got.html,/\.$/);
  const bib=render(style.id,examples.article,{output:'reference'});
  if (style.id==='bluebook-law-review') assert.equal(bib.message,'noBib');
  else {assert.match(bib.html,/Baron/);assert.doesNotMatch(bib.html,/\b194\b/);}
});
test('three publication guides distinguish page 194 of the same article',()=>{
  assert.equal(render('apa').html,'(Baron, 2013, p. 194)');
  assert.equal(render('modern-language-association').html,'(Baron 194)');
  assert.equal(render('chicago-author-date').html,'(Baron 2013, 194)');
  assert.match(render('apa',examples.article,{output:'reference'}).html,/Redefining reading: The impact/);
});
test('note entry does not contain its own note number and preserves italics',()=>{
  const output=render('chicago-notes-bibliography').html;
  assert.match(output,/^Naomi S\. Baron/); assert.match(output,/<i>PMLA<\/i>/);
  assert.match(output,/\b194,/); assert.doesNotMatch(output,/193–200/);
});
test('numeric marker and reference agree on the paper number and keep the locator separate',()=>{
  for (const [id,expected] of [['ieee','[17, p. 194]'],['nlm-citation-sequence','(17)'],['china-national-standard-gb-t-7714-2025-numeric','<sup>[17]194</sup>']]) {
    assert.equal(render(id,examples.article,{paperNumber:17}).html,expected);
    assert.match(render(id,examples.article,{paperNumber:17,output:'reference'}).html,/csl-left-margin">\[?17[.\]]/u);
  }
  assert.equal(render('ieee',examples.article,{paperNumber:''}).message,'invalidData');
  assert.ok(render('apa',examples.article,{paperNumber:''}).html);
});
test('legal references preserve neutral, report and pinpoint for typed and pasted inputs',()=>{
  const expected='<i>Patel v Mirza</i> [2016] UKSC 42, [2017] AC 467 [120].';
  assert.equal(render('oscola-5-preview',examples.uk).html,expected);
  assert.equal(render('oscola',parseInput(examples.uk.raw)).html,expected);
  assert.equal(render('bluebook-law-review',parseInput(examples.us.raw)).html,examples.us.raw);
  assert.equal(render('oscola-5-preview',parseInput('Equality Act 2010, s 13(1).')).html,'Equality Act 2010, s 13(1).');
  const changed=structuredClone(examples.uk);setField(changed.item,'atlas.fullReport','');
  assert.equal(render('oscola-5-preview',changed).html,'<i>Patel v Mirza</i> [2016] UKSC 42 [120].');
  assert.equal(render('oscola-5-preview',examples.uk,{locator:'120-122'}).html,expected.replace('[120].','[120]–[122].'));
  assert.equal(render('australian-guide-to-legal-citation',{item:{type:'legal_case',title:'R v Tang',atlas:{jurisdiction:'au',neutral:'[2008] HCA 39',fullReport:'(2008) 237 CLR 1'}},locator:'',label:'page'}).html,'<i>R v Tang</i> (2008) 237 CLR 1.');
  assert.equal(render('bluebook-law-review',examples.uk).message,'manualLegal');
});
test('non-Latin author names, corporate authors, suffixes and original dates survive edits',()=>{
  assert.deepEqual(readNames('{กรมควบคุมมลพิษ}\n王, 小明\n{نوال السعداوي}\n{Sukarno}'),[{literal:'กรมควบคุมมลพิษ'},{family:'王',given:'小明'},{literal:'نوال السعداوي'},{literal:'Sukarno'}]);
  const it=normalise({type:'book',title:'書名',author:[{family:'Waals',given:'J.', 'non-dropping-particle':'van der'}],issued:{'date-parts':[[1990,2,2]]}});
  const names=nameLines(it.author);setField(it,'author',names);assert.equal(it.author[0]['non-dropping-particle'],'van der');
  setField(it,'title','另一書名');assert.deepEqual(it.issued['date-parts'][0],[1990,2,2]);
  assert.deepEqual(fromDate('2024-02-29'),{'date-parts':[[2024,2,29]]});
  assert.equal(fromDate('2023-02-29').literal,'2023-02-29');
  assert.throws(()=>normalise({type:'constructor',title:'bad'}));
});
test('all localised UI and CSL dictionaries load; changing locale preserves authors and titles',()=>{
  const keys=Object.keys(messages.en).sort();assert.equal(Object.keys(languageNames).length,9);
  const example={item:{type:'book',title:'文化與法律',author:[{literal:'香港大學'}],publisher:'學術出版社',issued:{'date-parts':[[2020]]}},label:'page',locator:'11'};
  for (const lang of Object.keys(messages)) assert.deepEqual(Object.keys(messages[lang]).sort(),keys);
  for (const loc of Object.keys(locales)) {
    const x=render('apa',example,{locale:loc,output:'reference'});
    assert.match(x.html,/香港大學/);assert.match(x.html,/文化與法律/);
  }
  assert.notEqual(render('apa',examples.article,{locale:'de-DE'}).html,render('apa').html);
});
test('BibTeX, RIS and CSL-JSON converge on editable records without fetching',()=>{
  const bib='@book{ostrom,author={Ostrom, Elinor},title={Governing the Commons},year={1990},publisher={Cambridge University Press}}';
  const ris='TY  - BOOK\nAU  - Ostrom, Elinor\nTI  - Governing the Commons\nPY  - 1990\nPB  - Cambridge University Press\nER  - ';
  for (const input of [bib,ris,JSON.stringify({type:'book',author:[{family:'Ostrom',given:'Elinor'}],title:'Governing the Commons',issued:{'date-parts':[[1990]]}})]) {
    const {item}=parseInput(input);
    assert.equal(item.type,'book');assert.equal(item.author[0].family,'Ostrom');assert.equal(item.issued['date-parts'][0][0],1990);assert.match(item.title,/Governing/);
  }
  assert.throws(()=>parseInput('[{"type":"book","title":"A"},{"type":"book","title":"B"}]'),/singleOnly/);
  assert.equal(parseInput('ibid 9'),null);
});
test('DOI resolver falls back to Crossref and rejects mismatches, empty results and cancellation',async t=>{
  assert.equal(cleanDoi('https://doi.org/10.1000/a(b).c'),'10.1000/a(b).c');
  assert.equal(cleanDoi('https://example.org/10.1000/a'),'');
  const doi='10.1000/fixture';
  const source={type:'book',title:'Metadata response',DOI:doi};
  const calls=[];
  const mocked=t.mock.method(globalThis,'fetch',async(url)=>{
    calls.push(url);return new Response(calls.length===1 ? 'unavailable' : JSON.stringify(source),{status:calls.length===1?404:200});
  });
  assert.equal((await lookupDoi(doi)).DOI,doi);
  assert.equal(calls.length,2);assert.match(calls[1],/^https:\/\/api\.crossref\.org\//);
  mocked.mock.mockImplementation(async()=>new Response(JSON.stringify({...source,DOI:'10.1000/different'})));
  await assert.rejects(lookupDoi(doi),/lookupFail/); await assert.rejects(lookupDoi('wrong'),/noDoi/);
  await assert.rejects(lookupDoi(doi,AbortSignal.abort()),/lookupFail/);
});
test('an editorial APA title preserves the source title when switching styles',()=>{
  const source=structuredClone(examples.article);
  source.item.title='Revisiting the Paris Agreement';
  setField(source.item,'atlas.sentenceTitle','Revisiting the Paris Agreement');
  const reference=render('apa',source,{output:'reference'}).html;
  assert.match(reference,/Revisiting the Paris Agreement/);
  assert.equal(source.item.title,'Revisiting the Paris Agreement');
  source.item.title='A Distinct Original Title';
  assert.match(render('chicago-notes-bibliography',source).html,/A Distinct Original Title/);
  assert.match(render('apa',source,{output:'reference'}).html,/Paris Agreement/);
});
test('AGLC4 distinguishes a medium neutral paragraph from a reported pinpoint page',()=>{
  const parsed=parseInput('Re Culleton [No 2] [2017] HCA 4, [57].');
  assert.equal(render('australian-guide-to-legal-citation',parsed).html,'<i>Re Culleton [No 2]</i> [2017] HCA 4, [57].');
  assert.equal(render('australian-guide-to-legal-citation',parsed,{locator:'57',label:'page'}).message,'manualLegal');
});
test('a general docket identifier cannot supply a neutral citation',()=>{
  const item=normalise({type:'legal_case',title:'Patel v Mirza',issued:{'date-parts':[[2016]]},number:'UKSC/2014/0218',authority:'UKSC',jurisdiction:'gb'});
  const r=render('oscola-5-preview',{item,label:'paragraph',locator:'120'});assert.equal(r.message,'manualLegal');
  setField(item,'atlas.neutral','[2016] UKSC 42');
  assert.equal(render('oscola-5-preview',{item,label:'paragraph',locator:'120'}).html,'<i>Patel v Mirza</i> [2016] UKSC 42 [120].');
});
test('editing or clearing the court updates a parsed legal record',()=>{
  const rec=parseInput('Donoghue v Stevenson [1932] AC 562 (CA) 580.');
  setField(rec.item,'authority','HL');
  assert.equal(render('oscola',rec).html,'<i>Donoghue v Stevenson</i> [1932] AC 562 (HL) 580.');
  setField(rec.item,'authority','');
  assert.equal(render('oscola',rec).message,'manualLegal');
});
test('Australian primary material has an AGLC bibliography entry without a pinpoint or terminal stop',()=>{
  const rec=parseInput('R v Tang (2008) 237 CLR 1, 8.');
  assert.equal(render('australian-guide-to-legal-citation',rec,{output:'reference'}).html,'<i>R v Tang</i> (2008) 237 CLR 1');
});
