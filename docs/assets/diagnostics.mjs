const service='https://alberttansinhon.com/atlas-footnote-organiser/diagnostics/';
const byMessage={
  pasteFirst:'emptyInput', noSource:'missingTitle', singleOnly:'multipleSources', noDoi:'invalidDoi',
  lookupFail:'lookupUnavailable', authorsUnavailable:'lookupUnavailable', authorsNoMatch:'noAuthorMatch',
  publisherConflict:'publisherConflict', manualLegal:'unsupportedFormat', noBib:'unsupportedFormat',
  invalidPhrase:'invalidPhrase', formatError:'formatterUnavailable'
};
export function diagnose(key,{raw='',mode='paste',issue='',numeric=false,paperNumber='1',badDate=false}={}) {
  if (byMessage[key]) return byMessage[key];
  if (key!=='invalidData' && key!=='fixPaste') return '';
  if (issue) return issue;
  const text=raw.trim();
  if (key==='invalidData' && badDate) return 'invalidDate';
  if (key==='invalidData' && numeric && (!Number.isSafeInteger(Number(paperNumber)) || Number(paperNumber)<1 || Number(paperNumber)>99999)) return 'invalidNumber';
  const exported=/^(?:@[\w-]+[\s{(]|TY\s*-|\{\s*"|\[\s*\{)/iu.test(text);
  if (text.length>(exported?100000:12000)) return 'textTooLong';
  if (exported || key==='invalidData' && mode==='paste') return 'invalidExport';
  if (/^(?:id\.|ibid(?:em)?\b|op\.\s*cit\.|supra\b|above\s+n(?:ote)?\b)/iu.test(text) ||
      /^\(?[\p{L}\p{M}][\p{L}\p{M}'’ -]*(?:\s+et\s+al\.)?(?:,|\s)\s*[12]\d{3}[a-z]?\)?[.,]?$/iu.test(text)) return 'shortReference';
  return 'unrecognisedLayout';
}
export function isPublicWorkspace(url) {
  if (url.origin==='https://alberttansinhon.com') return url.pathname==='/atlas-footnote-organiser/formatter/';
  return url.origin==='https://albertito-ai.github.io' && /^\/atlas-footnote-organiser(?:\/|$)/u.test(url.pathname);
}
export async function recordFailure({id,reason,style,output}, example, send=fetch) {
  const shared=typeof example==='string';
  const body={id,reason,style,output};
  if (shared) Object.assign(body,{consent:true,example});
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),9000);
  try {
    const response=await send(service+(shared?'v2/examples':'v1/failures'),{
      method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal
    });
    return response.ok && (await response.json()).recorded===true;
  } catch {return false;} finally {clearTimeout(timer);}
}
