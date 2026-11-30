import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const { metafile } = await build({
  entryPoints: ['scripts/vendor-entry.mjs'],
  outfile: 'docs/assets/vendor/engine.mjs',
  format: 'esm', platform: 'browser', target: 'es2020',
  bundle: true, minify: true, legalComments: 'inline', metafile: true,
  banner: { js: '/*! Atlas Footnote Organiser dependencies: see NOTICES.txt alongside this file. */' }
});
const packages = new Set();
for (const input of Object.keys(metafile.inputs)) {
  const name = input.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
  if (name) packages.add(name);
}
const sections = [];
for (const name of [...packages].sort()) {
  const root = 'node_modules/' + name + '/';
  const pkg = JSON.parse(await readFile(root + 'package.json'));
  let notice = '';
  for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    try { notice = await readFile(root + file, 'utf8'); break; } catch { /* Try the next standard filename. */ }
  }
  if (!notice && name.startsWith('@citation-js/')) {
    notice = await readFile('node_modules/@citation-js/core/LICENSE.md', 'utf8');
  }
  if (!notice) throw new Error('Missing licence notice for ' + name);
  sections.push([name + '@' + pkg.version, 'https://www.npmjs.com/package/' + name + '/v/' + pkg.version, notice.trim()].join('\n'));
}
await writeFile('docs/assets/vendor/NOTICES.txt', sections.join('\n\n' + '='.repeat(55) + '\n\n') + '\n');
