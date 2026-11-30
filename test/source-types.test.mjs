import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {styles, kinds} from '../docs/assets/catalog.mjs';
import {renderCitation} from '../docs/assets/format.mjs';

const asset=p=>readFileSync(new URL('../docs/'+p,import.meta.url),'utf8');
const locales=Object.fromEntries(['en-US','en-GB','zh-CN'].map(tag=>[tag,asset('locales/locales-'+tag+'.xml')]));
const common={title:'Reading the Field',author:[{family:'Moyo',given:'Ada'},{family:'Tan',given:'Lin'}],issued:{'date-parts':[[2020,3,1]]}};
// The bibliographic records below are synthetic. These checks exercise the supported
// paths; the separate authority fixtures check published punctuation and sample texts.
const sources={
  'article-journal':{...common,'container-title':'Field Studies',volume:'4',issue:'2',page:'80-104'},
  article:{...common,publisher:'Example Repository',URL:'https://example.org/papers/12'},
  book:{...common,publisher:'Study Press',edition:'2'},
  chapter:{...common,'container-title':'Field Methods',editor:[{family:'Chen',given:'Min'}],publisher:'Study Press',page:'80-104'},
  webpage:{...common,'container-title':'Research Library',URL:'https://example.org/field',accessed:{'date-parts':[[2024,2,29]]}},
  report:{...common,publisher:'Research Institute',number:'25',genre:'Report'},
  legal_case:{title:'Patel v Mirza',atlas:{jurisdiction:'uk',neutral:'[2016] UKSC 42',fullReport:'[2017] AC 467'}},
  legislation:{title:'Equality Act 2010',atlas:{jurisdiction:'uk'}}
};
assert.deepEqual(Object.keys(sources).sort(),Object.keys(kinds).sort());
for (const style of styles) {
  const xml=asset('styles/'+style.id+'.csl');
  for (const [type,fields] of Object.entries(sources)) {
    for (const output of ['cite','reference']) test([style.id,type,output,'default locale'].join(' / '),()=>{
      const item={...structuredClone(fields),type};
      const before=structuredClone(item);
      const legal=['legal_case','legislation'].includes(type);
      const label=type==='legislation'?'section':type==='legal_case'?'paragraph':'page';
      const result=renderCitation({style,xml,locales,item,output,label,locator:'13',paperNumber:23});
      const gated=legal && !(style.id.startsWith('oscola') && output==='cite') || style.id==='bluebook-law-review' && output==='reference';
      if (gated) {
        assert.ok(['noBib','manualLegal'].includes(result.message),JSON.stringify(result));
        assert.equal(result.html,undefined);
      } else {
        assert.ok(result.html?.trim(),JSON.stringify(result));
        assert.doesNotMatch(result.html,/undefined|NO_PRINTED_FORM|STYLE ERROR/iu);
        if (output==='reference') assert.match(result.html,/Reading the Field/i);
        if (style.mode==='numeric') assert.match(result.html,/\b23\b/);
        if (legal) assert.match(result.html,/\b13\b/);
      }
      assert.deepEqual(item,before);
    });
  }
}
