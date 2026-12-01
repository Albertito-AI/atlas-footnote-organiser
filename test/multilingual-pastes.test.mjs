import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {locales, styles} from '../docs/assets/catalog.mjs';
import {renderCitation} from '../docs/assets/format.mjs';
import {parseText} from '../docs/assets/parse-text.mjs';
import {parseInput, pendingJournalNumbers} from '../docs/assets/records.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const {thai, ukrainian} = JSON.parse(read('./fixtures/multilingual-pastes.json'));
const dictionaries = Object.fromEntries(Object.keys(locales).map(tag =>
  [tag, read('../docs/locales/locales-' + tag + '.xml')]));

const thaiTitle = 'การถือครองและการใช้ทรัพยากรที่ดินอย่างมีส่วนร่วมเพื่อการพัฒนาอำเภอเบตง จังหวัดยะลา';
const thaiJournal = 'Journal of Social Sciences and Humanities Research in Asia';
const thaiSource = 'https://so05.tci-thaijo.org/index.php/psujssh/article/view/264283';
const ukrainianTitle = 'Цифрова юрисдикція: модель';
const ukrainianJournal = 'Інформація і право';
const ukrainianDoi = '10.37750/2616-6798.2025.4(55).346297';
const ukrainianSource = 'https://il.ippi.org.ua/article/view/346297';

function convert(item, id, output) {
  return renderCitation({
    style: styles.find(style => style.id === id),
    xml: read('../docs/styles/' + id + '.csl'),
    locales: dictionaries,
    item,
    output,
  });
}

function displayed(item, id, output) {
  const result = convert(item, id, output);
  assert.ok(result.html, result.message);
  return JSDOM.fragment(result.html).textContent;
}

test('the exact Thai paste recovers the publisher’s ordered byline, native title and issue', () => {
  const {item, message, publisherUrl} = parseInput(thai);
  assert.equal(message, 'publisherAuthors');
  assert.equal(publisherUrl, thaiSource);
  assert.deepEqual(item.author.map(({given, family}) => [given, family]), [
    ['Pornpon', 'Thedthong'],
    ['Arachamon', 'Pichetworakoon'],
    ['Wasin', 'Suwannarat'],
    ['Pajon', 'Kongmuang'],
    ['Sinad', 'Treewanchai'],
    ['Panupong', 'Chalermsin'],
  ]);
  assert.equal(item.title, thaiTitle);
  assert.equal(item['container-title'], thaiJournal);
  assert.equal(item.issued['date-parts'][0][0], 2023);
  assert.equal(item.volume, '29');
  assert.equal(item.issue, '2');
  assert.equal(item.page, '69-82');
  assert.equal(item.URL, thaiSource);
  assert.equal(item.DOI, undefined);

  const reference = displayed(item, 'apa', 'reference');
  assert.ok(reference.startsWith('Thedthong, P., Pichetworakoon, A., Suwannarat, W., Kongmuang, P., Treewanchai, S., & Chalermsin, P.'));
  assert.ok(reference.includes(thaiTitle));
  assert.ok(reference.includes('29(2), 69–82'));
  assert.equal(displayed(item, 'apa', 'cite'), '(Thedthong et al., 2023)');
});

test('the exact Ukrainian paste retains the printed issue, title case and DOI in formatted output', () => {
  const {item, message, publisherUrl} = parseInput(ukrainian);
  assert.equal(message, 'publisherMatched');
  assert.equal(publisherUrl, ukrainianSource);
  assert.deepEqual(item.author, [{family: 'Костенко', given: 'О.'}]);
  assert.equal(item.title, ukrainianTitle);
  assert.equal(item['container-title'], ukrainianJournal);
  assert.equal(item.issued['date-parts'][0][0], 2025);
  assert.equal(item.issue, '4(55)');
  assert.equal(item.volume, undefined);
  assert.equal(pendingJournalNumbers(item), null);
  assert.equal(item.page, '24-45');
  assert.equal(item.DOI, ukrainianDoi);

  const note = displayed(item, 'chicago-notes-bibliography', 'cite');
  assert.ok(note.includes(ukrainianTitle));
  assert.ok(note.includes(ukrainianJournal));
  assert.match(note, /no\. 4\(55\) \(2025\): 24–45/u);
  assert.ok(note.includes('https://doi.org/' + ukrainianDoi));
  assert.equal(displayed(item, 'apa', 'cite'), '(Костенко, 2025)');
  assert.ok(displayed(item, 'apa', 'reference').includes('Інформація і право, (4(55)), 24–45.'));
});

test('title quotation marks, outer quotation marks and explicit issue markers survive a paste', () => {
  const titleWithQuotes = '"' + ukrainianTitle + '."';
  const variants = [
    ukrainian.replace(titleWithQuotes, '«' + ukrainianTitle + '.»'),
    ukrainian.replace(titleWithQuotes, '„' + ukrainianTitle + '.“'),
    ukrainian.replace('4 (55)', '№ 4(55)'),
    ukrainian.replace('4 (55) (2025):', '№ 4(55)/2025, с.'),
    '"' + ukrainian + '".',
    '“' + ukrainian + '”',
    '«' + ukrainian + '»',
  ];
  for (const input of variants) {
    const result = parseInput(input);
    assert.equal(result?.message, 'publisherMatched', input);
    assert.equal(result.item.title, ukrainianTitle, input);
    assert.equal(result.item.issue, '4(55)', input);
    assert.equal(result.item.volume, undefined, input);
    assert.equal(result.item.DOI, ukrainianDoi, input);
  }
  assert.deepEqual(parseInput('“' + thai + '”').item, parseInput(thai).item);
});

test('an unrelated pages-only citation keeps only the contributors and metadata supplied', () => {
  const journal = 'Journal of Independent Studies';
  const input = thai.replace(thaiJournal, journal);
  const raw = parseText(input).item;
  const {item, publisherUrl} = parseInput(input);
  assert.equal(publisherUrl, undefined);
  assert.equal(item.title, raw.title);
  assert.match(item.title, /^การ ถือ ครอง /u);
  assert.equal(item['container-title'], journal);
  assert.deepEqual(item.author.map(person => person.family), [
    'Thedthong', 'Suwannarat', 'Kongmuang', 'Treewanchai', 'Chalermsin',
  ]);
  assert.equal(item.page, '69-82');
  for (const field of ['issue', 'volume', 'DOI', 'URL']) assert.equal(item[field], undefined, field);
  assert.match(displayed(item, 'apa', 'reference'), /Journal of Independent Studies, 69–82/u);
});

test('unmarked unfamiliar journal numbering needs a decision only for outputs which print it', () => {
  const input = ukrainian.replace(ukrainianJournal, 'Східний часопис');
  const {item} = parseInput(input);
  assert.deepEqual(pendingJournalNumbers(item), {volume: '4', issue: '55', printed: '4(55)'});
  assert.equal(item.volume, undefined);
  assert.equal(item.issue, undefined);
  assert.equal(convert(item, 'apa', 'reference').message, 'chooseNumbering');
  assert.equal(convert(item, 'chicago-notes-bibliography', 'cite').message, 'chooseNumbering');
  assert.equal(displayed(item, 'apa', 'cite'), '(Костенко, 2025)');

  const explicitVolume = parseInput(input.replace('4 (55)', 'vol. 4(55)')).item;
  assert.equal(pendingJournalNumbers(explicitVolume), null);
  assert.equal(explicitVolume.volume, '4');
  assert.equal(explicitVolume.issue, '55');
  assert.ok(displayed(explicitVolume, 'apa', 'reference').includes('Східний часопис, 4(55), 24–45.'));

  const explicitIssue = parseInput(input.replace('4 (55)', '№ 4(55)')).item;
  assert.equal(pendingJournalNumbers(explicitIssue), null);
  assert.equal(explicitIssue.volume, undefined);
  assert.equal(explicitIssue.issue, '4(55)');
});

test('conflicts retain the supplied details and identify the primary source to check', () => {
  const pages = parseInput(thai.replace('69-82', '70-91'));
  assert.equal(pages.message, 'publisherConflict');
  assert.equal(pages.publisherUrl, thaiSource);
  assert.equal(pages.item.page, '70-91');
  assert.equal(pages.item.volume, undefined);
  assert.equal(pages.item.author.length, 5);

  const misattributed = parseInput(thai.replace('Kongmuang, P.', 'Unknown, P.'));
  assert.equal(misattributed.message, 'publisherConflict');
  assert.equal(misattributed.item.author[2].family, 'Unknown');

  const volume = parseInput(ukrainian.replace('4 (55)', 'vol. 4(55)'));
  assert.equal(volume.message, 'publisherConflict');
  assert.equal(volume.publisherUrl, ukrainianSource);
  assert.equal(volume.item.volume, '4');
  assert.equal(volume.item.issue, '55');

  const doi = parseInput(ukrainian + ' https://doi.org/10.9999/alternate');
  assert.equal(doi.message, 'publisherConflict');
  assert.equal(doi.item.DOI, '10.9999/alternate');
});

test('a double paste reports the single-reference limit in either order or script', () => {
  for (const first of [thai, ukrainian]) {
    for (const second of [thai, ukrainian]) {
      for (const separator of [' ', '\n']) {
        assert.throws(() => parseInput(first + separator + second), {message: 'singleOnly'});
      }
    }
  }
});
