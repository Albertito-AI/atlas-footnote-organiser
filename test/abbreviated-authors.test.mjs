import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {abbreviatedJournal,parseText} from '../docs/assets/parse-text.mjs';
import {resolveJournalAuthors} from '../docs/assets/records.mjs';

const fixture=name=>JSON.parse(readFileSync(new URL('./fixtures/'+name,import.meta.url),'utf8'));
const {paste,work}=fixture('crossref-aloudat.json');
const title=abbreviatedJournal(paste).item.title;
const article=abbreviatedJournal(paste).item;
const response=items=>Response.json({message:{items}});
const signal=()=>new AbortController().signal;

for (const [format,raw] of Object.entries({
  'reported Google Scholar citation':paste,
  'quoted clipboard text':'"'+paste+'"',
  'curly publication quotes':paste.replace('"','“').replace('."','.”'),
  'copied line breaks':paste.replace('integration between','integration\nbetween'),
  'APA':'Aloudat, M. Z., et al. (2025). '+title+'. IEEE Access, 13, 58302–58350.',
  'MLA':'Aloudat, Mohammad Z., et al. "'+title+'." IEEE Access, vol. 13, 2025, pp. 58302–58350.',
  'IEEE':'M. Z. Aloudat et al., “'+title+',” IEEE Access, vol. 13, pp. 58302–58350, 2025.',
  'Vancouver':'Aloudat MZ, et al. '+title+'. IEEE Access. 2025;13:58302-58350.'
})) test('recognises the incomplete '+format+' without permitting a single-author citation',()=>{
  const {item}=abbreviatedJournal(raw);
  assert.equal(item.author[0].family,'Aloudat');assert.equal(item.title,title);
  assert.equal(item.volume,'13');assert.equal(item.issued['date-parts'][0][0],2025);
  assert.equal(item['container-title'].toLowerCase(),'ieee access');
  assert.equal(parseText(raw),null);
});

test('bare mentions, complete bylines and several works do not trigger an author search',()=>{
  for (const raw of ['Aloudat et al. (2025)',paste.replace(', et al.',''),paste+'\n'+paste,
    paste.replace(', et al.','').replace('A survey','A survey by Smith et al.'),
    'The et al. problem in academic writing.','@article{x, title={How to use et al.}}']) {
    assert.equal(abbreviatedJournal(raw),null,raw);
  }
});

test('matches one work and restores the eight deposited authors in order using only the article title',async t=>{
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const u=new URL(url);
    assert.equal(u.origin+u.pathname,'https://api.crossref.org/works');
    assert.deepEqual(Object.fromEntries(u.searchParams),{'query.bibliographic':title,rows:'5'});
    assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
    return response([{...work,title:['Metaverse and edge learning']},work]);
  });
  const item=await resolveJournalAuthors(article,signal());
  assert.deepEqual(item.author,work.author);assert.equal(item.title,title);
  assert.equal(item['container-title'],'IEEE Access');assert.equal(item.DOI,work.DOI);
  assert.equal(item.page,'58302-58350');
});

test('supplied DOI resolves directly and still checks the pasted reference',async t=>{
  const fromDoi=abbreviatedJournal(paste+' https://doi.org/'+work.DOI);
  assert.equal(fromDoi.item.DOI,work.DOI);
  const fetch=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'https://doi.org/'+work.DOI);return Response.json(work);
  });
  assert.deepEqual((await resolveJournalAuthors(fromDoi.item,signal())).author,work.author);
  await assert.rejects(resolveJournalAuthors({...fromDoi.item,volume:'12'},signal()),/authorsNoMatch/);
  assert.equal(fetch.mock.callCount(),2);
});

test('a second independently published article matches a shortened byline and a compressed page range',async t=>{
  const grady=fixture('crossref-grady.json');
  const raw='Grady JS, et al. '+grady.title+' '+grady['container-title']+'. 2019;8(3):207-17.';
  const parsed=abbreviatedJournal(raw);
  t.mock.method(globalThis,'fetch',async()=>response([work,grady]));
  const item=await resolveJournalAuthors(parsed.item,signal());
  assert.deepEqual(item.author,grady.author);assert.equal(item.DOI,grady.DOI);
});

const altered={
  'different title':{title:['Another survey']},
  'different first author':{author:[{family:'Aloudat',given:'Malik Z.'},...work.author.slice(1)]},
  'different year':{issued:{'date-parts':[[2024]]}},
  'different journal':{'container-title':['Other journal'],'short-container-title':[]},
  'different volume':{volume:'14'},
  'different closing page':{page:'58302-58348'},
  'incomplete byline':{author:work.author.slice(0,1)},
  'placeholder contributor':{author:[work.author[0],{family:'et al.'}]},
  'unnamed contributor':{author:[work.author[0],{given:'A.'}]},
  'missing DOI':{DOI:''},
  'different source type':{type:'book'}
};
for (const [why,change] of Object.entries(altered)) test('declines an unverified match with '+why,async t=>{
  t.mock.method(globalThis,'fetch',async()=>response([{...work,...change}]));
  await assert.rejects(resolveJournalAuthors(article,signal()),/authorsNoMatch/);
});

test('declines distinct matching DOIs, ignores repeated copies of one record and reports service errors',async t=>{
  const f=t.mock.method(globalThis,'fetch',async()=>response([work,{...work,DOI:'10.1234/another'}]));
  await assert.rejects(resolveJournalAuthors(article,signal()),/authorsNoMatch/);
  f.mock.mockImplementation(async()=>response([work,{...work,DOI:work.DOI.toUpperCase()}]));
  assert.deepEqual((await resolveJournalAuthors(article,signal())).author,work.author);
  f.mock.mockImplementation(async()=>new Response('',{status:503}));
  await assert.rejects(resolveJournalAuthors(article,signal()),/lookupFail/);
});

test('a briefly rate-limited lookup retries once without a second click',async t=>{
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>++calls===1
    ? new Response('',{status:429,headers:{'Retry-After':'1'}}) : response([work]));
  assert.deepEqual((await resolveJournalAuthors(article,signal())).author,work.author);
  assert.equal(calls,2);
});

test('a cancelled lookup or a long server wait issues no further request',async t=>{
  const limited=headers=>new Response('',{status:429,headers});
  const f=t.mock.method(globalThis,'fetch',async()=>limited({'Retry-After':'30'}));
  await assert.rejects(resolveJournalAuthors(article,signal()),/lookupFail/);
  const ctl=new AbortController();
  f.mock.mockImplementation(async()=>limited({}));
  const pending=resolveJournalAuthors(article,ctl.signal);
  await new Promise(resolve=>setTimeout(resolve,0));
  ctl.abort();
  await assert.rejects(pending,/lookupFail/);
  assert.equal(f.mock.callCount(),2);
});
