import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import {mountListCheck} from '../docs/assets/doi-lists.mjs';

function workspace(t) {
  const dom = new JSDOM(readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8'));
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const el = id => doc.getElementById('doi-' + id);
  assert.equal(el('list-tool').hidden, true);
  mountListCheck(doc);
  assert.equal(el('list-tool').hidden, false);
  el('list-tool').open = true;
  const set = (name, value) => {
    el(name).value = value;
    el(name).dispatchEvent(new dom.window.Event('input', {bubbles: true}));
  };
  return {el, set, doc};
}

test('the accessible checklist reports without replacing the source draft', t => {
  const {el, set, doc} = workspace(t);
  doc.getElementById('raw').value = 'Existing draft';
  for (const id of ['notes', 'bibliography', 'review-text']) {
    assert.ok(el(id).labels.length);
    assert.equal(el(id).getAttribute('autocomplete'), 'off');
  }
  assert.equal(el('status-list').getAttribute('role'), 'status');
  el('example-list').click();
  assert.equal(el('example-list').disabled, true);
  assert.equal(el('review').hidden, false);
  assert.equal(el('review-text').readOnly, true);
  assert.match(el('review-text').value, /Repeated bibliography entry/u);
  set('notes', '10.0000/test');
  assert.equal(el('review').hidden, true);
  assert.equal(el('review-text').value, '');
  assert.equal(el('status-list').textContent, '');
  el('example-list').click();
  assert.equal(el('notes').value, '10.0000/test');
  el('clear-list').click();
  assert.equal(el('notes').value, '');
  assert.equal(el('bibliography').value, '');
  assert.equal(doc.activeElement, el('notes'));
  assert.equal(doc.getElementById('raw').value, 'Existing draft');
});

test('a correction removes the previous warning and a later oversized paste clears the old report', t => {
  const {el, set} = workspace(t);
  set('notes', '10.0000/test');
  set('bibliography', '10.0000/test.');
  el('check-list').click();
  assert.match(el('status-list').textContent, /paused/u);
  set('bibliography', '10.0000/test');
  el('check-list').click();
  assert.match(el('status-list').textContent, /both lists 1/u);
  set('notes', 'a'.repeat(500001));
  el('check-list').click();
  assert.match(el('status-list').textContent, /exceeds/u);
  assert.equal(el('review').hidden, true);
  assert.equal(el('review-text').value, '');
});
