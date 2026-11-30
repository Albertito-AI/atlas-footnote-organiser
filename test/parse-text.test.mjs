import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseText } from '../docs/assets/parse-text.mjs';
import { parseInput, cleanDoi } from '../docs/assets/records.mjs';

const ssrnPaste = readFileSync(new URL('./fixtures/ssrn-cheng-owen.txt', import.meta.url), 'utf8').trim();
test('SSRN suggested citations preserve both authors, the stated date, withdrawal prefix and both identifiers', () => {
  const plain = ssrnPaste.replace(/\[([^\]]+)\]\([^)]+\)/gu, '$1');
  for (const citation of [ssrnPaste, plain, '"' + ssrnPaste + '".', '“' + plain + '”', 'Suggested Citation:\n' + plain.replace(' or ', '\nor\n')]) {
    const { item } = parseInput(citation);
    assert.equal(item.type, 'article');
    assert.deepEqual(item.author, [{family:'Cheng',given:'Lee'}, {family:'Owen',given:'Oliver'}]);
    assert.equal(item.title, 'WITHDRAWN: Adoption Intentions for Agri-Food E-Commerce Platforms in Developing Economies: A Hybrid Model Integrating UTAUT2 and Perceived Value Theory');
    assert.deepEqual(item.issued['date-parts'], [[2024, 5, 15]]);
    assert.equal(item.publisher, 'SSRN');
    assert.equal(item.URL, 'https://ssrn.com/abstract=5241306');
    assert.equal(item.DOI, '10.2139/ssrn.5241306');
  }
});
test('other SSRN bylines, title punctuation, date precision and a single supplied link are retained', () => {
  const head = 'de la Cruz, Ana María and Tan, Mei and O’Neil, Jo, Rules, reasons and results (part II)';
  const { item } = parseInput(head + ' (29 February 2024). Available at SSRN: [SSRN](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=12345)');
  assert.deepEqual(item.author.map(n=>n.family), ['de la Cruz', 'Tan', 'O’Neil']);
  assert.equal(item.title, 'Rules, reasons and results (part II)');
  assert.deepEqual(item.issued['date-parts'], [[2024, 2, 29]]);
  assert.equal(item.URL, 'https://ssrn.com/abstract=12345');
  assert.equal(item.DOI, undefined);
  const single = parseInput('Tan, Mei, A title, with commas (2020). Available at SSRN: https://doi.org/10.2139/SSRN.12345.').item;
  assert.deepEqual(single.author, [{family:'Tan',given:'Mei'}]);
  assert.equal(single.title, 'A title, with commas');
  assert.deepEqual(single.issued['date-parts'], [[2020]]);
  assert.equal(single.DOI, '10.2139/ssrn.12345');assert.equal(single.URL, undefined);
});
test('a journal reference with an SSRN access link retains its publication details', () => {
  const { item } = parseInput('Tan, M. (2021). Evidence and attribution. Example Review, 12(1), 44–60. Available at SSRN: https://ssrn.com/abstract=12345');
  assert.equal(item.type,'article-journal');assert.equal(item['container-title'],'Example Review');
  assert.equal(item.page,'44–60');assert.equal(item.URL,'https://ssrn.com/abstract=12345');
  assert.equal(item.publisher,undefined);
});
test('SSRN rejects mismatched identifiers, multi-record pastes and impossible dates', () => {
  const head = 'Tan, Mei, Research in context (February 29, 2024). Available at SSRN: ';
  for (const tail of [
    'https://ssrn.com/abstract=4 or https://doi.org/10.2139/ssrn.5',
    '[https://ssrn.com/abstract=4](https://ssrn.com/abstract=5)',
    'https://example.org/abstract=4',
    'https://ssrn.com/abstract=4\n' + head + 'https://ssrn.com/abstract=5'
  ]) assert.equal(parseInput(head + tail), null);
  assert.throws(()=>parseInput(head.replace('2024','2023') + 'https://ssrn.com/abstract=4'), /invalidData/);
});
test('a DOI copied as a Markdown link works on its own and on an ordinary journal reference', () => {
  const doi = '10.1632/pmla.2013.128.1.193', url = 'https://doi.org/' + doi;
  const link = '[' + url + '](' + url + ')';
  assert.equal(cleanDoi(link), doi);
  assert.equal(parseInput('Baron, N. S. (2013). Redefining reading. PMLA, 128(1), 193–200. ' + link).item.DOI, doi);
});

// Full journal details and the teaching example's page 194:
// https://doi.org/10.1632/pmla.2013.128.1.193 and https://style.mla.org/in-text-citations-overview/
const baronTitle = 'Redefining Reading: The Impact of Digital Communication Media';
const baronDoi = '10.1632/pmla.2013.128.1.193';
test('APA article recovers publication pages and a DOI without inventing a pinpoint', () => {
  const result = parseText('Baron, N. S. (2013). ' + baronTitle + '. PMLA, 128(1), 193–200. https://doi.org/' + baronDoi);
  assert.deepEqual(result, { item: {
    type: 'article-journal', title: baronTitle, author: [{ family: 'Baron', given: 'N. S.' }],
    issued: { 'date-parts': [[2013]] }, 'container-title': 'PMLA', volume: '128', issue: '1', page: '193–200', DOI: baronDoi
  } });
});

test('separate inverted authors in APA and Harvard', () => {
  // https://doi.org/10.2307/1914185
  const authors = [{ family: 'Kahneman', given: 'D.' }, { family: 'Tversky', given: 'A.' }];
  for (const head of ['Kahneman, D., & Tversky, A. (1979). ', 'Kahneman, D. and Tversky, A., 1979. ']) {
    const { item } = parseText(head + 'Prospect theory: An analysis of decision under risk. Econometrica, 47(2), pp. 263–291.');
    assert.deepEqual(item.author, authors);
    assert.equal(item.volume, '47'); assert.equal(item.issue, '2'); assert.equal(item.page, '263–291');
  }
});

test('quoted journal output distinguishes a Chicago note pinpoint from the bibliography range', () => {
  const note = parseText('Naomi S. Baron, “' + baronTitle + ',” PMLA 128, no. 1 (January 2013): 194.');
  assert.equal(note.label, 'page'); assert.equal(note.locator, '194'); assert.equal(note.item.page, undefined);
  assert.equal(note.item.title, baronTitle); assert.deepEqual(note.item.issued['date-parts'], [[2013, 1]]);
  assert.deepEqual(note.item.author, [{ given: 'Naomi S.', family: 'Baron' }]);
  const biblio = parseText('Baron, Naomi S. “' + baronTitle + '.” PMLA 128, no. 1 (January 2013): 193–200.');
  assert.equal(biblio.item.page, '193–200'); assert.equal(biblio.locator, undefined);
});

test('MLA and NLM journal structures preserve page range, container and publication month', () => {
  const mla = parseText('Baron, Naomi S. “' + baronTitle + '.” PMLA, vol. 128, no. 1, Jan. 2013, pp. 193–200.');
  const nlm = parseText('1. Baron NS. ' + baronTitle + '. PMLA. 2013 Jan;128(1):193–200. doi: ' + baronDoi + '.');
  for (const { item } of [mla, nlm]) {
    assert.equal(item['container-title'], 'PMLA'); assert.equal(item.volume, '128');
    assert.equal(item.page, '193–200'); assert.deepEqual(item.issued['date-parts'], [[2013, 1]]);
  }
  assert.deepEqual(nlm.item.author, [{ family: 'Baron', given: 'N. S.' }]);
  assert.equal(nlm.item.DOI, baronDoi);
});

test('IEEE and GB/T 7714 numeric reference entries recognise the same journal article', () => {
  const ieee = parseText('[1]N. S. Baron, “' + baronTitle + ',” PMLA, vol. 128, no. 1, pp. 193–200, Jan. 2013, doi: ' + baronDoi + '.');
  const china = parseText('[1]Baron N S. ' + baronTitle + '[J/OL]. PMLA，2013，128（1）：193-200. DOI:' + baronDoi + '.');
  for (const { item } of [ieee, china]) {
    assert.equal(item.title, baronTitle); assert.equal(item['container-title'], 'PMLA');
    assert.equal(item.DOI, baronDoi); assert.equal(item.author[0].family, 'Baron'); assert.equal(item.page.replace('–','-'), '193-200');
  }
});

test('copied Chicago note, Leeds online entry and angle-bracket DOI retain the right fields', () => {
  const note = parseText('Naomi S. Baron, “' + baronTitle + ',” PMLA 128, no. 1 (2013): 194, https://doi.org/' + baronDoi + '.');
  assert.equal(note.locator, '194'); assert.equal(note.item.page, undefined); assert.equal(note.item.DOI, baronDoi);
  const leeds = parseText('Baron, N.S. 2013. ' + baronTitle + '. PMLA. [Online]. 128(1), pp.193–200. [Accessed 25 November 2026]. Available from: https://doi.org/' + baronDoi);
  assert.equal(leeds.item['container-title'], 'PMLA'); assert.deepEqual(leeds.item.accessed['date-parts'], [[2026, 11, 25]]);
  const oxford = parseText('Baron NS, ‘' + baronTitle + '’ (2013) 128 PMLA 193 <https://doi.org/' + baronDoi + '>.');
  assert.equal(oxford.item.DOI, baronDoi); assert.equal(oxford.item.author[0].family, 'Baron');
});

test('Bluebook and AGLC journal formats distinguish the opening page and pinpoint', () => {
  const blue = parseText('Naomi S. Baron, ' + baronTitle + ', 128 PMLA 193, 194 (2013).');
  const aus = parseText('Naomi S Baron, ‘' + baronTitle + '’ (2013) 128(1) PMLA 193, 194.');
  for (const { item, locator } of [blue, aus]) {
    assert.equal(item.title, baronTitle); assert.equal(item.page, '193'); assert.equal(locator, '194');
    assert.equal(item.author[0].family, 'Baron'); assert.equal(item['container-title'], 'PMLA');
  }
  assert.equal(aus.item.issue, '1');
});

test('OSCOLA recognises independently numbered and year-only journal volumes', () => {
  // Oxford Faculty of Law's published examples: https://www.law.ox.ac.uk/oscola-5th-edition-faqs
  const numbered = parseText('Alison L Young, ‘In Defence of Due Deference’ (2009) 72 MLR 554, 555.');
  assert.deepEqual(numbered.item.author, [{ family: 'Young', given: 'Alison L' }]);
  assert.equal(numbered.item.volume, '72'); assert.equal(numbered.item.page, '554'); assert.equal(numbered.locator, '555');
  const annual = parseText('Paul Craig, ‘Theory, “Pure Theory” and Values in Public Law’ [2005] PL 440.');
  assert.equal(annual.item.volume, undefined); assert.equal(annual.item['container-title'], 'PL');
  assert.equal(annual.item.title, 'Theory, “Pure Theory” and Values in Public Law');
});

test('a book can be entered as an APA reference, an OSCOLA note or a Chicago note', () => {
  // https://doi.org/10.1017/CBO9780511807763
  const title = 'Governing the Commons: The Evolution of Institutions for Collective Action';
  const apa = parseText('Ostrom, E. (1990). ' + title + '. Cambridge University Press.');
  const oscola = parseText('Elinor Ostrom, ' + title + ' (Cambridge University Press 1990) 30.');
  const chicago = parseText('Elinor Ostrom, ' + title + ' (Cambridge: Cambridge University Press, 1990), 30.');
  for (const { item } of [apa, oscola, chicago]) {
    assert.equal(item.title, title); assert.equal(item.publisher, 'Cambridge University Press');
    assert.equal(item.type, 'book'); assert.deepEqual(item.issued['date-parts'], [[1990]]);
  }
  assert.equal(chicago.item['publisher-place'], 'Cambridge'); assert.equal(oscola.locator, '30'); assert.equal(chicago.locator, '30');
});

test('book bibliography entries preserve inverted and initials-only names', () => {
  const title = 'Governing the Commons: The Evolution of Institutions for Collective Action';
  const rows = [
    'Ostrom, Elinor. ' + title + '. Cambridge University Press, 1990.',
    'Ostrom, Elinor, ' + title + ' (Cambridge University Press, 1990).',
    '[1]E. Ostrom, ' + title + '. Cambridge: Cambridge University Press, 1990.',
    '1.Ostrom E. ' + title + '. Cambridge: Cambridge University Press; 1990.',
    '[1]Ostrom E. ' + title + '[M/OL]. Cambridge：Cambridge University Press，1990.'
  ];
  for (const text of rows) {
    const { item } = parseText(text);
    assert.equal(item.type, 'book'); assert.equal(item.title, title); assert.equal(item.author[0].family, 'Ostrom');
    assert.equal(item.publisher, 'Cambridge University Press');
  }
});

test('preserve a group author, explicit Unicode personal names and unsegmented names', () => {
  // The records in this test are synthetic name and punctuation fixtures.
  const book = ' (2020). Reading in two languages. Example University Press.';
  assert.deepEqual(parseText('Department of Health and Social Care' + book).item.author, [{ literal: 'Department of Health and Social Care' }]);
  assert.deepEqual(parseText('王, 小明' + book).item.author, [{ family: '王', given: '小明' }]);
  assert.deepEqual(parseText('陳信宏' + book).item.author, [{ literal: '陳信宏' }]);
  assert.deepEqual(parseText('de la Cruz, María José' + book).item.author, [{ family: 'de la Cruz', given: 'María José' }]);
  assert.deepEqual(parseText('World Health Organization and United Nations' + book).item.author,
    [{ literal: 'World Health Organization' }, { literal: 'United Nations' }]);
  const coauthors = parseText('Anna Jones, Sam Smith, and Kim Tan, A Study, Revisited (Example Press 2020).');
  assert.deepEqual(coauthors.item.author.map(p => p.family), ['Jones', 'Smith', 'Tan']);
  assert.equal(coauthors.item.title, 'A Study, Revisited');
});

test('UK neutral reference and report retain their own distinct years, plus a paragraph pinpoint', () => {
  // https://www.law.ox.ac.uk/sites/default/files/2026-03/OSCOLA%205.pdf § 1.1
  const { item, label, locator } = parseText('1. *Patel v Mirza* [2016] UKSC 42, [2017] AC 467 [120].');
  assert.deepEqual(item.atlas, { jurisdiction: 'uk', neutral: '[2016] UKSC 42', fullReport: '[2017] AC 467' });
  assert.equal(item.title, 'Patel v Mirza'); assert.equal(item.authority, 'UKSC'); assert.equal(item.number, '42');
  assert.deepEqual(item.issued['date-parts'], [[2016]]); assert.equal(item.page, '467'); assert.equal(label, 'paragraph'); assert.equal(locator, '120');
});

test('US reported case keeps reporter, start page and pinpoint separate', () => {
  // https://www.govinfo.gov/content/pkg/USREPORTS-347/pdf/USREPORTS-347-483.pdf
  const { item, label, locator } = parseText('Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954).');
  assert.equal(item.title, 'Brown v. Bd. of Educ.'); assert.equal(item.volume, '347'); assert.equal(item['container-title'], 'U.S.');
  assert.equal(item.page, '483'); assert.equal(item.atlas.jurisdiction, 'us'); assert.deepEqual(item.issued['date-parts'], [[1954]]);
  assert.equal(label, 'page'); assert.equal(locator, '495');
});

test('Australian neutral and reported case references work independently and together', () => {
  // https://www.hcourt.gov.au/cases-and-judgments/judgments/judgments-1998-current/queen-v-tang
  const neutral = parseText('R v Tang [2008] HCA 39 [25]–[27].');
  assert.equal(neutral.item.atlas.neutral, '[2008] HCA 39'); assert.equal(neutral.locator, '25–27');
  const report = parseText('R v Tang (2008) 237 CLR 1.');
  assert.equal(report.item.atlas.fullReport, '(2008) 237 CLR 1'); assert.equal(report.item.atlas.jurisdiction, 'au');
  assert.equal(report.item.issued, undefined);
  const both = parseText('R v Tang [2008] HCA 39; (2008) 237 CLR 1.');
  assert.equal(both.item.atlas.fullReport, report.item.atlas.fullReport);
  assert.equal(both.item.atlas.neutral, neutral.item.atlas.neutral);
});

test('UK statute keeps the statutory year in its title and a subsection in the locator', () => {
  // https://www.legislation.gov.uk/ukpga/2010/15/section/13
  const { item, locator, label } = parseText('Equality Act 2010, s 13(1).');
  assert.equal(item.title, 'Equality Act 2010'); assert.equal(item.atlas.jurisdiction, 'uk');
  assert.equal(locator, '13(1)'); assert.equal(label, 'section');
});

test('unsupported fragments, ambiguous jurisdictions and truncated author lists invite manual review', () => {
  for (const text of ['(Baron 194)', 'ibid.', 'A free-standing title without a source.', 'Evidence Act 1995, s 7.',
    'This is not an author (2012). Some words. More text.', 'Smith et al. (2000). Title. Example University Press.',
    'Baron, N. S. (2013). Title. https://example.com',
    'Chan, A. (2020). First. Example Press.\nChan, B. (2021). Second. Example Press.',
    'Chan, A. (2020). A chapter. In B. Lee (Ed.), An edited book. Example Press.',
    'Naomi S. Baron, Redefining Reading (January 2013).',
    'Elinor Ostrom, Governing the Commons (1990).', '', null]) assert.equal(parseText(text), null, text);
});
test('same-titled Acts do not determine a jurisdiction',()=>{
  assert.equal(parseText('Data Protection Act 2018, s 13.'),null);
  assert.equal(parseText('Data Protection Act 2018, s 13. https://www.irishstatutebook.ie/eli/2018/act/7/enacted/en/html'),null);
  assert.equal(parseText('Data Protection Act 2018 (UK), s 13.').item.atlas.jurisdiction,'uk');
  assert.equal(parseText('Companies Act 2006, s 7.'),null);
});
