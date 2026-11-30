import { styles, locales, examples, kinds, locatorLabels } from './catalog.mjs';
import { languageNames, messages } from './i18n.mjs';
import { helpText } from './help-text.mjs';
import { blank, coreFields, optionalFields, fieldValue, setField, missingFields, parseInput, cleanDoi, lookupDoi } from './records.mjs';
import { safeFragment } from './format.mjs';
import { formatAsync } from './render-client.mjs';
import {parenthesisMode,parenthesisAuthority} from './parentheses.mjs';
import {parenthesisText} from './parenthesis-text.mjs';

const $ = id=>document.getElementById(id);
function savedLanguage() {
  try { const preferred=localStorage.getItem('atlas-footnote-organiser.ui') ?? localStorage.getItem('citation-atlas.ui'); if (messages[preferred]) return preferred; } catch { /* Storage can be disabled. */ }
  for (const lang of navigator.languages || []) {
    if (/^zh/i.test(lang)) return /TW|HK|Hant|MO/i.test(lang) ? 'zh-Hant' : 'zh-Hans';
    if (messages[lang.split('-')[0]]) return lang.split('-')[0];
  }
  return 'en';
}
let language = savedLanguage();
const t = key=>messages[language][key] || messages.en[key] || key;
const pt = key=>parenthesisText[language][key];
const fieldKeys = {
  title:'title',author:'authors',editor:'editors','container-title':'container','container-title-short':'shortTitle',
  publisher:'publisher','publisher-place':'place',issued:'noDate',volume:'volume',issue:'issue',page:'pages',edition:'edition',
  URL:'url',DOI:'doi',accessed:'accessed',language:'language',authority:'court',number:'number',
  'atlas.sentenceTitle':'sentenceTitle','atlas.jurisdiction':'legalSystem','atlas.region':'reporterJurisdiction','atlas.neutral':'neutral','atlas.fullReport':'fullCaseCitation'
};
const fieldLabel = (key,item) => {
  if (item.type==='legal_case') {
    if (key==='title') return t('caseName');
    if (key==='page') return t('firstPage');
    if (key==='volume') return t('reportVolume');
  }
  if (item.type==='legislation' && key==='title') return t('statuteName');
  if (['legal_case','legislation'].includes(item.type) && key==='container-title') return t('reporter');
  return t(fieldKeys[key] || key);
};
const first = examples.article;
const state = {
  item:structuredClone(first.item),style:first.style,locale:'',mode:'paste',output:'cite',locator:first.locator,label:first.label,
  paperNumber:'1',raw:first.raw,original:first.raw,sample:'article',dirtyPaste:false,dirtyDoi:false,sourceStatus:'',lookupBusy:false,explanation:''
};
const findStyle = ()=>styles.find(s=>s.id===state.style);
const xmlCache=new Map();
const packagedXml=typeof ATLAS_PACKAGED_XML==='undefined' ? null : ATLAS_PACKAGED_XML;
let localePromise;
let timer=0, revision=0, currentCopy=null, activeLookup=null, copyRevision=0;
function xml(path) {
  if (!xmlCache.has(path)) {
    const url=packagedXml ? new URL(packagedXml[path],import.meta.url) : path;
    const req=fetch(url).then(r=>{if (!r.ok) throw new Error('formatError'); return r.text();}).catch(error=>{xmlCache.delete(path); throw error;});
    xmlCache.set(path,req);
  }
  return xmlCache.get(path);
}
function localeFiles() {
  return localePromise ||= Promise.all(Object.keys(locales).map(async tag=>[tag,await xml('./locales/locales-'+tag+'.xml')]))
    .then(Object.fromEntries).catch(error=>{localePromise=null;throw error;});
}
function option(value,text) { return new Option(text,value); }
function options(select, pairs, selected) {
  select.replaceChildren(...pairs.map(([v,s])=>option(v,s))); select.value=selected;
}
function sourceStatus(key='') {
  state.sourceStatus=key;
  $('source-status').textContent=key ? t(key) : ''; $('source-status').hidden=!key;
}
function sourceTypeOptions() {
  const types=Object.entries(kinds).map(([k,v])=>[k,t(v)]);
  if (!Object.hasOwn(kinds,state.item.type)) types.push([state.item.type,t('typeImported')+' · '+state.item.type]);
  options($('source-type'),types,state.item.type);
}
function makeField(key, item) {
  const wrapper=document.createElement('div');
  const person=key==='author'||key==='editor';
  if (person || ['title','atlas.sentenceTitle','container-title','atlas.fullReport','atlas.neutral','URL','DOI'].includes(key)) wrapper.className='wide';
  const label=document.createElement('label'); label.htmlFor='f-'+key; label.textContent=fieldLabel(key,item);
  let input;
  if (key==='atlas.jurisdiction') {
    input=document.createElement('select');
    const known=[['','countryOther'],['uk','countryUK'],['us','countryUS'],['au','countryAU']];
    options(input,known.map(([v,k])=>[v,t(k)]),fieldValue(item,key));
  } else {
    input=document.createElement(person ? 'textarea':'input'); input.dir='auto';
    if (person) input.rows=2;
    else { input.type='text'; input.maxLength=6000; }
    if (['issued','accessed'].includes(key)) input.placeholder=key==='issued' ? 'YYYY · YYYY-MM-DD':'YYYY-MM-DD';
    if (key==='language') input.placeholder='en · 中文 · ไทย';
    if (key==='atlas.fullReport') input.placeholder=item.atlas?.jurisdiction==='au'?'(2008) 237 CLR 1':'[2017] AC 467';
    if (key==='atlas.neutral') input.placeholder=item.atlas?.jurisdiction==='au'?'[2008] HCA 39':'[2016] UKSC 42';
    input.value=fieldValue(item,key);
  }
  input.id='f-'+key; input.dataset.field=key;
  wrapper.append(label,input);
  let description='';
  if (key==='author'||key==='editor') description=t('nameHelp');
  if (key==='page' && item.type!=='legal_case') description=t('sourcePageHelp');
  if (description) {
    const p=document.createElement('p');p.className='hint';p.id=input.id+'-hint';p.textContent=description;
    input.setAttribute('aria-describedby',p.id);wrapper.append(p);
  }
  return wrapper;
}
function drawFields() {
  const item=state.item;
  sourceTypeOptions();
  $('fields').replaceChildren(...coreFields(item).map(key=>makeField(key,item)));
  $('extra-fields').replaceChildren(...optionalFields(item).map(key=>makeField(key,item)));
  $('original').textContent=state.original; $('raw-detail').hidden=!state.original;
}
function drawModes() {
  for (const btn of $('modes').querySelectorAll('button')) {
    const active=state.mode===btn.dataset.mode;
    $(btn.dataset.mode+'-panel').hidden=!active;btn.setAttribute('aria-pressed',String(active));
  }
}
function outputKey(style) { return style.mode==='note' ? 'firstNote' : style.mode==='numeric' ? 'marker' : 'inText'; }
function renderControls() {
  const style=findStyle();
  const legal=['legal_case','legislation'].includes(state.item.type);
  const legalNote=legal && ['oscola','oscola-5-preview','bluebook-law-review'].includes(style.id);
  const hasBib=style.id!=='bluebook-law-review' && !legalNote;
  if (!hasBib) state.output='cite';
  const pairs=[['cite',outputKey(style)],...(hasBib?[['reference','reference']]:[])];
  $('outputs').replaceChildren(...pairs.map(([v,key])=>{
    const btn=document.createElement('button'); btn.type='button'; btn.dataset.output=v;btn.textContent=t(key);btn.setAttribute('aria-pressed',String(v===state.output));return btn;
  }));
  $('out-label').textContent=style.name+' · '+t(state.output==='reference'?'reference':outputKey(style));
  const canLocate=state.output!=='reference';
  $('label').disabled=!canLocate; $('pin').disabled=!canLocate;
  $('number-box').hidden=style.mode!=='numeric';
  $('official-link').href=style.guide;
  const h=style.mode==='numeric'?'numHelp':style.mode==='note'?'noteHelp':'textHelp';
  $('placement').textContent=t(state.output==='reference' && style.mode==='note' ? 'styleChange' : h);
  const tips=[];
  if (state.locator && state.output==='cite' && (style.id==='nlm-citation-sequence' || style.id==='china-national-standard-gb-t-7714-2025-numeric' && state.label!=='page')) tips.push(t('pinIgnored'));
  if (style.id==='apa' && state.output==='reference' && !legal && !state.item.atlas?.sentenceTitle &&
      (state.item.title.match(/\b[A-Z][a-z]{2,}\b/g)||[]).length>=3) tips.push(t('caseHelp'));
  if (legal) tips.push(t('reviewLegal'));
  $('checks').textContent=tips.join(' ');$('checks').hidden=!tips.length;
}
function drawGuide() {
  $('guide-cards').replaceChildren(...styles.map(s=>{
    const card=document.createElement('article');card.className='guide-tile';
    const h=document.createElement('h2');h.textContent=s.name;
    const p=document.createElement('p');p.textContent=t(s.mode==='note'?'noteHelp':s.mode==='numeric'?'numHelp':'textHelp');
    const official=document.createElement('a');official.href=s.guide;official.textContent=t('guideOpen');
    const def=document.createElement('a');def.href=s.definition;def.textContent=t('styleSource');
    card.append(h,p,official,document.createTextNode(' · '),def);return card;
  }));
}
function drawHelp() {
  const text=helpText[language];
  for (const el of document.querySelectorAll('[data-help]')) el.textContent=text[el.dataset.help];
  $('help-steps').replaceChildren(...text.steps.map((step,index)=>{
    const li=document.createElement('li'),h=document.createElement('h2'),p=document.createElement('p');
    h.textContent=text.stepTitles[index];p.textContent=step;li.append(h,p);return li;
  }));
}
function drawLanguage() {
  document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
  document.title='Atlas Footnote Organiser · '+t('heading');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  options($('ui-lang'),Object.entries(languageNames),language);
  options($('sample'),[['',t('pickExample')],...Object.entries(examples).map(([k,x])=>[k,t(x.name)])],state.sample);
  options($('style'),styles.map(s=>[s.id,s.name]),state.style);
  options($('locale'),[['',t('defaultLocale')],...Object.entries(locales)],state.locale);
  options($('label'),locatorLabels.map(k=>[k,t(k==='chapter'?'chapterLoc':k)]),state.label);
  $('locale').title=t('citationLanguageHelp')+' '+t('titlesKept');
  $('raw').value=state.raw;$('lookup').textContent=t(state.lookupBusy?'fetching':'find');
  $('pin').value=state.locator;$('paper-number').value=state.paperNumber;
  drawFields();drawGuide();drawHelp();drawModes();renderControls();sourceStatus(state.sourceStatus);
  schedule(0);
}
function showMessage(key) {
  const n=$('citation');n.textContent=key==='invalidPhrase'?pt(key):t(key);n.classList.add('empty');$('copy').disabled=true;currentCopy=null;
  if (key==='invalidPhrase') drawParentheses({mode:'legal'});else $('parentheses').hidden=true;
}
function drawParentheses(model) {
  const panel=$('parentheses'),forms=$('named-forms'),extra=$('parentheses-extra');
  forms.replaceChildren();extra.hidden=true;panel.hidden=!model;
  if (!model) return;
  panel.dataset.mode=model.mode;
  $('parentheses-heading').textContent=pt('heading');
  $('parentheses-use').textContent=pt(model.mode);
  $('parentheses-authority').textContent=pt('authority');
  $('parentheses-authority').href=parenthesisAuthority(findStyle());
  $('explanation-form').hidden=model.mode!=='legal';
  if (model.mode==='legal') {
    $('explanation-label').textContent=pt('optional');$('case-explanation').placeholder=pt('draftHint');
    if ($('case-explanation').value!==state.explanation) $('case-explanation').value=state.explanation;
    $('explanation-help').textContent=pt('simplePhrase');
  }
  for (const part of model.parts || []) {
    const row=document.createElement('div'),label=document.createElement('p'),value=document.createElement('span'),button=document.createElement('button');
    row.className='parenthesis-part';label.textContent=pt(part.label);value.dir='auto';value.className='parenthesis-value';value.append(safeFragment(part.html));
    button.type='button';button.className='suggestion-copy';button.textContent=pt('copyNamed');button.setAttribute('aria-label',pt('copyNamed')+' '+value.textContent);
    button.addEventListener('click',()=>copyToClipboard({html:value.innerHTML,plain:value.textContent},value));
    row.append(label,value,button);forms.append(row);
  }
  if (model.advice) {extra.textContent=pt(model.advice);extra.hidden=false;}
}
function schedule(wait=80) {
  const version=++revision; ++copyRevision;clearTimeout(timer);currentCopy=null;$('copy').disabled=true;
  $('copy-status').textContent='';$('copy-label').textContent=t('copy');
  $('named-forms').replaceChildren();
  if (parenthesisMode(findStyle(),state.item,state.output)!=='legal' || $('parentheses').dataset.mode!=='legal') $('parentheses').hidden=true;
  if ((state.mode==='paste'&&state.dirtyPaste)||(state.mode==='doi'&&state.dirtyDoi)) {showMessage('empty');return;}
  if (!state.item.title?.trim()) {showMessage('noSource');return;}
  timer=setTimeout(()=>render(version),wait);
}
async function render(version) {
  try {
    const style=findStyle();
    const [styleXml,languageFiles]=await Promise.all([xml('./styles/'+style.id+'.csl'),localeFiles()]);
    if (version!==revision) return;
    const output=await formatAsync({style,xml:styleXml,locales:languageFiles,item:state.item,locale:state.locale,output:state.output,locator:state.locator,label:state.label,paperNumber:state.paperNumber,recommendations:true,explanation:state.explanation});
    if (version!==revision || output.cancelled) return;
    if (output.message) {showMessage(output.message);return;}
    const n=$('citation');
    n.replaceChildren(safeFragment(output.html));n.classList.remove('empty');
    // Preserve the gap between a bibliography number and its text in both clipboard flavours.
    for (const margin of n.querySelectorAll('.csl-left-margin')) margin.append(document.createTextNode(' '));
    const clip=n.cloneNode(true);
    for (const div of [...clip.querySelectorAll('div')].reverse()) div.replaceWith(...div.childNodes);
    currentCopy={html:clip.innerHTML,plain:n.textContent.replace(/\s+/g,' ').trim()};
    drawParentheses(output.recommendation);
    const gaps=missingFields(state.item);
    if (gaps.length) {
      const more=t('incomplete')+' · '+gaps.map(k=>fieldLabel(k,state.item)).join(', ');
      const tips=$('checks'); tips.textContent=[tips.textContent,more].filter(Boolean).join(' ');tips.hidden=false;
    }
    $('copy').disabled=!currentCopy.plain;
  } catch { if(version===revision) showMessage('formatError'); }
}
function stopLookup() {
  activeLookup?.abort();activeLookup=null;state.lookupBusy=false;$('lookup').disabled=false;$('lookup').textContent=t('find');
}
function setMode(mode) {
  if (mode==='manual' && (state.mode==='paste' && state.dirtyPaste || state.mode==='doi' && state.dirtyDoi)) {
    const original = state.mode==='paste' ? state.raw : $('doi-in').value;
    stopLookup();loadItem(blank(),original,{message:original ? 'manualUnparsed' : ''});return;
  }
  stopLookup(); state.mode=mode;drawModes();sourceStatus('');renderControls();schedule(0);
}
function loadItem(item, raw, options={}) {
  state.explanation='';
  state.item=item;state.original=raw;state.raw=raw;state.dirtyPaste=false;state.dirtyDoi=false;
  state.sample=options.sample||'';state.locator=options.locator||'';state.label=options.label||'page';
  if(options.style) state.style=options.style;
  state.output='cite';state.mode=options.mode||'manual';state.sourceStatus=options.message||'';
  $('more').open=false;$('raw-detail').open=false;$('doi-in').value='';
  drawLanguage();
}
$('ui-lang').addEventListener('change',e=>{
  language=e.target.value; try{localStorage.setItem('atlas-footnote-organiser.ui',language);}catch{}
  drawLanguage();
});
$('modes').addEventListener('click',e=>{if(e.target.dataset.mode) setMode(e.target.dataset.mode);});
$('raw').addEventListener('input',e=>{state.raw=e.target.value;state.dirtyPaste=true;state.sample='';$('sample').value='';sourceStatus('');schedule(0);});
$('read').addEventListener('click',()=>{
  const raw=state.raw;
  if (!raw.trim()) {sourceStatus('invalidData');return;}
  if (cleanDoi(raw)) {
    setMode('doi');$('doi-in').value=raw;state.dirtyDoi=true;schedule(0);$('lookup').focus();return;
  }
  try {
    const result=parseInput(raw);
    if(!result) {loadItem(blank(),raw,{message:'notParsed'});return;}
    loadItem(result.item,raw,{...result,message:'reviewMsg'});
  } catch(error) {sourceStatus(error.message==='singleOnly'?'singleOnly':'invalidData'); state.dirtyPaste=true;schedule(0);}
});
$('doi-in').addEventListener('input',()=>{stopLookup();state.dirtyDoi=true;sourceStatus('');schedule(0);});
$('doi-in').addEventListener('keydown',e=>{if(e.key==='Enter') $('lookup').click();});
$('lookup').addEventListener('click',async()=>{
  stopLookup();const ctl=new AbortController();activeLookup=ctl;state.lookupBusy=true;state.dirtyDoi=true;schedule(0);
  $('lookup').disabled=true;$('lookup').textContent=t('fetching');sourceStatus('');
  const timeout=setTimeout(()=>ctl.abort(),20000);
  try {
    const item=await lookupDoi($('doi-in').value,ctl.signal);
    if (activeLookup===ctl) loadItem(item,'',{message:'received'});
  } catch(error) {
    if (activeLookup===ctl) sourceStatus(error.message==='noDoi'?'noDoi':'lookupFail');
  } finally {clearTimeout(timeout);if(activeLookup===ctl) stopLookup();}
});
$('manual-panel').addEventListener('input',e=>{
  const key=e.target.dataset.field;if(!key) return;
  state.explanation='';
  setField(state.item,key,e.target.value);state.sample='';$('sample').value='';state.dirtyDoi=false;
  if(key==='atlas.jurisdiction') {drawFields();document.getElementById('f-'+key)?.focus();}
  renderControls();schedule();
});
$('source-type').addEventListener('change',e=>{
  const value=e.target.value,previous=state.item;
  state.explanation='';
  // Keep descriptive fields that are shared across types. Drop unrelated case/report data.
  const common=['title','author','issued','URL','DOI','language','accessed'];
  state.item={...blank(value),...Object.fromEntries(common.filter(k=>previous[k]).map(k=>[k,previous[k]]))};
  state.sample='';$('sample').value='';state.locator='';state.label=value==='legislation'?'section':'page';
  drawLanguage();
});
$('clear').addEventListener('click',()=>{stopLookup();loadItem(blank(),'');$('f-title').focus();});
$('sample').addEventListener('change',e=>{const k=e.target.value,ex=examples[k];if(!ex)return;stopLookup();loadItem(structuredClone(ex.item),ex.raw,{...ex,sample:k,mode:'paste',message:'exampleLoaded'});});
$('style').addEventListener('change',e=>{state.style=e.target.value;state.output='cite';renderControls();schedule(0);});
$('locale').addEventListener('change',e=>{state.locale=e.target.value;renderControls();schedule(0);});
$('outputs').addEventListener('click',e=>{if(e.target.dataset.output){state.output=e.target.dataset.output;renderControls();schedule(0);}});
for (const [id,prop] of [['label','label'],['pin','locator'],['paper-number','paperNumber']]) {
  $(id).addEventListener('input',e=>{if(prop==='label' || prop==='locator') state.explanation='';state[prop]=e.target.value;renderControls();schedule();});
}
$('case-explanation').addEventListener('input',e=>{state.explanation=e.target.value;schedule();});
$('copy').addEventListener('click',()=>copyToClipboard(currentCopy,$('citation')));
async function copyToClipboard(result,node) {
  if (!result) return;
  const seq=++copyRevision;let status='copied';
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem==='undefined') throw new Error();
    await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([result.html],{type:'text/html'}),'text/plain':new Blob([result.plain],{type:'text/plain'})})]);
  } catch {
    try {await navigator.clipboard.writeText(result.plain);status='copiedPlain';}
    catch {
      const sel=window.getSelection();const range=document.createRange();range.selectNodeContents(node);sel.removeAllRanges();sel.addRange(range);
      status='copyFail';
    }
  }
  if (seq===copyRevision) $('copy-status').textContent=t(status);
}
function route() {
  const routeId=['#guide','#help'].includes(location.hash) ? location.hash.slice(1) : 'workspace';
  for (const id of ['workspace','guide','help']) $(id).hidden=id!==routeId;
  for(const [id,active] of [['nav-work',routeId==='workspace'],['nav-guide',routeId==='guide'],['nav-help',routeId==='help']]) {
    if(active) $(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0);});
drawLanguage();route();
