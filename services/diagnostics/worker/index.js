const atlas = 'https://albertito-ai.github.io';
const reasons = new Set('shortReference multipleSources invalidExport missingTitle missingType invalidDate textTooLong unrecognisedLayout invalidDoi lookupUnavailable noAuthorMatch publisherConflict unsupportedFormat invalidNumber invalidPhrase formatterUnavailable emptyInput'.split(' '));
const styles = new Set('chicago-notes-bibliography oscola-5-preview oscola bluebook-law-review australian-guide-to-legal-citation apa modern-language-association chicago-author-date harvard-university-of-leeds ieee nlm-citation-sequence china-national-standard-gb-t-7714-2025-numeric'.split(' '));
const idFormat = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const saveEvent = 'INSERT INTO conversion_failures (id, day, reason, style, output, example) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING';
const addExample = 'INSERT INTO conversion_failures (id, day, reason, style, output, example) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET example = excluded.example WHERE conversion_failures.reason = excluded.reason AND conversion_failures.style = excluded.style AND conversion_failures.output = excluded.output AND (conversion_failures.example IS NULL OR conversion_failures.example = excluded.example)';

function response(status, body, origin) {
  const headers = { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'Vary':'Origin' };
  if (origin === atlas) Object.assign(headers, {
    'Access-Control-Allow-Origin':atlas,
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type',
    'Access-Control-Max-Age':'86400'
  });
  return new Response(body ? JSON.stringify(body) : null, {status,headers});
}

async function readReport(request) {
  if (!request.body) return null;
  const reader=request.body.getReader(), decoder=new TextDecoder();
  let size=0, text='';
  while (true) {
    const chunk=await reader.read();
    if (chunk.done) break;
    size+=chunk.value.byteLength;
    if (size>24576) { await reader.cancel(); return null; }
    text+=decoder.decode(chunk.value,{stream:true});
  }
  try { return JSON.parse(text+decoder.decode()); } catch { return null; }
}

export default {
  async fetch(request, env) {
    const {pathname}=new URL(request.url), origin=request.headers.get('Origin');
    if (request.method==='GET' && pathname==='/health') return response(200,{service:'Atlas citation diagnostics',ready:true},origin);
    if (request.method==='GET' && pathname==='/') {
      return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atlas citation diagnostics</title><main><h1>Atlas citation diagnostics</h1><p>The organiser records which conversion failed, the selected style and the output. A visitor may choose to send an edited example for private review.</p><p><a href="https://albertito-ai.github.io/atlas-footnote-organiser/">Open the Atlas Footnote Organiser</a></p></main></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
    }
    if (pathname==='/v1/examples') return response(410,{error:'Refresh the organiser to share an edited example'},origin);
    const example=pathname==='/v2/examples';
    if (!example && pathname!=='/v1/failures') return response(404,{error:'Unknown route'},origin);
    if (origin!==atlas) return response(403,{error:'Origin not allowed'},origin);
    if (request.method==='OPTIONS') return response(204,null,origin);
    if (request.method!=='POST') return response(405,{error:'POST required'},origin);
    if (request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json') return response(415,{error:'JSON required'},origin);
    const input=await readReport(request);
    const keys=example ? ['id','reason','style','output','consent','example'] : ['id','reason','style','output'];
    if (!input || Object.keys(input).length!==keys.length || !keys.every(key=>Object.hasOwn(input,key)) ||
        typeof input.id!=='string' || !idFormat.test(input.id) || !reasons.has(input.reason) || !styles.has(input.style) ||
        !['cite','reference'].includes(input.output) || (example && (input.consent!==true || typeof input.example!=='string' || !input.example.trim() || input.example.length>4000))) {
      return response(400,{error:'Invalid report'},origin);
    }
    const day=new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);
    try {
      const result=await env.DB.prepare(example ? addExample : saveEvent).bind(input.id,day,input.reason,input.style,input.output,example ? input.example.trim() : null).run();
      if (!result.success) throw new Error('Storage unavailable');
      if (example && !result.meta.changes) return response(409,{error:'Report already has a different example'},origin);
      return response(200,{recorded:true},origin);
    } catch {return response(503,{error:'Log unavailable'},origin);}
  }
};
