import { CSL } from './vendor/engine.mjs';

export function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
}
function finishNote(html) {
  return /[.!?](?:(?:<\/[^>]+>)|\s)*$/.test(html) ? html : html + '.';
}
function markerNumber(html, number) {
  // Only the label at the start of the cluster or bibliography row is renumbered.
  return html.replace(/^((?:\s|<[^>]+>|[[\(])*)1\b/u, (_, prefix) => prefix + number);
}
export function jurisdiction(item) {
  const v = (item.atlas?.jurisdiction ?? item.jurisdiction ?? '').toLowerCase().split(/[:;]/)[0];
  return ({gb:'uk', uk:'uk', us:'us', au:'au'})[v] || '';
}
function para(value) {
  return String(value).replace(/\[(\w+)\]/g,'$1').split(/(\s*[,–-]\s*)/).map((part,index)=>{
    if (index % 2) return part.includes(',') ? ', ' : '–';
    return '[' + escapeText(part.trim()) + ']';
  }).join('');
}
function modelReport(item) {
  return [item.volume,item['container-title'],item.page].filter(Boolean).join(' ');
}
function nativeLegal(item, style, locator, label, output) {
  if (!['legal_case','legislation'].includes(item.type)) return null;
  const country = jurisdiction(item);
  const oscola = style.id.startsWith('oscola');
  const aglc = style.id === 'australian-guide-to-legal-citation';
  const bluebook = style.id === 'bluebook-law-review';
  const date = item.issued?.['date-parts']?.[0]?.[0];
  const title = escapeText(item.title);
  const loc = escapeText(locator);
  const unsupported = {message:'manualLegal'};
  if (!oscola && !aglc && !bluebook) {
    // These presets have usable US case rules. Generic layouts can omit the reporter or neutral citation.
    if (country==='us' && item.type==='legal_case' && ['apa','chicago-notes-bibliography','chicago-author-date','modern-language-association'].includes(style.id) && item.volume && item['container-title'] && item.page && date) return null;
    return unsupported;
  }
  if (output==='reference') {
    if (!aglc) return {message:bluebook ? 'noBib' : 'manualLegal'};
    const full = nativeLegal(item,style,'','page','cite');
    return full.html ? {html:full.html.replace(/\.$/,'')} : full;
  }
  if (item.type==='legislation') {
    if (country==='uk' && oscola || country==='au' && (aglc || oscola)) {
      if (!date && !/\b\d{4}\b/.test(title)) return unsupported;
      const act = date && !title.includes(String(date)) ? title + ' ' + date : title;
      const region = item.atlas?.region;
      if (country==='au' && !region) return unsupported;
      const regionText = region ? ' ('+escapeText(region)+')' : '';
      if (locator && label!=='section') return unsupported;
      const multiple = /[,–-]/.test(locator);
      const pin = locator ? (aglc ? ' ' : ', ') + (multiple ? 'ss ' : 's ') + loc : '';
      return {html:finishNote((aglc ? '<i>'+act+'</i>' : act) + regionText + pin)};
    }
    if (bluebook && country==='us' && /^U\.?\s*S\.?\s*C\.?$/i.test(item['container-title'] || '') && item.volume && item.number) {
      if (locator && label!=='section') return unsupported;
      const section = item.number + (locator && /^\(/.test(locator) ? locator : '');
      if (locator && !locator.startsWith('(') && locator!==item.number) return unsupported;
      return {html:finishNote(escapeText(item.volume)+' U.S.C. § '+escapeText(section)+(date ? ' ('+date+')' : ''))};
    }
    return unsupported;
  }
  const reporter = item['container-title'];
  const court = item.atlas?.court || item.authority || '';
  if (country === 'us' && (bluebook || oscola)) {
    if (!item.volume || !reporter || !item.page || !date || (locator && label!=='page')) return unsupported;
    const usReports = /^U\.?\s*S\.?$/.test(reporter);
    if (!usReports && !court) return unsupported;
    const courtName = usReports ? '' : (oscola ? court.replaceAll('.','') : court) + ' ';
    const report = modelReport(item);
    const pinpoint = locator ? ', '+loc : '';
    if (bluebook) return {html:finishNote(title+', '+escapeText(report)+pinpoint+' ('+escapeText(courtName)+date+')')};
    return {html:finishNote('<i>'+title.replaceAll('.','')+'</i> '+escapeText(report.replaceAll('.',''))+pinpoint+' ('+escapeText(courtName)+date+')')};
  }
  if ((country==='uk' && oscola) || (country==='au' && (aglc || oscola))) {
    const neutral = item.atlas?.neutral || '';
    const report = item.atlas?.fullReport ?? (item.volume && reporter && item.page ? modelReport(item) : '');
    if (!neutral && !report) return unsupported;
    if (!neutral && country==='uk' && !court && !/\([^()]+\)\s*$/.test(report)) return unsupported;
    if (locator && !['page','paragraph'].includes(label)) return unsupported;
    if (aglc && locator && ((report && label!=='page') || (!report && label!=='paragraph'))) return unsupported;
    let ref = (aglc ? report || neutral : [neutral,report].filter(Boolean).join(', '));
    if (!neutral && oscola && court && !/\([^()]+\)\s*$/.test(ref)) ref += ' ('+court+')';
    const pin = !locator ? '' : (aglc ? ', ' : ' ') + (label==='paragraph' ? para(locator) : loc);
    return {html:finishNote('<i>'+title+'</i> '+escapeText(ref)+pin)};
  }
  return unsupported;
}

export function renderCitation({style, xml, locales, item, locale='', output='cite', locator='', label='page', paperNumber=1}) {
  if (!item?.title?.trim()) return {message:'noSource'};
  if (style.mode==='numeric' && (!Number.isSafeInteger(Number(paperNumber)) || Number(paperNumber)<1 || Number(paperNumber)>99999)) return {message:'invalidData'};
  const legal = nativeLegal(item,style,locator,label,output);
  if (legal) return legal;
  if (output==='reference' && style.id==='bluebook-law-review') return {message:'noBib'};
  const record = {...structuredClone(item), id:'source'};
  if (style.id==='apa' && item.atlas?.sentenceTitle?.trim()) record.title=item.atlas.sentenceTitle.trim();
  delete record.atlas;
  const baseMap = Object.fromEntries(Object.keys(locales).map(tag=>[tag.split('-')[0],tag]));
  const exact = t=> locales[t] || locales[t==='en' ? 'en-US' : t==='zh' ? 'zh-CN' : baseMap[t?.split('-')[0]]];
  const engine = new CSL.Engine({
    retrieveLocale:t => exact(t) || locales['en-US'],
    retrieveItem:() => record
  }, xml, locale || undefined, !!locale);
  engine.setOutputFormat('html');
  engine.updateItems(['source']);
  const citationItem = {id:'source'};
  if (locator.trim()) Object.assign(citationItem,{locator:locator.trim(),label});
  const cluster = engine.processCitationCluster({
    citationID:'single', citationItems:[citationItem], properties:{noteIndex:style.mode==='note' ? 1 : 0}
  },[],[]);
  let html;
  if (output === 'reference') {
    const bib = engine.makeBibliography();
    if (!bib || !bib[1]?.[0]) return {message:'noBib'};
    html = bib[1][0].trim();
  } else {
    html = cluster[1]?.[0]?.[1]?.trim();
    if (style.mode==='note' && html) html = finishNote(html);
  }
  if (!html || /\[NO_PRINTED_FORM\]|CSL STYLE ERROR/i.test(html)) return {message:'formatError'};
  if (style.mode==='numeric') html = markerNumber(html, String(paperNumber));
  return {html};
}

export function safeFragment(html, doc = document) {
  const template = doc.createElement('template');
  template.innerHTML = html;
  const allowed = new Set(['i','em','b','strong','u','sup','sub','span','div','a','br']);
  const skip = new Set(['script','style','iframe','img','object','svg','math','template']);
  function rebuild(n) {
    if (n.nodeType===3) return doc.createTextNode(n.nodeValue);
    const fragment = doc.createDocumentFragment();
    if (n.nodeType!==1) return fragment;
    const tag = n.localName;
    if (skip.has(tag)) return fragment;
    const dest = allowed.has(tag) ? doc.createElement(tag) : fragment;
    if (dest.nodeType===1) {
      if (tag==='a' && /^https?:\/\//i.test(n.getAttribute('href') || '')) {
        dest.setAttribute('href', n.getAttribute('href'));
        dest.setAttribute('rel','noreferrer noopener');
      }
      for (const name of ['csl-entry','csl-left-margin','csl-right-inline','csl-block','csl-indent']) {
        if (n.classList.contains(name)) dest.classList.add(name);
      }
      for (const [prop, values] of Object.entries({'font-variant':['small-caps','normal'],'font-style':['italic','normal','oblique'],'font-weight':['bold','normal'],'vertical-align':['super','sub','baseline'],'text-decoration':['underline']})) {
        const v=n.style?.getPropertyValue(prop); if (values.includes(v)) dest.style.setProperty(prop,v);
      }
    }
    for (const child of n.childNodes) dest.append(rebuild(child));
    return dest;
  }
  const result=doc.createDocumentFragment();
  for (const child of template.content.childNodes) result.append(rebuild(child));
  return result;
}
