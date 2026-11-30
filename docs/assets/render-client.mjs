import {renderCitation} from './format.mjs';

// At most one running and one queued job. Typing replaces the queued preview.
let worker, busy, latest, disabled=false, sentLocales=false;
const sentStyles=new Set();
function send(job) {
  busy=job;
  const {xml,locales,...input}=job.input;
  const payload={input};
  if (!sentLocales) {payload.locales=locales;sentLocales=true;}
  if (!sentStyles.has(input.style.id)) {payload.xml=xml;sentStyles.add(input.style.id);}
  worker.postMessage(payload);
}
function finish(result) {
  busy?.resolve(result);busy=null;
  if (latest) {const job=latest;latest=null;send(job);}
}
function fallback() {
  disabled=true;worker?.terminate();
  for (const job of [busy,latest]) {
    if (!job) continue;
    try {job.resolve(renderCitation(job.input));} catch {job.resolve({message:'formatError'});}
  }
  busy=null;latest=null;
}
export function formatAsync(input) {
  if (disabled || typeof Worker==='undefined') return Promise.resolve(renderCitation(input));
  if (!worker) {
    try {
      const packaged=globalThis.document?.querySelector('script[data-citation-worker]')?.dataset.citationWorker;
      worker=new Worker(packaged || new URL('./worker.mjs',import.meta.url),{type:'module'});
      worker.onmessage=event=>finish(event.data.result);
      worker.onerror=fallback;
    } catch {disabled=true;return Promise.resolve(renderCitation(input));}
  }
  return new Promise(resolve=>{
    const job={input,resolve};
    if (!busy) {send(job);return;}
    latest?.resolve({cancelled:true});latest=job;
  });
}
