import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,existsSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {resolve,join,basename,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {styles,examples} from '../docs/assets/catalog.mjs';
const root=process.cwd(),docs=join(root,'docs'),read=p=>readFileSync(p,'utf8');
function packaged(dir) {
  const doc=new JSDOM(read(join(dir,'index.html'))).window.document,script=doc.querySelector('script[type="module"]');
  return {app:resolve(dir,script.getAttribute('src')),worker:resolve(dir,script.dataset.citationWorker),style:resolve(dir,doc.querySelector('link[rel="stylesheet"]').getAttribute('href'))};
}
const assets=packaged(docs),out=dirname(assets.app);
const digest=buf=>createHash('sha256').update(buf).digest('hex');
function dependencies() {
  const queue=Object.values(assets),seen=new Set();
  while(queue.length) {
    const file=queue.pop();if(seen.has(file))continue;seen.add(file);
    assert.ok(existsSync(file),file);assert.match(basename(file),/-[a-z\d]{8,16}\.(?:mjs|css|woff2)$/iu);
    if(file.endsWith('.woff2'))continue;
    const imports=file.endsWith('.css') ? /url\(["']?(\.\/[a-z\d._-]+\.woff2)/giu : /(?:from\s*|import\s*)["'](\.\/[a-z\d._-]+\.mjs)/giu;
    for(const hit of read(file).matchAll(imports)) queue.push(resolve(dirname(file),hit[1]));
  }
  return [...seen];
}
test('page, worker and rendered stylesheet point to immutable entry files and their imports exist',()=>{
  const seen=dependencies();
  assert.ok([...seen].some(p=>p.includes('shared-')));assert.ok([...seen].some(p=>p.includes('engine-')));assert.equal([...seen].filter(p=>p.endsWith('.woff2')).length,3);
});
test('the browser resolves all style and language files by their exact registered content',()=>{
  const meta=JSON.parse(read(join(root,'research/csl-assets.json')));const app=dependencies().filter(f=>f.endsWith('.mjs')).map(read).join('\n');
  for(const file of [...meta.styles,...meta.locales]) {
    const name=basename(file.path).replace(/(\.[^.]+)$/u,'-'+file.sha256.slice(0,16)+'$1');
    assert.ok(app.includes(name),name);assert.equal(digest(readFileSync(join(out,name))),file.sha256);
  }
});
test('the bundled worker formats a dotted provision and a scholarly citation',async t=>{
  let response;globalThis.self={postMessage:r=>{response=r.result;}};t.after(()=>delete globalThis.self);
  await import(pathToFileURL(assets.worker));
  function send(id,item,locator,label){const style=styles.find(s=>s.id===id);self.onmessage({data:{xml:read(join(docs,'styles/'+id+'.csl')),locales:{'en-US':read(join(docs,'locales/locales-en-US.xml'))},input:{style,item,locator,label}}});return response;}
  const act={type:'legislation',title:'Gambling Regulation Act 2003',atlas:{jurisdiction:'au',region:'Vic'}};
  assert.equal(send('australian-guide-to-legal-citation',act,'3.2.1','section').html,'<i>Gambling Regulation Act 2003</i> (Vic) s 3.2.1.');
  const tas={type:'legislation',title:'Juries Act 2003',atlas:{jurisdiction:'au',region:'Tas'}};
  assert.equal(send('australian-guide-to-legal-citation',tas,'29(2)(a)–(b), (8)(b)','section').html,
    '<i>Juries Act 2003</i> (Tas) ss 29(2)(a)–(b), (8)(b).');
  assert.equal(send('apa',examples.article.item,'194','page').html,'(Baron, 2013, p. 194)');
});
test('changing source code creates a fresh browser URL while keeping the previous build readable',t=>{
  const tmp=mkdtempSync(join(tmpdir(),'atlas-upgrade-'));t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  for(const path of ['docs','research','scripts'])cpSync(join(root,path),join(tmp,path),{recursive:true});
  symlinkSync(join(root,'node_modules'),join(tmp,'node_modules'),'dir');
  const old=packaged(join(tmp,'docs')),oldEntry=readFileSync(old.app);
  const parser=join(tmp,'docs/assets/parse-text.mjs'),code=read(parser);assert.ok(code.includes('picador'));
  writeFileSync(parser,code.replace('picador','picador|sampleimprint'));
  const rebuilt=spawnSync(process.execPath,['scripts/build-browser.mjs'],{cwd:tmp,encoding:'utf8'});assert.equal(rebuilt.status,0,rebuilt.stderr);
  const fresh=packaged(join(tmp,'docs'));assert.notEqual(fresh.app,old.app);assert.deepEqual(readFileSync(old.app),oldEntry);assert.ok(existsSync(fresh.worker));
});
