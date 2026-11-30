import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const projectRoot = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('research/csl-assets.json', projectRoot), 'utf8'));
const assets = [...manifest.styles, ...manifest.locales];

for (const asset of assets) {
  const bytes = await readFile(new URL(asset.path, projectRoot));
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== asset.sha256) {
    throw new Error(`CSL asset checksum mismatch: ${asset.path}`);
  }
}

console.log(`Verified ${manifest.styles.length} style files and ${manifest.locales.length} locale files.`);
