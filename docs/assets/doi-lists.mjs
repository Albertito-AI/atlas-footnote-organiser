// The two text areas are independent of the formatter, its lookups and reporting.
const MAX_LINES = 5000;
const MAX_UNITS = 500000;

// A deliberately conservative input profile. A review flag is not a claim
// about whether the DOI exists. Never remove suffix punctuation by guessing.
export function keyFor(value) {
  const raw = value.trim();
  if (!/^[\x20-\x7e]+$/u.test(raw)) return null;
  const key = raw.replace(/^(?:doi: *|https?:\/\/(?:dx\.)?doi\.org\/)/iu, '').toLowerCase();
  if (!/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/u.test(key) || /[.;:/]$/u.test(key)) return null;
  // A pasted pair or an embedded second DOI requires a human check.
  if ((key.match(/10\.\d{4,9}\//gu) || []).length !== 1) return null;
  let depth = 0;
  for (const ch of key) {
    if (ch === '(') depth++;
    if (ch === ')' && --depth < 0) return null;
  }
  return depth === 0 ? key : null;
}

export function readList(text, name) {
  if (text.length > MAX_UNITS) throw new RangeError(name + ' exceeds 500,000 text units. Split the list before comparing.');
  const rows = text.split(/\r\n?|\n/u);
  if (rows.length > MAX_LINES) throw new RangeError(name + ' exceeds 5,000 lines. Split the list before comparing.');
  const items = [], review = [];
  rows.forEach((line, i) => {
    if (!line.trim()) return;
    const key = keyFor(line);
    if (key) items.push({key, line: i + 1});
    else review.push(i + 1);
  });
  return {items, review};
}

export function compareRows(notes, bibliography) {
  const index = new Map();
  function add(rows, field) {
    for (const {key, line} of rows) {
      if (!index.has(key)) index.set(key, {key, notes: [], bibliography: []});
      index.get(key)[field].push(line);
    }
  }
  add(notes, 'notes');
  add(bibliography, 'bibliography');
  return [...index.values()];
}

export function auditLists(notesText, bibliographyText) {
  const notes = readList(notesText, 'The notes list');
  const bibliography = readList(bibliographyText, 'The bibliography');
  const review = [];
  for (const [label, source] of [['Notes', notes], ['Bibliography', bibliography]]) {
    if (source.review.length) review.push(label + ' · check lines ' + source.review.join(', '));
    else if (!source.items.length) review.push(label + ' · supply at least one identifier.');
  }
  if (review.length) return {
    summary: 'Comparison paused. Check both lists before drawing conclusions.',
    text: [...review, '', 'Use one bare DOI or doi.org link per line. Check punctuation and unsupported forms against the source.'].join('\n')
  };
  const rows = compareRows(notes.items, bibliography.items);
  let shared = 0, notesOnly = 0, bibliographyOnly = 0, duplicates = 0;
  const issues = [], matched = [];
  for (const {key, notes: n, bibliography: b} of rows) {
    const flags = [];
    if (!n.length) { bibliographyOnly++; flags.push('Bibliography only'); }
    else if (!b.length) { notesOnly++; flags.push('Notes only'); }
    else shared++;
    if (b.length > 1) { duplicates++; flags.push('Repeated bibliography entry'); }
    const label = flags.length ? flags.join(' + ') : 'In both lists';
    const line = label + ' | ' + key + ' | Notes ' + (n.join(', ') || 'none') +
      ' | Bibliography ' + (b.join(', ') || 'none');
    (flags.length ? issues : matched).push(line);
  }
  const summary = 'Distinct DOIs in both lists ' + shared + ' · Notes only ' + notesOnly +
    ' · Bibliography only ' + bibliographyOnly + ' · Repeated in bibliography ' + duplicates;
  return {
    summary,
    text: [summary, 'Numbers refer to physical lines in each pasted list. Repeats can overlap the other counts.',
      'Identifiers only. Check versions, attribution and pinpoints separately.', '', ...issues, ...matched].join('\n')
  };
}

export function mountListCheck(doc) {
  const find = id => doc.getElementById('doi-' + id);
  const notes = find('notes'), bibliography = find('bibliography');
  const status = find('status-list'), result = find('review-text'), panel = find('review');
  function invalidate() {
    result.value = '';
    status.textContent = '';
    panel.hidden = true;
    find('example-list').disabled = Boolean(notes.value || bibliography.value);
  }
  function run() {
    invalidate();
    try {
      const report = auditLists(notes.value, bibliography.value);
      status.textContent = report.summary;
      result.value = report.text;
      panel.hidden = false;
    } catch (error) {
      status.textContent = error instanceof RangeError ? error.message : 'Comparison failed. Check the lists and try again.';
    }
  }
  for (const field of [notes, bibliography]) field.addEventListener('input', invalidate);
  find('check-list').addEventListener('click', run);
  find('example-list').addEventListener('click', () => {
    if (notes.value || bibliography.value) return;
    notes.value = '10.0000/CLASS-A\ndoi:10.0000/class-a\n10.0000/class-b';
    bibliography.value = 'https://doi.org/10.0000/Class-A\n10.0000/class-c\n10.0000/CLASS-C';
    run();
  });
  find('clear-list').addEventListener('click', () => {
    notes.value = bibliography.value = '';
    invalidate();
    notes.focus();
  });
  invalidate();
  find('list-tool').hidden = false;
}

if (typeof document !== 'undefined' && document.getElementById('doi-list-tool')) {
  mountListCheck(document);
}
