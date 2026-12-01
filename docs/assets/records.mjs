import { Cite } from './vendor/engine.mjs';
import { parseText, unwrapCitationLinks, multipleReferences, doiFromUrl } from './parse-text.mjs';
import { publisherIssues } from './publisher-records.mjs';

const textFields = ['title','title-short','container-title','container-title-short','publisher','publisher-place','volume','issue','page','edition','DOI','URL','language','number','authority','collection-title','collection-number','genre','event-title','ISBN','ISSN','jurisdiction','section','version','medium','original-title','archive','archive_location','note'];
const nameFields = ['author','editor','translator','container-author','collection-editor','original-author','director','recipient'];
const dateFields = ['issued','accessed','original-date','event-date','submitted'];
const cslTypes = new Set(('article article-journal article-magazine article-newspaper bill book broadcast chapter classic collection dataset document entry entry-dictionary entry-encyclopedia event figure graphic hearing interview legal_case legislation manuscript map motion_picture musical_score pamphlet paper-conference patent performance periodical personal_communication post post-weblog regulation report review review-book software song speech standard thesis treaty webpage').split(' '));
const atlasFields = ['sentenceTitle','neutral','fullReport','jurisdiction','court','region','journalNumbering'];
const string = v => (typeof v === 'string' || typeof v === 'number') ? String(v).trim() : '';
export const blank = (type = 'article-journal') => ({type, title:''});
export function pendingJournalNumbers(item) {
  if (item.type!=='article-journal' || item.volume || item.issue) return null;
  const match=/^(\d{1,5})\(([\p{L}\d][\p{L}\d-]{0,11})\)$/u.exec(item.atlas?.journalNumbering || '');
  return match && {volume:match[1],issue:match[2],printed:match[0]};
}
export function sourceJurisdiction(item) {
  const value=string(item.atlas?.jurisdiction ?? item.jurisdiction).toLowerCase().split(/[:;]/u)[0];
  return ({gb:'uk',uk:'uk',us:'us',au:'au',sg:'sg'})[value] || '';
}
function validParts(p) {
  if (!Array.isArray(p) || !p.length || p.length>3 || !p.every(n=>/^-?\d{1,5}$/u.test(String(n)))) return false;
  const [y,m,d]=p.map(Number);
  if (m===undefined) return true;
  if (m<1 || m>12) return false;
  const leap=y%4===0 && (y%100!==0 || y%400===0);
  return d===undefined || d>=1 && d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
export function displayDate(date) {
  const parts=date?.['date-parts'];
  if (!parts?.length) return string(date?.literal || date?.raw);
  const value=parts.map(p=>p.map((n,i)=>i ? String(n).padStart(2,'0') : n).join('-')).join('/');
  return (date.circa ? 'c. ' : '') + value + (date.season ? ' [season '+date.season+']' : '');
}
export function fromDate(value) {
  const v = string(value);
  if (!v) return undefined;
  const m=/^(c\.\s*)?(-?\d{1,5}(?:-\d{2}){0,2}(?:\/-?\d{1,5}(?:-\d{2}){0,2})?)(?:\s+\[season ([^\]\n]+)\])?$/u.exec(v);
  if (!m) return {literal:v};
  const parts=m[2].split('/').map(end=>/^(-?\d+)(?:-(\d{2})(?:-(\d{2}))?)?$/u.exec(end).slice(1).filter(Boolean).map(Number));
  if (!parts.every(validParts)) return {literal:v};
  return {'date-parts':parts,...(m[1]?{circa:true}:{}),...(m[3]?{season:/^[1-4]$/u.test(m[3])?Number(m[3]):m[3]}:{})};
}
export function invalidDate(item) {
  return dateFields.some(key=>{
    const d=item[key];
    if (!d) return false;
    if (d['date-parts']) return !d['date-parts'].length || d['date-parts'].length>2 || !d['date-parts'].every(validParts);
    return /^(?:c\.\s*)?-?\d{1,5}-\d+(?:-\d+)?(?:\/.*)?(?: \[season \d+\])?$/u.test(d.literal || '');
  });
}
export function nameLines(names = []) {
  return names.map(n => n.literal ? '{' + n.literal + '}' : [
    [n['non-dropping-particle'], n.family].filter(Boolean).join(' '),
    [n.given,n['dropping-particle']].filter(Boolean).join(' '), n.suffix
  ].filter(Boolean).join(', ')).join('\n');
}
export function readNames(lines) {
  return lines.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(s=>{
    if (s.startsWith('{') && s.endsWith('}')) return {literal:s.slice(1,-1).trim()};
    const [family, given, ...suffix] = s.split(',').map(p=>p.trim());
    if (!given) return {literal:s};
    return {family,given,...(suffix.length ? {suffix:suffix.join(', ')} : {})};
  });
}
function recordProblem(reason) {
  return Object.assign(new Error('invalidData'),{reason});
}
export function normalise(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record) || !cslTypes.has(record.type)) throw recordProblem('missingType');
  const item = {type:record.type};
  for (const key of textFields) {
    const source = Array.isArray(record[key]) ? record[key].join(', ') : record[key];
    if (string(source)) item[key] = string(source);
  }
  if (item.type === 'article-journal' && !item.number && string(record['article-number'])) item.number = string(record['article-number']);
  for (const key of nameFields) {
    if (!Array.isArray(record[key])) continue;
    const allowed = ['family','given','literal','suffix','non-dropping-particle','dropping-particle'];
    item[key] = record[key].filter(x=>x && typeof x === 'object').map(n =>
      ({...Object.fromEntries(allowed.filter(k=>string(n[k])).map(k=>[k,string(n[k])])),
        ...Object.fromEntries(['comma-suffix','static-ordering','parse-names'].filter(k=>typeof n[k]==='boolean').map(k=>[k,n[k]]))})
    ).filter(n=>n.family || n.literal || n.given);
  }
  for (const key of dateFields) {
    const d = record[key]; if (!d) continue;
    const parts = d['date-parts'];
    if (parts!==undefined) {
      if (!Array.isArray(parts) || !parts.length || parts.length>2 || !parts.every(validParts)) throw recordProblem('invalidDate');
      item[key] = {'date-parts':parts.map(p=>p.map(Number))};
      if (d.season) {
        if (!string(d.season)) throw recordProblem('invalidDate');
        item[key].season = /^[1-4]$/u.test(String(d.season)) ? Number(d.season) : string(d.season);
      }
      if ([true,1,'1','true'].includes(d.circa)) item[key].circa = true;
    } else if (string(d.literal || d.raw || d)) item[key] = fromDate(d.literal || d.raw || d);
  }
  if (record.atlas) item.atlas = Object.fromEntries(atlasFields.filter(k=>string(record.atlas[k])).map(k=>[k,string(record.atlas[k])]));
  if (!item.title) throw recordProblem('missingTitle');
  if (invalidDate(item)) throw recordProblem('invalidDate');
  return item;
}
// BibTeX's outer field braces are already removed by the file parser. Braces
// around a whole contributor still distinguish a literal name from a surname.
function bibNames(value) {
  const raw=String(value);
  const names=[];
  let depth=0, start=0;
  for (let i=0;i<raw.length;i++) {
    if (raw[i]==='\\') { i++; continue; }
    if (raw[i]==='{') depth++;
    if (raw[i]==='}') depth--;
    if (depth===0 && /\s/u.test(raw[i])) {
      const delimiter=/^\s+and\s+/iu.exec(raw.slice(i));
      if (delimiter) { names.push(raw.slice(start,i).trim()); i+=delimiter[0].length-1; start=i+1; }
    }
  }
  return [...names, raw.slice(start).trim()];
}
function parseBib(raw) {
  const entries=new Cite(raw,{forceType:'@bibtex/text',target:'@bibtex/entries+list'}).data;
  if (entries.length!==1) throw new Error('singleOnly');
  const [record]=new Cite(entries,{forceType:'@bibtex/entries+list'}).data;
  if (record.type === 'article-journal' && entries[0].properties.eid) record.number = entries[0].properties.eid;
  for (const key of nameFields) {
    const value=entries[0].properties[key];
    if (!value || !record[key]) continue;
    const tokens=bibNames(value);
    if (tokens.at(-1)==='others') return null;
    if (tokens.length!==record[key].length) continue;
    record[key]=record[key].map((n,i)=>tokens[i].startsWith('{') && tokens[i].endsWith('}') && n.family && !n.given ? {literal:n.family} : n);
  }
  return {item:normalise(record)};
}
function risAuthors(source) {
  if (!/^A1\s+-/mu.test(source) || !/^AU\s+-/mu.test(source)) return source;
  // Some exporters mirror an entire list under two aliases. Keep genuine
  // repeated names within either list and the first-seen order across both.
  const counts=new Map();
  return source.split(/\r?\n/u).filter(line=>{
    const m=/^(A1|AU)\s*-\s*(.+)$/u.exec(line);
    if (!m) return true;
    const key=m[2].trim(), seen=counts.get(key) || {A1:0,AU:0};
    seen[m[1]]++; counts.set(key,seen);
    return seen[m[1]]>seen[m[1]==='A1'?'AU':'A1'];
  }).map(line=>line.replace(/^A1(?=\s+-)/u,'AU')).join('\n');
}
export function parseInput(raw) {
  const s=raw.trim(); if (!s || s.length>100000) throw new Error('invalidData');
  if (/^\[\s*(?:\{|\]|"|null\b|true\b|false\b)|^\{/.test(s)) {
    let data;
    try { data = JSON.parse(s); } catch { throw new Error('invalidData'); }
    if (Array.isArray(data)) { if (data.length!==1) throw new Error('singleOnly'); [data]=data; }
    return {item:normalise(data)};
  }
  if (/^@\w+\s*[{(]/i.test(s) || /^TY\s*- /m.test(s)) {
    if (/^@/u.test(s)) return parseBib(s);
    const records = new Cite(risAuthors(s), {forceType:'@ris/file'}).data;
    if (records.length!==1) throw new Error('singleOnly');
    return {item:normalise(records[0])};
  }
  const result = parseText(s);
  if (!result) {
    if (s.length <= 12000 && multipleReferences(s)) throw new Error('singleOnly');
    return null;
  }
  const item=normalise(result.item);
  return {...result,item,...publisherMatch(item)};
}
export function cleanDoi(input) {
  const raw=String(input).trim();
  const unwrapped=raw.startsWith('[') ? unwrapCitationLinks(raw) : raw;
  if (/^https?:/iu.test(unwrapped)) return doiFromUrl(unwrapped);
  const value=unwrapped.replace(/^doi:\s*/i,'');
  return /^10\.\d{4,9}\/[^\s<>"]+$/i.test(value) ? value : '';
}
// Registries sometimes return their deposit type in a negotiated CSL response.
// Map only types with an established bibliographic equivalent. Keep normal
// CSL input strict and leave unrecognised registry types for manual review.
const registryTypes=new Map(Object.entries({
  'journal-article':'article-journal', 'book-chapter':'chapter', 'book-section':'chapter',
  'book-part':'chapter', 'reference-entry':'entry', 'proceedings-article':'paper-conference',
  'monograph':'book', 'edited-book':'book', 'reference-book':'book', 'dissertation':'thesis'
}));
function doiRecord(data) {
  const preprint=data?.type==='posted-content' && data.subtype==='preprint';
  const record={...data,type:preprint ? 'article' : registryTypes.get(data?.type) || data?.type};
  record['container-title-short'] ||= data['short-container-title'];
  if (record.type==='article-journal' && (string(record.volume) || string(record.issue))) {
    // Crossref "issued" can be the online-first date even after an article
    // has been assigned to a later issue. Cite the dated version we display.
    const issue=record['journal-issue'];
    const sameIssue=string(record.issue) && string(issue?.issue)===string(record.issue);
    const dates=[record['published-print'], ...(sameIssue ? [issue['published-print'],issue['published-online']] : [])];
    const dated=dates.find(d=>d?.['date-parts']?.length===1 && validParts(d['date-parts'][0]));
    if (dated) record.issued=dated;
  }
  for (const key of nameFields) {
    if (Array.isArray(record[key])) record[key]=record[key].map(n=>n?.name && !n.family && !n.literal ? {literal:n.name} : n);
  }
  return normalise(record);
}
export async function lookupDoi(input, signal) {
  const doi = cleanDoi(input); if (!doi) throw new Error('noDoi');
  const path = doi.split('/').map(encodeURIComponent).join('/');
  const urls = ['https://doi.org/'+path, 'https://api.crossref.org/works/'+path+'/transform/application/vnd.citationstyles.csl+json'];
  for (const url of urls) {
    if (signal?.aborted) throw new Error('lookupFail');
    try {
      const response = await fetch(url, {
        headers:{Accept:'application/vnd.citationstyles.csl+json'}, credentials:'omit', referrerPolicy:'no-referrer', signal
      });
      if (!response.ok) continue;
      const item = doiRecord(await response.json());
      if (item.DOI && item.DOI.toLowerCase()!==doi.toLowerCase()) continue;
      item.DOI ||= doi;
      return item;
    } catch { if (signal?.aborted) break; }
  }
  throw new Error('lookupFail');
}

const words = value=>(string(value).normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\d]+/gu) || []).join(' ');
function sameContributor(known, found) {
  if (!found) return false;
  if (known.literal) return words(known.literal)===words(found.literal);
  const surname = name=>words([name['non-dropping-particle'],name.family].filter(Boolean).join(' '));
  if (!known.family || surname(known)!==surname(found)) return false;
  if (!known.given) return true;
  const offered=words(found.given).split(' ');
  return words(known.given).split(' ').every((part,i)=>{
    const other=offered[i];
    return part===other || other && Math.min(part.length,other.length)===1 && part[0]===other[0];
  });
}
function pageRange(value) {
  const pages=string(value).toLowerCase().replace(/\s+/gu,'').replace(/[–—]/gu,'-');
  return pages.replace(/^(\d+)-(\d+)$/u, (_,start,end)=>start+'-'+start.slice(0,Math.max(0,start.length-end.length))+end);
}
function publicationTitle(value) {
  // PDF and search exports can insert spaces between Thai words. Ignore these
  // only for matching. Display the publisher's spelling in the matching script.
  return words(value.replace(/(?<=\p{Script_Extensions=Thai})\s+(?=\p{Script_Extensions=Thai})/gu,''));
}
export function publisherMatch(item,abbreviated=false) {
  if (item.type!=='article-journal' || !item.author?.length) return null;
  const title=publicationTitle(item.title), journal=words(item['container-title']);
  const candidates=[];
  for (const issue of publisherIssues) {
    if (words(issue.journal)!==journal || issue.year!==item.issued?.['date-parts']?.[0]?.[0]) continue;
    for (const article of issue.articles) {
      const matched=article.titles.find(value=>publicationTitle(value)===title);
      if (matched) candidates.push({issue,article,title:matched});
    }
  }
  if (candidates.length!==1) return null;
  const {issue,article,title:publishedTitle}=candidates[0];
  const conflict={item,message:'publisherConflict',publisherUrl:article.URL};
  const pair=pendingJournalNumbers(item);
  if (pair && !(pair.volume===issue.volume && pair.issue===issue.issue) &&
      !(pair.printed===issue.issue && !issue.volume)) return conflict;
  if (item.volume && item.volume!==issue.volume || item.issue && words(item.issue)!==words(issue.issue) ||
      item.DOI && article.DOI && item.DOI.toLowerCase()!==article.DOI.toLowerCase()) return conflict;
  const pages=pageRange(item.page), publishedPages=pageRange(article.page);
  if (pages && pages!==publishedPages && pages!==publishedPages.split('-')[0]) return conflict;
  // Restore omitted contributors only when the supplied names still identify
  // the first author and appear in the publisher's order.
  if (!sameContributor(item.author[0],article.author[0])) return conflict;
  const author=article.author.map(person=>({...person}));
  let index=0;
  for (const supplied of item.author) {
    while (index<author.length && !sameContributor(supplied,author[index])) index++;
    if (index===author.length) return conflict;
    if (supplied.given && supplied.given.length>(author[index].given || '').length) author[index].given=supplied.given;
    index++;
  }
  const restored=author.length>item.author.length;
  if (abbreviated && !restored) return conflict;
  const record={...item,title:publishedTitle,author,'container-title':issue.journal,issue:issue.issue,
    page:article.page,URL:item.URL || article.URL};
  if (issue.volume) record.volume=issue.volume;
  if (article.DOI) record.DOI=article.DOI;
  if (pair) {
    record.atlas={...record.atlas};
    delete record.atlas.journalNumbering;
  }
  return {item:record,publisherUrl:article.URL,message:restored?'publisherAuthors':'publisherMatched'};
}
function sameJournalArticle(source, item, journalNames) {
  if (item.type!=='article-journal' || !cleanDoi(item.DOI) || words(source.title)!==words(item.title) ||
      source.issued['date-parts'][0][0]!==item.issued?.['date-parts']?.[0]?.[0]) return false;
  if (!journalNames.some(name=>words(name)===words(source['container-title']))) return false;
  if (['volume','issue','number'].some(k=>source[k] && words(source[k])!==words(item[k]))) return false;
  const pair=pendingJournalNumbers(source);
  if (pair && !(item.volume===pair.volume && words(item.issue)===words(pair.issue)) &&
      !(!item.volume && words(item.issue)===words(pair.printed))) return false;
  const supplied=pageRange(source.page), registered=pageRange(item.page);
  if (supplied && supplied!==registered && supplied!==registered.split('-')[0]) return false;
  return source.author.every((name,i)=>sameContributor(name,item.author?.[i]));
}
function completeByline(item, source) {
  if (item.author.length<=source.author.length || item.author.some(n=>{
    const identity=words(n.family || n.literal);
    return !identity || ['others','et al','unknown','and others'].includes(identity);
  })) throw new Error('authorsNoMatch');
  return {...item, title:source.title, ...(source.URL && {URL:source.URL}), ...(source.accessed && {accessed:source.accessed})};
}
function waitForRegistry(response,signal) {
  const retry=response.headers.get('Retry-After');
  const delay=retry && !/^\d+$/u.test(retry) ? Date.parse(retry)-Date.now() : Number(retry)*1000;
  if (delay>6000 || signal?.aborted) throw new Error('lookupFail');
  return new Promise((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);reject(new Error('lookupFail'));};
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},Math.max(1500,delay || 0));
    signal?.addEventListener('abort',abort,{once:true});
  });
}
export async function resolveJournalAuthors(source, signal) {
  if (source.DOI) {
    const item=await lookupDoi(source.DOI,signal);
    if (!sameJournalArticle(source,item,[item['container-title'],item['container-title-short']])) throw new Error('authorsNoMatch');
    return completeByline(item,source);
  }
  const params=new URLSearchParams({'query.bibliographic':source.title,rows:'5'});
  const url='https://api.crossref.org/works?'+params;
  const options={headers:{Accept:'application/json'},credentials:'omit',referrerPolicy:'no-referrer',signal};
  let response=await fetch(url,options);
  if ([429,502,503,504].includes(response.status)) {
    await waitForRegistry(response,signal);
    response=await fetch(url,options);
  }
  if (!response.ok) throw new Error('lookupFail');
  const data=await response.json();
  if (!Array.isArray(data?.message?.items)) throw new Error('lookupFail');
  const matches=new Map();
  for (const work of data.message.items) {
    let item;
    try { item=doiRecord(work); } catch { continue; }
    const names=[item['container-title']].concat(work['short-container-title'] || []);
    if (sameJournalArticle(source,item,names)) matches.set(item.DOI.toLowerCase(),item);
  }
  if (matches.size!==1) throw new Error('authorsNoMatch');
  return completeByline(matches.values().next().value,source);
}
export function fieldValue(item,key) {
  if (key==='atlas.jurisdiction') return sourceJurisdiction(item);
  if (key.startsWith('atlas.')) {
    const name = key.slice(6);
    if (item.atlas && Object.hasOwn(item.atlas,name)) return item.atlas[name];
    if (name==='fullReport' && item.volume && item['container-title'] && item.page) return [item.volume,item['container-title'],item.page].join(' ');
    return '';
  }
  if (key==='authority' && item.type==='legal_case') return item.atlas?.court ?? item.authority ?? '';
  if (nameFields.includes(key)) return nameLines(item[key]);
  if (dateFields.includes(key)) return displayDate(item[key]);
  return item[key] || '';
}
export function setField(item,key,value) {
  if ((key==='volume' || key==='issue') && string(value) && item.atlas) delete item.atlas.journalNumbering;
  if (fieldValue(item,key)===value) return;
  if (key.startsWith('atlas.')) { item.atlas ||= {}; item.atlas[key.slice(6)] = value.trim(); return; }
  if (key==='authority' && item.atlas && Object.hasOwn(item.atlas,'court')) item.atlas.court=value.trim();
  if (nameFields.includes(key)) {
    const previous=new Map();
    for (const n of item[key] || []) {
      const line=nameLines([n]);
      if (!previous.has(line)) previous.set(line,[]);
      previous.get(line).push(n);
    }
    item[key]=value.split(/\r?\n/u).map(s=>s.trim()).filter(Boolean).map(line=>previous.get(line)?.shift() || readNames(line)[0]);
    return;
  }
  if (dateFields.includes(key)) { item[key]=fromDate(value); return; }
  item[key] = value.trim();
}
export function coreFields(item) {
  const map = {
    'article-journal':['title','author','container-title','issued','volume','issue','page'],
    article:['title','author','publisher','issued','DOI','URL'],
    book:['title','author','publisher','issued'],
    chapter:['title','author','container-title','editor','publisher','issued','page'],
    webpage:['title','author','container-title','URL','issued','accessed'],
    report:['title','author','publisher','issued','number'],
    legal_case:['title','atlas.jurisdiction','issued','atlas.neutral','atlas.fullReport','volume','container-title','page','authority'],
    legislation:['title','atlas.jurisdiction','issued','volume','container-title','number','atlas.region']
  };
  const home = sourceJurisdiction(item);
  if (item.type==='legal_case' && ['uk','gb','au','sg'].includes(home)) return ['title','atlas.jurisdiction','issued','atlas.neutral','atlas.fullReport','authority'];
  if (item.type==='legal_case' && home==='us') return ['title','atlas.jurisdiction','issued','volume','container-title','page','authority'];
  if (item.type==='legislation' && ['uk','gb','au'].includes(home)) return ['title','atlas.jurisdiction','issued',...(home==='au'?['atlas.region']:[])];
  return map[item.type] || ['title','author','container-title','issued','publisher'];
}
export function optionalFields(item) {
  const legal = ['legal_case','legislation'].includes(item.type);
  const fields = legal ? ['URL','language'] : ['atlas.sentenceTitle','editor','edition','publisher-place','container-title-short','DOI','URL','accessed','language'];
  if (item.type==='article-journal') fields.unshift('number');
  return fields.filter(x=>!coreFields(item).includes(x));
}
export function missingFields(item) {
  const missing = [];
  if (!item.title?.trim()) return ['title'];
  if (item.type==='article-journal' && !item['container-title']) missing.push('container-title');
  if (item.type==='chapter' && !item['container-title']) missing.push('container-title');
  if (item.type==='book' && !item.publisher) missing.push('publisher');
  if (item.type==='webpage' && !item.URL) missing.push('URL');
  return missing;
}
