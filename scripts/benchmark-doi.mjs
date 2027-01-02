// Run with Node.js 24. A separate SQLite calculation checks grouping and line numbers.
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {auditLists, compareRows, readList} from '../docs/assets/doi-lists.mjs';

function sqlite(notes, bibliography) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE items (key TEXT, line INTEGER, field INTEGER); BEGIN');
    const insert = db.prepare('INSERT INTO items VALUES (?, ?, ?)');
    for (const {key, line} of notes) insert.run(key, line, 0);
    for (const {key, line} of bibliography) insert.run(key, line, 1);
    db.exec('COMMIT');
    const result = db.prepare(`
      SELECT key,
        json_group_array(line ORDER BY line) FILTER (WHERE field=0) AS n,
        json_group_array(line ORDER BY line) FILTER (WHERE field=1) AS b
      FROM items GROUP BY key
    `).all();
    return result.map(row => ({key: row.key, notes: JSON.parse(row.n), bibliography: JSON.parse(row.b)}));
  } finally {
    db.close();
  }
}

// A second, in-process baseline avoids database setup and serialisation.
function grouped(notes, bibliography) {
  const first = Object.groupBy(notes, item => item.key);
  const second = Object.groupBy(bibliography, item => item.key);
  const keys = new Set([...Object.keys(first), ...Object.keys(second)]);
  const lines = group => (group || []).map(item => item.line);
  return Array.from(keys, key => ({key, notes: lines(first[key]), bibliography: lines(second[key])}));
}

function byKey(a, b) { return (a.key > b.key) - (a.key < b.key); }
function measure(size, rounds = 7) {
  const fake = k => '10.0000/fixture-' + k;
  const first = Array.from({length: size}, (_, i) => fake(i % (size * 0.8))).join('\n');
  const second = Array.from({length: size}, (_, i) => fake(i % (size * 0.9) + size * 0.1)).join('\n');
  const notes = readList(first, 'notes').items;
  const bibliography = readList(second, 'bibliography').items;
  assert.equal(notes.length, size);
  assert.equal(bibliography.length, size);
  const expected = sqlite(notes, bibliography);
  const methods = [compareRows, sqlite, grouped];
  const ms = {compareRows: [], sqlite: [], grouped: [], endToEnd: []};
  for (let trial = 0; trial < rounds; trial++) {
    for (const method of methods) {
      const start = performance.now();
      const result = method(notes, bibliography);
      ms[method.name].push(performance.now() - start);
      assert.deepEqual(result.sort(byKey), expected);
    }
    methods.push(methods.shift());
    const start = performance.now();
    const report = auditLists(first, second);
    ms.endToEnd.push(performance.now() - start);
    assert.equal(report.text.split('\n').length, 4 + expected.length);
  }
  const medians = Object.fromEntries(Object.entries(ms).map(([k, v]) =>
    [k, Number(v.sort((a, b) => a - b)[Math.floor(rounds / 2)].toFixed(4))]));
  return {rowsPerList: size, distinct: expected.length, rounds, mediansMs: medians};
}
console.log(JSON.stringify({node: process.version, sqlite: process.versions.sqlite,
  batches: [measure(100), measure(1000), measure(5000)]}, null, 2));
