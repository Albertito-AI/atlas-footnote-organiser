// Run from any directory with Node.js 20 or later. All inputs are local.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {examples,styles,locales} from '../docs/assets/catalog.mjs';
import {parseInput} from '../docs/assets/records.mjs';
import {renderCitation} from '../docs/assets/format.mjs';

const read=p=>readFileSync(new URL('../docs/'+p,import.meta.url),'utf8');
const dictionaries=Object.fromEntries(Object.keys(locales).map(t=>[t,read('locales/locales-'+t+'.xml')]));
const cases=[
  ['APA · article','apa',examples.article,{},'(Baron, 2013, p. 194)'],
  ['MLA · article','modern-language-association',examples.article,{},'(Baron 194)'],
  ['Chicago author-date · article','chicago-author-date',examples.article,{},'(Baron 2013, 194)'],
  ['IEEE · number seven','ieee',examples.article,{paperNumber:7},'[7, p. 194]'],
  ['NLM · number seven','nlm-citation-sequence',examples.article,{paperNumber:7},'(7)'],
  ['GB/T · number seven','china-national-standard-gb-t-7714-2025-numeric',examples.article,{paperNumber:7},'<sup>[7]194</sup>'],
  ['OSCOLA 5 preview · UK case','oscola-5-preview',parseInput(examples.uk.raw),{},'<i>Patel v Mirza</i> [2016] UKSC 42, [2017] AC 467 [120].'],
  ['Bluebook Law Review · US case','bluebook-law-review',parseInput(examples.us.raw),{},'Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954).'],
  ['OSCOLA 4 · UK Act','oscola',parseInput('Equality Act 2010, s 13(1).'),{},'Equality Act 2010, s 13(1).'],
  ['AGLC4 · Australian case entry','australian-guide-to-legal-citation',parseInput('R v Tang (2008) 237 CLR 1, 8.'),{output:'reference'},'<i>R v Tang</i> (2008) 237 CLR 1']
];
for(const [name,id,source,options,expected] of cases){
  const style=styles.find(s=>s.id===id);
  const result=renderCitation({style,xml:read('styles/'+id+'.csl'),locales:dictionaries,item:source.item,locator:source.locator,label:source.label,...options});
  assert.equal(result.html,expected,name);
  console.log(name+' | '+expected);
}
assert.equal(parseInput('ibid.'),null);
assert.equal(parseInput('Data Protection Act 2018, s 13.'),null);
console.log(cases.length+' exact outputs and 2 unresolved-input checks passed.');
