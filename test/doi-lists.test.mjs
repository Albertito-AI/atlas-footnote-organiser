import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {auditLists, compareRows, keyFor, readList} from '../docs/assets/doi-lists.mjs';

test('identifier forms match without inventing punctuation corrections', () => {
  for (const input of ['10.1000/A', 'doi: 10.1000/a', ' HTTPS://doi.org/10.1000/a ', 'http://dx.doi.org/10.1000/A']) {
    assert.equal(keyFor(input), '10.1000/a');
  }
  assert.equal(keyFor('10.1000/Data(2027)/3.1'), '10.1000/data(2027)/3.1');
  for (const input of ['10.1/a', '10.1000/a.', '10.1000/x)', '10.1000/(x', '10.1000/',
    '10.1000/a;10.1000/b', 'https://doi.org.example/10.1000/a', '10.1000/a#part',
    '10.1000/x?ref=1', '10.1000/a b', '10.1000/a%2Fb', '10.1000/K', '<img src=x>']) {
    assert.equal(keyFor(input), null, input);
  }
});

test('line numbers survive blank lines, line endings and repeated citations', () => {
  const result = auditLists('\r\n10.1000/a\r10.1000/A\n10.1000/b', '10.1000/a\n10.1000/c\n\n10.1000/C');
  assert.match(result.summary, /in both lists 1 .*Notes only 1 .*Bibliography only 1 .*Repeated in bibliography 1/u);
  assert.match(result.text, /In both lists \| 10\.1000\/a \| Notes 2, 3 \| Bibliography 1/u);
  assert.match(result.text, /Bibliography only \+ Repeated bibliography entry .*Bibliography 2, 4/u);
  assert.ok(result.text.indexOf('Notes only |') < result.text.indexOf('In both lists |'));
});

test('each repeated bibliography identifier counts once even when cited', () => {
  const result = auditLists('10.1000/a', '10.1000/A\n10.1000/a\n10.1000/a');
  assert.match(result.summary, /in both lists 1 .*Bibliography only 0 .*Repeated in bibliography 1/u);
  assert.match(result.text, /Bibliography 1, 2, 3/u);
});

test('ambiguous records pause the entire comparison with physical lines only', () => {
  const result = auditLists('10.1000/a\n\n<script>\n10.1000/b.', 'https://example.org');
  assert.match(result.summary, /paused/u);
  assert.equal(result.text.includes('Notes · check lines 3, 4'), true);
  assert.equal(result.text.includes('Bibliography · check lines 1'), true);
  assert.doesNotMatch(result.text, /script|Notes only|example\.org|10\.1000/u);
  assert.match(auditLists('\n ', '10.1000/a').text, /supply at least one/u);
});

test('input limits reject the entire packet before reporting, with no truncation', () => {
  assert.throws(() => auditLists('\n'.repeat(5000), ''), /5,000 lines/u);
  assert.throws(() => auditLists('10.1000/a', 'x'.repeat(500001)), /500,000/u);
  const lines = Array(5000).fill('10.1000/a').join('\n');
  assert.match(auditLists(lines, lines).text, /4999, 5000 \| Bibliography 1, 2/u);
});

test('ordered grouping is identical to direct row scans for combinations of absent and repeated keys', () => {
  const values = [[], ['a'], ['b'], ['a', 'a'], ['b', 'a'], ['a', 'b', 'b'], ['a', 'b', 'c']];
  const read = xs => readList(xs.map(x => '10.1000/' + x).join('\n'), 'test').items;
  for (const a of values) for (const b of values) {
    const first = read(a), second = read(b);
    const keys = [...new Set([...first, ...second].map(row => row.key))];
    const lines = (items, key) => items.filter(v => v.key === key).map(v => v.line);
    assert.deepEqual(compareRows(first, second), keys.map(key => ({key,
      notes: lines(first, key), bibliography: lines(second, key)})));
  }
});

test('the shipped list checker is locally versioned and has no networking, storage or HTML sink', () => {
  const bytes = readFileSync(new URL('../docs/assets/doi-lists.mjs', import.meta.url));
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const home = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
  assert.ok(home.includes('src="./assets/doi-lists.mjs?v=' + version + '"'));
  assert.doesNotMatch(bytes.toString(), /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|innerHTML)\b/u);
});
