import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const docs = new URL('../docs/', import.meta.url);
const read = path => readFileSync(new URL(path, docs), 'utf8');
const files = readdirSync(new URL('guides/', docs)).filter(name => name.endsWith('.html'));

test('each handbook preserves the site theme and links to the next exercise or explanation', () => {
  for (const file of files) {
    const html = read('guides/' + file);
    assert.ok(html.includes('../assets/print/atlas.css'), file);
    const onward = html.match(/<nav class="atlas-next".*?<a href="([a-z-]+\.html)#([\w-]+)"/su);
    assert.ok(onward, file);
    assert.ok(read('guides/' + onward[1]).includes('id="' + onward[2] + '"'), file);
  }
  assert.ok(read('guides/styles.html').includes('29(2)(a)–(b), (8)(b)'));
});

test('the local server opens each guide from its sitemap path and offline file name',
  {timeout: 15000}, async t => {
    const script = fileURLToPath(new URL('../scripts/serve.mjs', import.meta.url));
    const server = spawn(process.execPath, [script, '--port=0'], {stdio: ['ignore', 'pipe', 'inherit']});
    t.after(() => server.kill());
    const [line] = await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(([code]) => {throw new Error('Local server stopped with code ' + code);})
    ]);
    const root = line.toString().trim().match(/http:\/\/127\.0\.0\.1:\d+$/u)?.[0];
    assert.ok(root, line.toString());
    const sitemap = read('sitemap.xml');
    for (const file of files) {
      const path = '/guides/' + file.slice(0, -5);
      assert.ok(sitemap.includes(path + '</loc>'));
      for (const suffix of ['', '.html']) {
        const res = await fetch(root + path + suffix);
        assert.equal(res.status, 200, path);
        assert.match(res.headers.get('content-type'), /^text\/html/u);
        assert.equal(await res.text(), read('guides/' + file));
      }
    }
    const image = await fetch(root + '/assets/share.png', {method: 'HEAD'});
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert.equal((await fetch(root + '/guides/unpublished')).status, 404);
    assert.equal((await fetch(root + '/guides/styles', {method: 'POST'})).status, 405);
  });
