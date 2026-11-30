import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {examples,styles,locales} from '../docs/assets/catalog.mjs';
import {renderCitation} from '../docs/assets/format.mjs';
import {explanatoryPhrase} from '../docs/assets/parentheses.mjs';
import {parenthesisText} from '../docs/assets/parenthesis-text.mjs';
import {languageNames} from '../docs/assets/i18n.mjs';
const read=p=>readFileSync(new URL('../docs/'+p,import.meta.url),'utf8');
const dict=Object.fromEntries(Object.keys(locales).map(t=>[t,read('locales/locales-'+t+'.xml')]));
function cite(id,options={}) {const style=styles.find(s=>s.id===id);return renderCitation({style,xml:read('styles/'+id+'.csl'),locales:dict,item:examples.article.item,output:'cite',locator:'194',recommendations:true,...options});}

test('APA narrative quotation separates date after the name and locator after the quotation',()=>{
  const result=cite('apa');assert.equal(result.html,'(Baron, 2013, p. 194)');assert.deepEqual(result.recommendation.parts,[{label:'yearAfter',html:'(2013)'},{label:'locatorAfter',html:'(p. 194)'}]);
  assert.deepEqual(cite('apa',{locator:''}).recommendation.parts,[{label:'yearAfter',html:'(2013)'}]);
});
for(const locale of Object.keys(locales))test('APA named guidance preserves the selected citation locale '+locale,()=>{
  const rendered=cite('apa',{locale,label:'paragraph',locator:'17'});const [year,pin]=rendered.recommendation.parts;
  assert.match(year.html,/2013/);assert.match(pin.html,/17/);assert.doesNotMatch(pin.html,/2013|Baron/);assert.match(rendered.html,/Baron/);
  if(locale==='ar')assert.match(pin.html,/[\u0600-\u06ff]/u);
});
test('MLA author in prose retains the locator without repeating the surname',()=>{
  const r=cite('modern-language-association');assert.equal(r.html,'(Baron 194)');assert.equal(r.recommendation.parts[0].html,'(194)');assert.equal(r.recommendation.advice,'multipleWorks');
});
test('MLA whole work identified in prose produces advice without empty parentheses',()=>{
  const r=cite('modern-language-association',{locator:''});assert.equal(r.recommendation.advice,'namedMlaEmpty');assert.equal(r.recommendation.parts,undefined);
});
test('Chicago narrative citation retains the year and contracted pinpoint',()=>{
  const r=cite('chicago-author-date',{locator:'177–178'});assert.equal(r.recommendation.parts[0].html,'(2013, 177–78)');
});
test('Leeds narrative citation follows its own Roman numeral rule',()=>{
  assert.equal(cite('harvard-university-of-leeds',{locator:'iv'}).recommendation.parts[0].html,'(2013, iv)');
});
test('a title-only work can receive standard citation guidance without a named-author form',()=>{
  const item={...examples.article.item};delete item.author;assert.deepEqual(cite('apa',{item}).recommendation,{mode:'standard'});
});
test('numbered sources distinguish parentheses from square-bracket and superscript styles',()=>{
  assert.equal(cite('nlm-citation-sequence',{paperNumber:8}).html,'(8)');assert.deepEqual(cite('nlm-citation-sequence').recommendation,{mode:'numeric'});
  for(const style of ['ieee','china-national-standard-gb-t-7714-2025-numeric','oscola','oscola-5-preview','chicago-notes-bibliography','australian-guide-to-legal-citation'])assert.equal(cite(style).recommendation,undefined);
});
test('reference entries have no sentence-level recommendation or legal annotation',()=>{
  for(const id of ['apa','modern-language-association','nlm-citation-sequence','bluebook-law-review'])assert.equal(cite(id,{output:'reference'}).recommendation,undefined);
});
test('Bluebook full case note appends only the student-supplied explanation after the year',()=>{
  const item=examples.us.item,raw=structuredClone(item);const before=cite('bluebook-law-review',{item,locator:'495'});
  assert.deepEqual(before.recommendation,{mode:'legal'});assert.equal(before.html,'Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954).');
  const after=cite('bluebook-law-review',{item,locator:'495',explanation:'(discussing access & equality)'});
  assert.equal(after.html,'Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954) (discussing access &amp; equality).');assert.deepEqual(item,raw);
  assert.equal(cite('oscola',{item:examples.uk.item,locator:'120',label:'paragraph',explanation:'discussing access'}).html,'<i>Patel v Mirza</i> [2016] UKSC 42, [2017] AC 467 [120].');
});
test('malformed and overlong explanatory phrases require correction without silently changing the proposition',()=>{
  for(const phrase of ['(only a beginning','unbalanced)','()','a'.repeat(501),'a full sentence.'])assert.equal(cite('bluebook-law-review',{item:examples.us.item,explanation:phrase}).message,'invalidPhrase');
  assert.equal(explanatoryPhrase('considering a (then current) rule'),'considering a (then current) rule');assert.equal(explanatoryPhrase(''),'');
});
test('all nine interfaces have the same guidance controls and error messages',()=>{
  assert.deepEqual(new Set(Object.keys(parenthesisText)),new Set(Object.keys(languageNames)));
  for(const locale of Object.keys(languageNames)){assert.deepEqual(Object.keys(parenthesisText[locale]).sort(),Object.keys(parenthesisText.en).sort());for(const s of Object.values(parenthesisText[locale]))assert.ok(s.trim());}
});
