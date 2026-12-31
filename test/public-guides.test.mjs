import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const root = new URL('../docs/', import.meta.url);
const read = url => new JSDOM(readFileSync(url, 'utf8'), {url: url.href}).window.document;
const guides = readdirSync(new URL('guides/', root)).filter(name => name.endsWith('.html'));
const home = 'https://alberttansinhon.com/';
const app = 'https://alberttansinhon.com/atlas-footnote-organiser/formatter/';

for (const file of ['index.html', ...guides.map(name => 'guides/' + name)]) {
  test(file + ' credits the creator and links a working exercise without JavaScript', () => {
    const doc = read(new URL(file, root));
    const data = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
    const note = doc.querySelector('aside.atlas-credit');
    const author = doc.getElementById(note.getAttribute('aria-labelledby')).querySelector('a[rel="author"]');
    assert.equal(author.textContent, 'Albert Tan Sin Hon');
    assert.equal(author.href, home);
    assert.equal(doc.querySelector('meta[name="author"]').content, author.textContent);
    assert.equal(data.author.name, author.textContent);
    assert.equal(data.author['@id'], home + '#person');
    assert.equal(data.author.sameAs, 'https://orcid.org/0009-0001-8996-7933');
    assert.equal(data.url, app + (file === 'index.html' ? '' : file.slice(0, -5)));
    assert.equal(data.url, doc.querySelector('link[rel="canonical"]').href);
    assert.equal(data.url, doc.querySelector('meta[property="og:url"]').content);
    assert.equal((file === 'index.html' ? data : data.about)['@id'], app + '#software');
    const links = [...note.querySelectorAll('a')].map(link => link.href);
    assert.ok(links.includes(home + 'work-with-albert/#citation-training'));
    assert.ok(links.includes(home + 'asean-esg-law/'));
    const example = new URL(links.find(link => link.startsWith('file:')));
    assert.ok(example.href.startsWith(new URL('guides/', root).href));
    const section = read(example).getElementById(example.hash.slice(1));
    assert.match(section.textContent, /194/);
  });
}

test('the inscription link includes the visible name for speech input', () => {
  const doc = read(new URL('index.html', root));
  const link = doc.querySelector('a[href$="/shan-zhong-yu/"]');
  assert.ok((link.getAttribute('aria-label') || link.textContent).includes(link.textContent.trim()));
});

test('Singapore guidance identifies the 2021 directions and paragraph on the official court site', () => {
  const court = 'https://www.judiciary.gov.sg/news-and-resources/practice-directions/supreme-court-practice-directions';
  for (const page of ['how-to', 'styles', 'validation']) {
    const doc = read(new URL('guides/' + page + '.html', root));
    const link = [...doc.links].find(a => a.href === court);
    assert.match(link?.textContent || '', /2021, para 106/);
    const source = page.replace('-', '_').toUpperCase();
    const markdown = readFileSync(new URL('../research/' + source + '.md', root), 'utf8');
    assert.ok(markdown.includes('[' + link.textContent + '](' + court + ')'));
  }
});
