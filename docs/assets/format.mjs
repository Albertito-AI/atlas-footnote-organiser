import { CSL } from './vendor/engine.mjs';
import {invalidDate,pendingJournalNumbers,sourceJurisdiction as jurisdiction} from './records.mjs';
import {validSingaporeCaseId} from './parse-text.mjs';
import {parenthesisMode,explanatoryPhrase,namedRecommendation} from './parentheses.mjs';
export {jurisdiction};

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
function para(value) {
  const bare=String(value).replace(/\[(\d+[a-z]?)\]/giu,'$1');
  if (!/^\d+[a-z]?(?:\s*(?:,|[-–])\s*\d+[a-z]?)*$/iu.test(bare)) return '';
  return bare.replace(/\s*[-–]\s*/gu,'–').replace(/\s*,\s*/gu,', ').replace(/\d+[a-z]?/giu,n=>'['+n+']');
}
function modelReport(item) {
  return [item.volume,item['container-title'],item.page].filter(Boolean).join(' ');
}
// AGLC4 rules 1.10.1 and 3.1.5. Keep hyphens inside identifiers such
// as 20-110. Only abbreviate the endpoint of a plain numeric span.
function aglcSections(input) {
  const raw=String(input).trim().replace(/\s+/gu,' ');
  const prefix=/^(ss?\.?|sections?|§§?)\s*(?=\d)/iu.exec(raw);
  const value=prefix ? raw.slice(prefix[0].length) : raw;
  const parts=value.replace(/\s+to\s+|\s+-\s+|\s*–\s*|(?<=\))-(?=\(|\d)/giu,'–')
    .split(/,\s*(?:and\s+)?|\s+and\s+/iu).map(s=>s.trim());
  let parent,previous=[];
  for (const [i,part] of parts.entries()) {
    const ends=part.split('–');
    if (ends.length>2) return null;
    if (ends.length===2 && ends[0].includes('.') && /^\d+$/u.test(ends[1])) return null;
    for (const [j,end] of ends.entries()) {
      if (/^\d[a-z\d]*(?:[.-]\d[a-z\d]*)*(?:\([a-z\d]+\))*$/iu.test(end)) {
        const current=end.match(/^([^()]+)\(/u)?.[1];
        const levels=end.match(/\([a-z\d]+\)/giu) || [];
        if (current && current===parent) {
          // Repeated section and subsection numbers are implicit in a series.
          let k=0;
          while (k+1<Math.min(levels.length,previous.length) && levels[k]===previous[k]) k++;
          ends[j]=levels.slice(k).join('');
        }
        parent=current;
        previous=levels;
      } else {
        if (!parent || !/^(?:\([a-z\d]+\))+$/iu.test(end)) return null;
        previous=[];
      }
    }
    parts[i]=ends.join('–');
    if (ends.length!==2) continue;
    const [first,last]=ends;
    if (first.length!==last.length || first>=last || !ends.every(s=>/^[1-9]\d*$/u.test(s))) continue;
    const keep=/1\d$/u.test(last) ? 2 : 1;
    let cut=0;
    while (cut<last.length-keep && first[cut]===last[cut]) cut++;
    parts[i]=first+'–'+last.slice(cut);
  }
  const plural=/^(?:ss\.?|sections|§§)$/iu.test(prefix?.[1] || '');
  return {value:parts.join(', '),multiple:parts.length>1 || parts[0].includes('–') || plural};
}
function sectionParts(input, country) {
  const raw=String(input).trim();
  const prefix=/^(§§?|ss?\.?|sections?)\s*(?=\d)/iu.exec(raw);
  const value=prefix ? raw.slice(prefix[0].length) : raw;
  const sections=value.split(/,\s*(?:and\s+)?|\s+(?:and|to)\s+/iu);
  // Some Acts use hierarchical numbers (Victoria's s 3.2.1). Each dot or
  // internal hyphen belongs to the identifier, independently of its label.
  const base=String.raw`\d+[a-z\d]*(?:[.–-]\d+[a-z\d]*)*`;
  const provision=base+String.raw`(?:\([a-z\d]+\))*`;
  const id=new RegExp('^'+provision+String.raw`(?:\s*[-–]\s*(?:\([a-z\d]+\))+)?$`,'iu');
  const span=new RegExp('^'+provision+String.raw`\s*[-–]\s*`+provision+'$','iu');
  if (sections.some(part=>!id.test(part.trim()) && !span.test(part.trim()))) return null;
  const statedPlural=/^(?:§§|ss\.?|sections)$/iu.test(prefix?.[1] || '');
  const bare=value.replace(/\s+/gu,'');
  const distinct = country==='us'
    ? /^\d+[–-]\d+$/u.test(bare) || /^\d+[a-z\d-]*(?:\([a-z\d]+\))+[–-]\d/iu.test(bare) || /^\d+[a-z\d-]*–\d+[a-z\d]*-/iu.test(bare)
    : country==='au' ? /–|\s-\s/u.test(value) : /[–-]\s*\d/u.test(value);
  const multiple=sections.length>1 || statedPlural || (!prefix && distinct);
  return {value,multiple};
}
function bluebookPages(value) {
  return String(value).replace(/(\d+)[–-](\d+)/gu,(_,from,to)=>{
    let cut=0;
    if (from.length===to.length) while(cut<to.length-2 && from[cut]===to[cut]) cut++;
    return from+'–'+to.slice(cut);
  });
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
      const act = date && !/\b\d{4}\b/u.test(title) ? title + ' ' + date : title;
      const region = item.atlas?.region;
      if (country==='au' && !region) return unsupported;
      const regionText = region ? ' ('+escapeText(region)+')' : '';
      if (locator && label!=='section') return unsupported;
      const sections=locator && (aglc ? aglcSections(locator) : sectionParts(locator,country));
      if (locator && !sections) return unsupported;
      const australian=country==='au';
      const pin = locator ? (australian ? ' ' : ', ') + (sections.multiple ? 'ss ' : 's ') + escapeText(sections.value) : '';
      return {html:finishNote((australian ? '<i>'+act+'</i>' : act) + regionText + pin)};
    }
    if (bluebook && country==='us' && /^U\.?\s*S\.?\s*C\.?$/i.test(item['container-title'] || '') && item.volume && item.number) {
      if (locator && label!=='section') return unsupported;
      const section=sectionParts(item.number,'us');
      if (!section) return unsupported;
      const sub=locator && locator!==item.number && locator!==section.value ? locator : '';
      if (sub && (section.multiple || !/^(?:\([\da-zA-Z]+\))+$/u.test(sub))) return unsupported;
      return {html:finishNote(escapeText(item.volume)+' U.S.C. '+(section.multiple?'§§ ':'§ ')+escapeText(section.value+sub)+(date ? ' ('+date+')' : ''))};
    }
    return unsupported;
  }
  const reporter = item['container-title'];
  const court = item.atlas?.court || item.authority || '';
  if (country === 'sg' && oscola) {
    const report = item.atlas?.fullReport, neutral = item.atlas?.neutral;
    if ((!report && !neutral) || (report && !validSingaporeCaseId(report, true)) || (neutral && !validSingaporeCaseId(neutral, false))) return unsupported;
    const pinpoint = label === 'paragraph' && para(locator);
    if (locator && !pinpoint) return unsupported;
    const caption = title.replace(/\bv\.(?=\s)/gu, 'v');
    return {html:finishNote('<i>'+caption+'</i> '+escapeText(report || neutral)+(locator ? ', at '+pinpoint : ''))};
  }
  if (country === 'us' && (bluebook || oscola)) {
    if (!item.volume || !reporter || !item.page || !date || (locator && label!=='page')) return unsupported;
    const usReports = /^U\.?\s*S\.?$/.test(reporter);
    if (!usReports && !court) return unsupported;
    const courtName = usReports ? '' : (oscola ? court.replaceAll('.','') : court) + ' ';
    const report = [item.volume,usReports?'U.S.':reporter,item.page].join(' ');
    const pinpoint = locator ? ', '+(bluebook?escapeText(bluebookPages(locator)):loc) : '';
    if (bluebook) return {html:finishNote(title+', '+escapeText(report)+pinpoint+' ('+escapeText(courtName)+date+')')};
    return {html:finishNote('<i>'+title.replaceAll('.','')+'</i> '+escapeText(report.replaceAll('.',''))+pinpoint+' ('+escapeText(courtName)+date+')')};
  }
  if ((country==='uk' && oscola) || (country==='au' && (aglc || oscola))) {
    const neutral = item.atlas?.neutral || '';
    const report = item.atlas?.fullReport ?? (item.volume && reporter && item.page ? modelReport(item) : '');
    if (!neutral && !report) return unsupported;
    const embeddedCourt=/\(([^()]+)\)\s*$/u.exec(report)?.[1];
    const ukCourt=/^(?:HL|SC|UKSC|PC|JCPC|CA|HC|KB|QB|KBD|QBD|Ch(?: D)?|Fam|DC|UKHL|EWCA (?:Civ|Crim))$/u;
    if (country==='uk' && (embeddedCourt && !ukCourt.test(embeddedCourt) || !neutral && !embeddedCourt && !ukCourt.test(court))) return unsupported;
    if (locator && !['page','paragraph'].includes(label)) return unsupported;
    const australian=country==='au';
    if (australian && locator && ((report && label!=='page') || (!report && label!=='paragraph'))) return unsupported;
    if (country==='uk' && !report && locator && label==='page') return unsupported;
    let ref = australian ? report || neutral : [neutral,report].filter(Boolean).join(', ');
    if (!neutral && !australian && court && !embeddedCourt) ref += ' ('+court+')';
    const pinpoint=label==='paragraph' ? para(locator) : loc;
    if (locator && !pinpoint) return unsupported;
    const pin = !locator ? '' : (australian ? ', ' : ' ') + pinpoint;
    const caption=australian ? title.replace(/^(?:The Queen|The King) v\b/u,'R v') : title;
    return {html:finishNote('<i>'+caption+'</i> '+escapeText(ref)+pin)};
  }
  return unsupported;
}

export function renderCitation({style, xml, locales, item, locale='', output='cite', locator='', label='page', paperNumber=1, recommendations=false, explanation=''}) {
  if (!item?.title?.trim()) return {message:'noSource'};
  if (invalidDate(item)) return {message:'invalidData'};
  if (style.mode==='numeric' && (!Number.isSafeInteger(Number(paperNumber)) || Number(paperNumber)<1 || Number(paperNumber)>99999)) return {message:'invalidData'};
  const legal = nativeLegal(item,style,locator,label,output);
  const mode=(recommendations || explanation) && parenthesisMode(style,item,output);
  if (legal) {
    if (!legal.html || mode!=='legal') return legal;
    const phrase=explanatoryPhrase(explanation);
    if (phrase===null) return {message:'invalidPhrase'};
    if (phrase) legal.html=legal.html.replace(/\.$/u,'')+' ('+escapeText(phrase)+').';
    if (recommendations) legal.recommendation={mode};
    return legal;
  }
  if (output==='reference' && style.id==='bluebook-law-review') return {message:'noBib'};
  if ((output==='reference' || style.mode==='note') && pendingJournalNumbers(item)) return {message:'chooseNumbering'};
  const record = {...structuredClone(item), id:'source'};
  // CSL assumes English title case without a source language. Preserve the
  // printed case of predominantly non-Latin titles without guessing a language.
  if (!record.language) {
    const letters=record.title.match(/\p{L}/gu) || [];
    if (letters.filter(ch=>/\p{Script=Latin}/u.test(ch)).length < letters.length/2) record.language='und';
  }
  if (style.id==='apa') {
    if (item.atlas?.sentenceTitle?.trim()) record.title=item.atlas.sentenceTitle.trim();
    if (record.type==='webpage' && record.author?.length===1 && record.author[0].literal &&
        record.author[0].literal.normalize('NFC')===record['container-title']?.normalize('NFC')) delete record['container-title'];
  }
  if (style.id.startsWith('chicago-')) {
    if (label==='page') locator=locator.replace(/(?<=\d)–(?=\d)/gu,'-');
    if (record.page) record.page=record.page.replace(/(?<=\d)–(?=\d)/gu,'-');
  }
  if (style.id==='harvard-university-of-leeds') {
    if (record.type==='article-journal' && record.number && !record.page) {
      const articleLabel = !locale || /^en\b/u.test(locale)
        ? '<text variable="number" prefix="article no: " suffix=" [no pagination]"/>'
        : '<group delimiter=" "><text term="article-locator"/><text variable="number"/></group>';
      xml=xml.replaceAll('<text macro="page"/>',articleLabel);
    }
    if (label==='page' && /^[ivxlcdm]+(?:\s*[-–,]\s*[ivxlcdm]+)*$/iu.test(locator.trim()))
      xml=xml.replace('<text macro="locator-with-label"/>','<text variable="locator"/>');
    if (record.type==='chapter') xml=xml.replace(/<names variable="editor" delimiter=", " suffix="\.">[\s\S]*?<\/names>/u,
      group=>group.replace('initialize-with=". "','initialize-with="."').replace('prefix=", "','prefix=" "'));
  }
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
  // GB/T 7714—2025 §9.2.1.3 places a cited page outside the brackets on the same superscript line.
  if (style.id==='china-national-standard-gb-t-7714-2025-numeric' && output==='cite' && label==='page' && locator.trim())
    html=html.replace('</sup>',()=>escapeText(locator.trim())+'</sup>');
  const result={html};
  if (mode && recommendations) {
    result.recommendation={mode};
    if (mode==='standard') {
      const preview=withLocator=>{
        const ci=withLocator ? {...citationItem} : {id:'source'};
        ci['suppress-author']=true;
        return engine.previewCitationCluster({citationID:'named',citationItems:[ci],properties:{noteIndex:0}},[],[],'html');
      };
      Object.assign(result.recommendation,namedRecommendation(style,item,locator.trim(),preview));
    }
  }
  return result;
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
