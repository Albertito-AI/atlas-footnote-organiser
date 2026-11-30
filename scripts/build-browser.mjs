// Keep old hashed files available for open tabs. A changed parser, worker,
// style or locale receives a different URL in each consumer that depends on it.
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {basename,extname,join,relative} from 'node:path';

const outdir='docs/assets/build';
await mkdir(outdir,{recursive:true});
async function copyByContent(file) {
  const bytes=await readFile(file),ext=extname(file);
  const digest=createHash('sha256').update(bytes).digest('hex').slice(0,16);
  const name=basename(file,ext)+'-'+digest+ext;
  await writeFile(join(outdir,name),bytes);return './'+name;
}
const register=JSON.parse(await readFile('research/csl-assets.json','utf8'));
const xml={};
for (const asset of [...register.styles,...register.locales]) xml['./'+relative('docs',asset.path).split('\\').join('/')]=await copyByContent(asset.path);
const engine=await copyByContent('docs/assets/vendor/engine.mjs');
await copyFile('docs/assets/vendor/NOTICES.txt',join(outdir,'NOTICES.txt'));
const entries={app:'docs/assets/app.mjs',worker:'docs/assets/worker.mjs',site:'docs/assets/site.css'};
const {metafile}=await build({entryPoints:entries,outdir,format:'esm',platform:'browser',target:'es2021',
  bundle:true,splitting:true,minify:true,metafile:true,entryNames:'[name]-[hash]',chunkNames:'shared-[hash]',assetNames:'[name]-[hash]',
  outExtension:{'.js':'.mjs'},loader:{'.woff2':'file'},define:{ATLAS_PACKAGED_XML:JSON.stringify(xml)},
  plugins:[{name:'verified-citation-engine',setup(builder){builder.onResolve({filter:/\/vendor\/engine\.mjs$/},()=>({path:engine,external:true}));}}]
});
function pathFor(entry){
  const output=Object.entries(metafile.outputs).find(([,info])=>info.entryPoint===entries[entry]);
  if(!output) throw new Error('Missing browser entry '+entry);
  return './'+relative('docs',output[0]).split('\\').join('/');
}
const original=await readFile('docs/index.html','utf8');
const script=/<script type="module" src="[^"]+"(?: data-citation-worker="[^"]+")?><\/script>/u;
const sheet=/<link rel="stylesheet" href="[^"]+">/u;
if(!script.test(original)||!sheet.test(original)) throw new Error('Cannot find application entry points in index.html');
const html=original.replace(script,'<script type="module" src="'+pathFor('app')+'" data-citation-worker="'+pathFor('worker')+'"></script>')
  .replace(sheet,'<link rel="stylesheet" href="'+pathFor('site')+'">');
await writeFile('docs/index.html',html);
console.log('Built content-addressed app, worker, stylesheet and '+Object.keys(xml).length+' citation assets.');
