import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Run from the project root, or point ATLAS_PROJECT to a checkout.
const root = pathToFileURL(resolve(process.env.ATLAS_PROJECT ||
  (existsSync('docs/assets/catalog.mjs') ? '.' : 'atlas-footnote-organiser')) + '/');
const { styles, locales } = await import(new URL('docs/assets/catalog.mjs', root));
const { renderCitation } = await import(new URL('docs/assets/format.mjs', root));
const read = p => readFileSync(new URL('docs/' + p, root), 'utf8');
const dictionaries = Object.fromEntries(Object.keys(locales).map(tag =>
  [tag, read('locales/locales-' + tag + '.xml')]));
const record = {
  type: 'article-journal', title: '文字วารสารثقافة',
  author: [{literal: '研究ทีมفريق'}], 'container-title': '學術文集',
  volume: '7', issue: '2', page: '50-70', issued: {'date-parts': [[2024, 5, 3]]}, language: 'zh',
};
const snapshot = structuredClone(record);

for (const style of styles) {
  const xml = read('styles/' + style.id + '.csl');
  for (const locale of Object.keys(locales)) {
    for (const output of ['cite', 'reference']) {
      test([style.id, locale, output].join(' / '), () => {
        const result = renderCitation({
          style, xml, locales: dictionaries, item: record, locale, output,
          locator: '63', label: 'page', paperNumber: 19,
        });
        assert.deepEqual(record, snapshot);
        if (style.id === 'bluebook-law-review' && output === 'reference') {
          assert.equal(result.message, 'noBib');
          return;
        }
        assert.equal(typeof result.html, 'string');
        assert.ok(result.html.length);
        assert.doesNotMatch(result.html, /CSL STYLE ERROR|NO_PRINTED_FORM|undefined/);
        if (output === 'reference' || style.mode === 'note') {
          assert.ok(result.html.includes(record.title), result.html);
          assert.ok(result.html.includes(record.author[0].literal), result.html);
        }
        if (output === 'cite' && style.mode === 'text') {
          assert.ok(result.html.includes(record.author[0].literal), result.html);
        }
        if (style.mode === 'numeric') assert.match(result.html, /\b19\b/);
      });
    }
  }
}
