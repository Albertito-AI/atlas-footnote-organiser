import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = pathToFileURL(resolve(process.env.ATLAS_PROJECT ||
  (existsSync('docs/assets/catalog.mjs') ? '.' : 'atlas-footnote-organiser')) + '/');
const moduleFor = name => import(new URL('docs/assets/' + name + '.mjs', root));
const { normalise, parseInput, readNames, setField, fieldValue, fromDate } = await moduleFor('records');
const { styles, locales } = await moduleFor('catalog');
const { renderCitation } = await moduleFor('format');
const { messages, languageNames } = await moduleFor('i18n');
const { helpText } = await moduleFor('help-text');
const read = path => readFileSync(new URL('docs/' + path, root), 'utf8');
const dictionaries = Object.fromEntries(Object.keys(locales).map(tag =>
  [tag, read('locales/locales-' + tag + '.xml')]));
const base = {type: 'book', title: 'Crossing Borders', publisher: 'Example Press', issued: {'date-parts': [[2024]]}};
const edition = [2024, 2, 29];
const ris = rows => ['TY  - JOUR', 'TI  - 書名', 'JF  - 学術誌', ...rows, 'ER  - '].join('\n');
const risPeople = rows => parseInput(ris(rows)).item.author;
const names = people => people.map(p => p.literal || (p.given ? p.family + ', ' + p.given : p.family));
function render(item, id = 'chicago-notes-bibliography', output = 'cite', locale = '', locator = '') {
  const style = styles.find(s => s.id === id);
  return renderCitation({style, xml: read('styles/' + id + '.csl'), locales: dictionaries, item, output, locale, locator}).html;
}

test('manual names retain mixed scripts, marks, indivisible names and comma-containing group', () => {
  const v = readNames('{Réseau, Études}\n王, 小明\n{Sukarno}\n{نوال السعداوي}\n{กรมควบคุมมลพิษ}\nGarcía Márquez, Gabriel');
  assert.deepEqual(v, [{literal:'Réseau, Études'}, {family:'王',given:'小明'}, {literal:'Sukarno'}, {literal:'نوال السعداوي'}, {literal:'กรมควบคุมมลพิษ'}, {family:'García Márquez',given:'Gabriel'}]);
});
test('BibTeX preserves name order, particles, suffix, initials, protected group and published pages', () => {
  const {item} = parseInput('@article{a,title={測試},journal={Revista},author={van Beethoven, Jr., Ludwig and 王, 小明 and {Sukarno} and {Arts and Letters}},year={2024},month=feb,pages={10--28},doi={10.1000/trial}}');
  assert.equal(item.author.length, 4);
  assert.equal(item.author[0]['non-dropping-particle'], 'van');
  assert.equal(item.author[0].suffix, 'Jr.');
  assert.deepEqual(item.author[1], {family:'王',given:'小明'});
  assert.deepEqual(names(item.author).slice(2), ['Sukarno','Arts and Letters']);
  assert.deepEqual(item.issued['date-parts'], [[2024,2]]);
  assert.match(item.page, /^10[-–]28$/); assert.equal(item.DOI,'10.1000/trial');
});
test('editing another BibTeX author leaves a comma-containing group author unabridged in APA', () => {
  const {item} = parseInput('@book{a,title={Crossing Borders},publisher={Example Press},author={{United Nations, Department of Education} and Jones, Anne},year=2024}');
  const expected = 'United Nations, Department of Education';
  assert.ok(render(item, 'apa', 'reference').includes(expected));
  setField(item, 'author', fieldValue(item,'author').replace('Anne','Anna'));
  const output = render(item, 'apa', 'reference');
  assert.ok(output.includes(expected), output);
});
test('changing the final author preserves structured particles on each untouched author', () => {
  const author = [
    {family:'Waals',given:'Johannes','non-dropping-particle':'van der'},
    {family:'Beethoven',given:'Ludwig','dropping-particle':'van'},
    {family:'Rossi',given:'Anna'},
  ];
  const item = normalise({...base, author});
  setField(item, 'author', fieldValue(item, 'author').replace('Rossi, Anna','Rossi, Ana'));
  assert.deepEqual(item.author.slice(0,2), author.slice(0,2));
});
test('CSL JSON static-ordering retains an explicitly family-first romanised name', () => {
  const raw = {...base,author:[{family:'Kim',given:'Jin','static-ordering':true}]};
  const expected = render(raw);
  assert.match(expected, /^Kim Jin,/);
  assert.equal(render(parseInput(JSON.stringify(raw)).item), expected);
});
test('CSL JSON comma-suffix retains the explicit punctuation in a full note', () => {
  const raw = {...base,author:[{family:'King',given:'Martin Luther',suffix:'Jr.','comma-suffix':true}]};
  const expected = render(raw);
  assert.match(expected,/Martin Luther King, Jr\./);
  assert.equal(render(parseInput(JSON.stringify(raw)).item), expected);
});
test('CSL JSON parse-names directive survives import for a literal spelling of the family part', () => {
  const raw = {...base,author:[{family:'de la Cruz',given:'Ana','parse-names':false}]};
  assert.equal(parseInput(JSON.stringify(raw)).item.author[0]['parse-names'],false);
});
test('BibTeX trailing and others never becomes a credited contributor named others', () => {
  const text='@book{t,title={Book},publisher={Press},author={Wang, Li and others},year={2024}}';
  let r;
  try {r = parseInput(text);} catch(e) {
    assert.match(e.message,/author|incomplete|manual|invalidData/i);
    return;
  }
  if (!r?.item) return; // Explicit manual review is a valid response to an incomplete authorship list.
  assert.ok(!r.item.author?.some(a => (a.family || a.literal || '').toLowerCase() === 'others'));
  assert.doesNotMatch(render(r.item,'apa','reference'), /(?:&#38;|&amp;|and) others\b/);
});
test('RIS repeated authors, title, page range, DOI and leap day retain their source data', () => {
  const {item} = parseInput(ris(['AU  - García Márquez, Gabriel','AU  - 王, 小明','AU  - สุภา','AU  - بن علي, آمنة','PY  - 2024/02/29/','SP  - 10','EP  - 28','DO  - 10.1000/trial','LA  - id']));
  assert.deepEqual(names(item.author),['García Márquez, Gabriel','王, 小明','สุภา','بن علي, آمنة']);
  assert.deepEqual(item.issued['date-parts'], [edition]);
  assert.match(item.page,/^10[-–]28$/); assert.equal(item.DOI,'10.1000/trial'); assert.equal(item.language,'id');
});
test('RIS chapter preserves primary and secondary contributor roles with non-Latin names', () => {
  const raw=['TY  - CHAP','T1  - 章','T2  - 合集','A1  - 王, 小明','A2  - Dương, Thu Hương','A2  - ซื่อตรง, วิไล','Y1  - 2024/02/29/','PB  - สำนักพิมพ์','ER  - '].join('\r\n');
  const {item}=parseInput(raw);
  assert.equal(item.type,'chapter'); assert.deepEqual(names(item.author),['王, 小明']);
  assert.deepEqual(names(item.editor),['Dương, Thu Hương','ซื่อตรง, วิไล']); assert.equal(item['container-title'],'合集');
});
test('RIS interleaved A1 and AU preserve distinct contributors in original order', () => {
  const people=risPeople(['AU  - Fong, Fang','A1  - Chávez, María','AU  - 王, 小明']);
  assert.deepEqual(names(people), ['Fong, Fang','Chávez, María','王, 小明']);
});
test('RIS mirrored A1 and AU do not duplicate the same list', () => {
  const people=risPeople(['AU  - Smith, Anne','AU  - Ali, Sue','A1  - Smith, Anne','A1  - Ali, Sue']);
  assert.deepEqual(names(people), ['Smith, Anne','Ali, Sue']);
});
test('RIS repeated identical-looking personal names within one author tag retain both credits', () => {
  const people=risPeople(['AU  - Lee, J','AU  - Lee, J']);
  assert.deepEqual(names(people), ['Lee, J','Lee, J']);
});
test('literal alternate-calendar date survives display and rendering without conversion', () => {
  const date='平成31年4月3日';
  const item=normalise({...base,issued:fromDate(date)});
  assert.equal(fieldValue(item,'issued'),date); assert.ok(render(item,'apa','reference').includes(date));
});
test('an unedited CSL date span preserves both endpoints and its qualifiers', () => {
  const data={'date-parts':[[2024,2,29],[2025,9,17]],circa:true,season:3};
  const item=normalise({...base,issued:data});
  setField(item,'issued',fieldValue(item,'issued'));
  assert.deepEqual(item.issued,data);
});
test('date editor exposes an imported end date and keeps it when correcting only the start', () => {
  const item=normalise({...base,issued:{'date-parts':[[2024,2,29],[2025,9,17]],circa:true}});
  const shown = fieldValue(item,'issued'); assert.ok(shown.includes('2025-09-17'),shown);
  setField(item,'issued',shown.replace('2024-02-29','2024-02-28'));
  assert.deepEqual(item.issued['date-parts'], [[2024,2,28],[2025,9,17]]);
  assert.ok(item.issued.circa);
});
test('interface/help independently covers all nine locales with four instructional steps each', () => {
  assert.equal(Object.keys(languageNames).length, 9);
  for (const key of Object.keys(languageNames)) {
    assert.deepEqual(Object.keys(messages[key]).sort(),Object.keys(messages.en).sort());
    assert.deepEqual(Object.keys(helpText[key]).sort(),Object.keys(helpText.en).sort());
    assert.equal(helpText[key].steps.length,4);
  }
});
test('APA locator vocabulary tracks its bundled German, Indonesian, Thai and Chinese dictionaries', () => {
  const item={...base,author:[{literal:'UNESCO'}]};
  const terms={'de-DE':'S.','id-ID':'hlm.','th-TH':'น.','zh-CN':'页','zh-TW':'頁'};
  for (const [tag,term] of Object.entries(terms)) assert.ok(render(item,'apa','cite',tag,'63').includes(term+' 63'),tag);
});
