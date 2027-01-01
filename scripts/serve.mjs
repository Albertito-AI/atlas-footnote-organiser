import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, relative, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({options:{
  host:{type:'string',default:'127.0.0.1'},port:{type:'string',default:'4173'},strictPort:{type:'boolean'}
}});
const root=fileURLToPath(new URL('../docs/',import.meta.url));
const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.xml':'application/xml','.csl':'application/xml','.svg':'image/svg+xml','.txt':'text/plain','.woff2':'font/woff2','.pdf':'application/pdf','.png':'image/png'};
const server=createServer(async(req,res)=>{
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405).end();return;}
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    // Match the guide URLs in sitemap.xml while preserving file links for offline use.
    const route = /^\/guides\/[a-z0-9-]+$/u.test(pathname) ? pathname + '.html' : pathname;
    const path=resolve(root,'.'+(route.endsWith('/') ? route+'index.html' : route));
    const rel=relative(root,path);
    if (rel==='..' || rel.startsWith('..'+sep) || !(await stat(path)).isFile()) throw new Error();
    const type = types[extname(path)] || 'application/octet-stream';
    const contentType = type.startsWith('text/') || type.endsWith('xml') ? type + '; charset=utf-8' : type;
    res.writeHead(200,{'Content-Type':contentType});
    if (req.method==='HEAD') res.end();
    else createReadStream(path).on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end('File unavailable');}
});
server.listen(Number(values.port),values.host,()=>console.log('Atlas Footnote Organiser: http://'+values.host+':'+server.address().port));
