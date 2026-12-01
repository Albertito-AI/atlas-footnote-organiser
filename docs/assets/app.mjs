import { styles, locales, examples, kinds, locatorLabels } from './catalog.mjs';
import { languageNames, messages } from './i18n.mjs';
import { helpText } from './help-text.mjs';
import { blank, coreFields, optionalFields, fieldValue, setField, invalidDate, missingFields, parseInput, cleanDoi, lookupDoi, resolveJournalAuthors, pendingJournalNumbers, publisherMatch } from './records.mjs';
import { safeFragment } from './format.mjs';
import { abbreviatedJournal, trailingCitationDoi } from './parse-text.mjs';
import { formatAsync } from './render-client.mjs';
import {parenthesisMode,parenthesisAuthority} from './parentheses.mjs';
import {parenthesisText} from './parenthesis-text.mjs';
import {diagnose,isPublicWorkspace,recordFailure} from './diagnostics.mjs';
import {failureCopy,reportCopy} from './failure-copy.mjs';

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
  if (item.type==='article-journal' && key==='number') return t('articleNumber');
  if (['legal_case','legislation'].includes(item.type) && key==='container-title') return t('reporter');
  return t(fieldKeys[key] || key);
};
function newWorkspace(raw='',style=examples.article.style) {
  return {
    item:blank(), style, output:'cite', locale:'', mode:'paste',
    locator:'', label:'page', locatorEdited:false, paperNumber:'1', explanation:'',
    raw, original:'', doiInput:'', sample:'', dirtyPaste:!!raw, dirtyDoi:false,
    needsConversion:true, sourceStatus:'', attempt:null, publisherUrl:'', lookupBusy:false, copied:false, openPanels:[]
  };
}
const workspaceState=newWorkspace();
const demoState=newWorkspace(examples.article.raw,'apa');
let state=workspaceState;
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
const inputProblems=new Set(['pasteFirst','fixPaste','singleOnly','invalidData','noDoi','lookupFail','authorsNoMatch','authorsUnavailable','noSource','publisherConflict']);
function sourceStatus(key='') {
  state.sourceStatus=key;
  const doi = state.mode==='paste' && state.dirtyPaste && ['fixPaste','lookupFail'].includes(key) ? trailingCitationDoi(state.raw) : '';
  const recovery=$('recover-doi');
  recovery.hidden=!doi;recovery.dataset.doi=doi;
  recovery.textContent=doi ? t('lookup')+' · '+doi : '';
  $('source-status').textContent=key ? t(doi && key==='fixPaste' ? 'doiHelp' : key) : ''; $('source-status').hidden=!key;
  const published=$('publisher-record');
  published.hidden=!state.publisherUrl || !['publisherMatched','publisherAuthors','publisherConflict'].includes(key);
  if (published.hidden) published.removeAttribute('href'); else published.href=state.publisherUrl;
  if (inputProblems.has(key)) showMessage(key);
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
    if (item.type==='legal_case') known.push(['sg','countrySG']);
    options(input,known.map(([v,k])=>[v,t(k)]),fieldValue(item,key));
  } else {
    input=document.createElement(person ? 'textarea':'input'); input.dir='auto';
    if (person) input.rows=2;
    else { input.type='text'; input.maxLength=6000; }
    if (['issued','accessed'].includes(key)) input.placeholder=key==='issued' ? 'YYYY · YYYY-MM-DD':'YYYY-MM-DD';
    if (key==='language') input.placeholder='en · 中文 · ไทย';
    if (key==='atlas.fullReport') input.placeholder=({au:'(2008) 237 CLR 1',sg:'[2020] 1 SLR 486'})[item.atlas?.jurisdiction] || '[2017] AC 467';
    if (key==='atlas.neutral') input.placeholder=({au:'[2008] HCA 39',sg:'[2020] SGCA 2'})[item.atlas?.jurisdiction] || '[2016] UKSC 42';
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
  const headings={paste:'paste',manual:'manual',doi:'lookup'};
  $('source-title').textContent=t(headings[state.mode]);
  $('clear').hidden=!(state.raw || state.doiInput || state.item.title || state.mode==='manual');
  $('raw-doi-hint').hidden=!cleanDoi(state.raw);
  const partial=state.mode==='paste' && state.dirtyPaste && abbreviatedJournal(state.raw);
  $('raw-author-hint').hidden=!partial || !!publisherMatch(partial.item,true);
  if (partial) $('raw-author-hint').textContent=t(partial.item.DOI?'doiHelp':'authorsHint');
  for (const btn of $('modes').querySelectorAll('button')) {
    const active=state.mode===btn.dataset.mode;
    $(btn.dataset.mode+'-panel').hidden=!active;btn.setAttribute('aria-pressed',String(active));
  }
}
function outputKey(style) { return style.mode==='note' ? 'firstNote' : style.mode==='numeric' ? 'marker' : 'inText'; }
function drawTargets() {
  const groups=new Map();
  for (const style of styles) {
    const outputs=[[outputKey(style),'cite']];
    if (style.id!=='bluebook-law-review') outputs.push(['reference','reference']);
    for (const [label,output] of outputs) {
      if (!groups.has(label)) {
        const group=document.createElement('optgroup');
        group.label=t(label);
        groups.set(label,group);
      }
      groups.get(label).append(option(style.id+':'+output,style.name+' · '+t(label)));
    }
  }
  // Place the reference list after the different citation forms.
  const reference=groups.get('reference');
  groups.delete('reference');
  $('target').replaceChildren(...groups.values(),reference);
  $('target').value=state.style+':'+state.output;
}
function renderControls() {
  const style=findStyle();
  const legal=['legal_case','legislation'].includes(state.item.type);
  $('out-label').textContent=style.name+' · '+t(state.output==='reference'?'reference':outputKey(style));
  const canLocate=state.output!=='reference';
  $('label').disabled=!canLocate; $('pin').disabled=!canLocate;
  $('number-box').hidden=style.mode!=='numeric';
  $('official-link').href=style.guide;
  const h=style.mode==='numeric'?'numHelp':style.mode==='note'?'noteHelp':'textHelp';
  $('placement').textContent=t(state.output==='reference' && style.mode==='note' ? 'styleChange' : h);
  const tips=[];
  if (state.item.type==='article-journal' && (state.output==='reference' || style.mode==='note')) {
    if (state.item.page && !state.item.volume && !state.item.issue && !pendingJournalNumbers(state.item)) tips.push(t('checkMissingNumbers'));
    if (state.item.issue && !state.item.volume && (style.id.startsWith('oscola') || style.id==='bluebook-law-review')) tips.push(t('issue')+' '+state.item.issue);
  }
  if (state.item.type==='article-journal' && state.item.number &&
      (state.output==='reference' || style.mode==='note') &&
      (style.id.startsWith('oscola') || ['australian-guide-to-legal-citation','bluebook-law-review'].includes(style.id))) {
    tips.push(t('checkArticleNumber')+' '+state.item.number);
  }
  if (state.item.atlas?.jurisdiction === 'sg' && state.item.atlas.neutral && !state.item.atlas.fullReport) tips.push(t('singaporeReport'));
  if (/^\s*(?:withdrawn\s*:|\[withdrawn\])/iu.test(state.item.title)) tips.push(t('withdrawnSource'));
  if (state.locator && state.output==='cite' && (style.id==='nlm-citation-sequence' || style.id==='china-national-standard-gb-t-7714-2025-numeric' && state.label!=='page')) tips.push(t('pinIgnored'));
  if (style.id==='apa' && state.output==='reference' && !legal && !state.item.atlas?.sentenceTitle &&
      (state.item.title.match(/\b[A-Z][a-z]{2,}\b/g)||[]).length>=3) tips.push(t('caseHelp'));
  if (legal) tips.push(t('reviewLegal'));
  $('checks').textContent=tips.join(' ');$('checks').hidden=state.needsConversion || !tips.length;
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
function drawDemo() {
  const demo=state===demoState;
  $('workspace-heading').textContent=t(demo?'tryDemo':'heading');
  $('workspace-intro').textContent=t(demo?'demoIntro':'intro');
  $('demo-link').hidden=demo;
  $('leave-demo').hidden=!demo;
  $('demo-tip').hidden=!demo || !currentCopy;
  $('demo-tip').textContent=demo && currentCopy ? t(state.copied?'demoCopied':'demoReady') : '';
}
function drawLanguage(focusResult=false) {
  document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
  document.title='Atlas Footnote Organiser · '+t('heading');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t);
  options($('ui-lang'),Object.entries(languageNames),language);
  options($('sample'),[['',t('pickExample')],...Object.entries(examples).map(([k,x])=>[k,t(x.name)])],state.sample);
  drawTargets();
  options($('locale'),[['',t('defaultLocale')],...Object.entries(locales)],state.locale);
  options($('label'),locatorLabels.map(k=>[k,t(k==='chapter'?'chapterLoc':k)]),state.label);
  $('locale').title=t('citationLanguageHelp')+' '+t('titlesKept');
  $('raw').value=state.raw;$('doi-in').value=state.doiInput;
  $('convert').textContent=t(state.lookupBusy?'fetching':'convertNow');
  $('pin').value=state.locator;$('paper-number').value=state.paperNumber;
  drawFields();drawGuide();drawHelp();drawModes();drawDemo();renderControls();sourceStatus(state.sourceStatus);
  schedule(0,focusResult);
}
function clearProblem() {
  state.attempt=null;
  $('conversion-problem').hidden=true;
  $('problem-share').open=false;
  $('share-text').value='';
}
function startAttempt() {
  clearProblem();
  state.attempt={
    id:globalThis.crypto?.randomUUID?.(), reason:'', issue:'', log:'', share:'',
    public:state===workspaceState && !state.sample && isPublicWorkspace(location),
    original:state.mode==='doi' ? state.doiInput : state.mode==='paste' ? state.raw : ''
  };
}
function drawProblem(attempt) {
  const box=$('conversion-problem');
  box.hidden=!attempt?.reason;
  if (box.hidden) return;
  const copy=failureCopy[language], words=reportCopy[language];
  const [reason,fix]=attempt.reason==='invalidPhrase' ? [pt('invalidPhrase'),pt('simplePhrase')] : copy.reasons[attempt.reason];
  $('problem-heading').textContent=copy.heading;
  $('problem-reason').textContent=reason;
  $('problem-fix-label').textContent=copy.fixLabel+'.';
  $('problem-fix').textContent=fix;
  $('problem-manual').hidden=state.mode==='manual' || !['unrecognisedLayout','missingTitle','missingType','invalidExport','lookupUnavailable','noAuthorMatch','publisherConflict'].includes(attempt.reason);
  $('problem-manual').textContent=t('manual');
  $('problem-log').textContent=attempt.log==='pending' ? words[6] : attempt.log ?
    copy[attempt.log]+(attempt.share==='sent' ? '' : ' '+words[7]) : '';
  $('problem-log').hidden=!attempt.log;
  $('problem-retry').hidden=attempt.log!=='unsent' || !attempt.public || !attempt.id;
  $('problem-retry').textContent=words[9];
  $('problem-share').hidden=!attempt.public || !attempt.id || attempt.reason==='emptyInput';
  $('share-label').textContent=words[0];$('share-help').textContent=words[1];
  $('share-text-label').textContent=words[2];$('share-send').textContent=words[3];
  $('share-text').disabled=['pending','sent'].includes(attempt.share);
  $('share-send').disabled=$('share-text').disabled || !$('share-text').value.trim();
  $('share-status').textContent=({sent:words[4],failed:words[5],pending:words[8]})[attempt.share] || '';
}
async function submitProblem(attempt,example) {
  const sharing=typeof example==='string';
  if (sharing) attempt.share='pending'; else attempt.log='pending';
  drawProblem(attempt);
  const success=await recordFailure(attempt,example);
  if (sharing) attempt.share=success?'sent':'failed';
  if (success || !sharing && attempt.log!=='logged') attempt.log=success?'logged':'unsent';
  if (state.attempt===attempt) drawProblem(attempt);
}
function showProblem(key) {
  const attempt=state.attempt;
  if (!attempt) {drawProblem(null);return;}
  const reason=diagnose(key,{raw:attempt.original,mode:state.mode,issue:attempt.issue,
    numeric:!state.dirtyPaste && findStyle().mode==='numeric',paperNumber:state.paperNumber,badDate:!state.dirtyPaste && invalidDate(state.item)});
  if (!reason) {drawProblem(null);return;}
  if (attempt.reason) {drawProblem(attempt);return;}
  Object.assign(attempt,{reason,style:state.style,output:state.output});
  if (attempt.public && attempt.id) {void submitProblem(attempt);return;}
  if (attempt.public) attempt.log='unsent';
  drawProblem(attempt);
}
$('problem-manual').addEventListener('click',()=>setMode('manual'));
$('problem-retry').addEventListener('click',()=>{
  const attempt=state.attempt;
  if (attempt?.public && attempt.log==='unsent') void submitProblem(attempt);
});
$('problem-share').addEventListener('toggle',()=>{
  const attempt=state.attempt;
  if (!attempt?.reason || !$('problem-share').open || attempt.exampleOpened) return;
  attempt.exampleOpened=true;$('share-text').value=attempt.original.slice(0,4000);
  drawProblem(attempt);
});
$('share-text').addEventListener('input',()=>drawProblem(state.attempt));
$('share-send').addEventListener('click',()=>{
  const attempt=state.attempt,example=$('share-text').value.trim();
  if (attempt?.public && attempt.reason && example && !['pending','sent'].includes(attempt.share)) void submitProblem(attempt,example);
});
function showMessage(key) {
  showProblem(key);
  const n=$('citation');n.textContent=key==='invalidPhrase'?pt(key):t(key);n.classList.add('empty');$('copy').disabled=true;currentCopy=null;
  $('proof-label').hidden=true;$('copy-row').hidden=true;$('review-details').hidden=true;$('checks').hidden=true;
  $('demo-tip').hidden=true;
  const pair=key==='chooseNumbering' && pendingJournalNumbers(state.item);
  $('numbering-choice').hidden=!pair;
  if (pair) {
    $('number-separate').textContent=t('volume')+' '+pair.volume+' · '+t('issue')+' '+pair.issue;
    $('number-combined').textContent=t('issue')+' '+pair.printed;
  }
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
function schedule(wait=80,focusResult=false) {
  $('numbering-choice').hidden=true;
  const version=++revision; ++copyRevision;clearTimeout(timer);currentCopy=null;$('copy').disabled=true;
  $('copy-status').textContent='';$('copy-label').textContent=t('copy');
  $('named-forms').replaceChildren();
  if (parenthesisMode(findStyle(),state.item,state.output)!=='legal' || $('parentheses').dataset.mode!=='legal') $('parentheses').hidden=true;
  if (state.lookupBusy) {showMessage('fetching');return;}
  if (state.needsConversion || (state.mode==='paste'&&state.dirtyPaste)||(state.mode==='doi'&&state.dirtyDoi)) {
    showMessage(inputProblems.has(state.sourceStatus) ? state.sourceStatus : 'empty');return;
  }
  if (!state.item.title?.trim()) {showMessage('noSource');return;}
  timer=setTimeout(()=>render(version,focusResult),wait);
}
async function render(version,focusResult) {
  try {
    const style=findStyle();
    const [styleXml,languageFiles]=await Promise.all([xml('./styles/'+style.id+'.csl'),localeFiles()]);
    if (version!==revision) return;
    const output=await formatAsync({style,xml:styleXml,locales:languageFiles,item:state.item,locale:state.locale,output:state.output,locator:state.locator,label:state.label,paperNumber:state.paperNumber,recommendations:true,explanation:state.explanation});
    if (version!==revision || output.cancelled) return;
    if (output.message) {showMessage(output.message);return;}
    clearProblem();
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
    $('proof-label').hidden=false;$('copy-row').hidden=false;$('review-details').hidden=state.mode==='manual';
    drawDemo();
  } catch { if(version===revision) showMessage('formatError'); }
  finally { if (focusResult && version===revision) focusResultArea(); }
}
function stopLookup() {
  activeLookup?.abort();activeLookup=null;state.lookupBusy=false;
  $('convert').disabled=false;$('convert').textContent=t('convertNow');
}
function focusResultArea() {
  ($('conversion-problem').hidden ? $('result-title') : $('problem-heading')).focus();
}
function focusSource() {
  const field={paste:'raw',doi:'doi-in',manual:'f-title'};
  $(field[state.mode]).focus();
}
function setMode(mode) {
  clearProblem();stopLookup();
  if (mode==='manual' && ((state.mode==='paste' && state.dirtyPaste) || (state.mode==='doi' && state.dirtyDoi))) {
    const raw=state.mode==='doi' ? state.doiInput : state.raw;
    let parsed;
    try { if (raw && !cleanDoi(raw)) parsed=parseInput(raw); } catch { /* Leave the original available for transcription. */ }
    loadItem(parsed?.item || blank(),raw,{...parsed,mode,message:raw ? (parsed?'reviewMsg':'manualUnparsed') : ''});
  } else {
    state.mode=mode;
    if ((mode==='doi' && !state.doiInput) || (mode==='paste' && !state.raw)) state.needsConversion=true;
    drawModes();sourceStatus('');renderControls();schedule(0);
  }
  $('source-tools').open=false;
  focusSource();
}
function loadItem(item,raw,settings={}) {
  if (!settings.converted) clearProblem();
  state.explanation='';state.copied=false;
  state.item=item;state.original=raw;state.raw=raw;state.dirtyPaste=false;state.dirtyDoi=false;
  state.sample=settings.sample || '';state.locator=settings.locator || '';state.label=settings.label || 'page';
  state.locatorEdited=false;
  if (settings.style) {state.style=settings.style;state.output='cite';}
  state.mode=settings.mode || 'paste';state.sourceStatus=settings.message || '';
  state.publisherUrl=settings.publisherUrl || '';
  state.doiInput=settings.doiInput || '';
  state.needsConversion=!settings.converted;
  $('more').open=false;$('raw-detail').open=false;
  drawLanguage(!!settings.converted);
}
$('ui-lang').addEventListener('change',e=>{
  language=e.target.value; try{localStorage.setItem('atlas-footnote-organiser.ui',language);}catch{}
  drawLanguage();
});
$('modes').addEventListener('click',e=>{if(e.target.dataset.mode) setMode(e.target.dataset.mode);});
$('review-details').addEventListener('click',()=>setMode('manual'));
function editInput() {
  clearProblem();stopLookup();state.needsConversion=true;state.copied=false;state.sample='';
  state.publisherUrl='';
  $('sample').value='';sourceStatus('');drawModes();schedule(0);
}
function clearSourceLocator() {
  state.locator='';state.label='page';state.locatorEdited=false;state.explanation='';
  $('pin').value='';$('label').value='page';
}
$('raw').addEventListener('input',e=>{
  if (!state.dirtyPaste && state.original) clearSourceLocator();
  state.raw=e.target.value;state.dirtyPaste=true;editInput();
});
$('doi-in').addEventListener('input',e=>{
  if (!state.dirtyDoi && state.item.title) clearSourceLocator();
  state.doiInput=e.target.value;state.dirtyDoi=true;editInput();
});
$('doi-in').addEventListener('keydown',e=>{if(e.key==='Enter') $('convert').click();});
function explicitLocator() {
  return state.locatorEdited ? {locator:state.locator,label:state.label} : {};
}
function convertParsed(result,raw) {
  if (result.message==='publisherConflict') {
    state.publisherUrl=result.publisherUrl;sourceStatus('publisherConflict');$('source-tools').open=true;
    focusResultArea();return;
  }
  loadItem(result.item,raw,{...result,...explicitLocator(),converted:true});
}
async function convertLookup(original,{doi,abbreviated}={}) {
  const ctl=new AbortController();activeLookup=ctl;state.lookupBusy=true;
  $('convert').disabled=true;$('convert').textContent=t('fetching');sourceStatus('');schedule(0);
  const timeout=setTimeout(()=>ctl.abort(),20000);
  try {
    const item=abbreviated ? await resolveJournalAuthors(abbreviated.item,ctl.signal) : await lookupDoi(doi,ctl.signal);
    if (activeLookup===ctl) {
      state.lookupBusy=false;
      loadItem(item,original,{mode:state.mode,doiInput:doi || item.DOI,locator:abbreviated?.locator,label:abbreviated?.label,
        ...explicitLocator(),message:abbreviated?'authorsFound':'received',converted:true});
    }
  } catch(error) {
    if (activeLookup===ctl) {
      const message=abbreviated ? (error.message==='authorsNoMatch'?'authorsNoMatch':'authorsUnavailable')
        : (error.message==='noDoi'?'noDoi':'lookupFail');
      sourceStatus(message);focusResultArea();
    }
  } finally {clearTimeout(timeout);if(activeLookup===ctl) stopLookup();}
}
$('recover-doi').addEventListener('click',()=>{
  const doi=$('recover-doi').dataset.doi;
  if (doi && !activeLookup) {startAttempt();convertLookup(state.raw,{doi});}
});
$('convert').addEventListener('click',()=>{
  startAttempt();
  if (state.mode==='doi' && (state.dirtyDoi || !state.doiInput || !state.item.title)) {
    convertLookup(state.doiInput,{doi:state.doiInput});return;
  }
  if (state.mode==='paste') {
    const raw=state.raw;
    if (!raw.trim()) {sourceStatus('pasteFirst');$('raw').focus();return;}
    if (state.dirtyPaste) {
      if (cleanDoi(raw)) {convertLookup(raw,{doi:raw});return;}
      const abbreviated=abbreviatedJournal(raw);
      if (abbreviated) {
        const published=publisherMatch(abbreviated.item,true);
        if (published) convertParsed({...abbreviated,...published},raw);
        else convertLookup(raw,{abbreviated});
        return;
      }
      let result;
      try { result=parseInput(raw); }
      catch(error) {state.attempt.issue=error.reason || '';sourceStatus(error.message==='singleOnly'?'singleOnly':'invalidData');focusResultArea();return;}
      if (!result) {
        sourceStatus('fixPaste');
        const recovery=$('recover-doi');
        $('source-tools').open=recovery.hidden;
        if (recovery.hidden) focusResultArea(); else recovery.focus();
        return;
      }
      convertParsed(result,raw);return;
    }
  }
  if (!state.item.title?.trim()) {sourceStatus('noSource');focusSource();return;}
  state.needsConversion=false;renderControls();schedule(0,true);
});
$('numbering-choice').addEventListener('click',e=>{
  const pair=pendingJournalNumbers(state.item);
  if (!pair || !['number-combined','number-separate'].includes(e.target.id)) return;
  if (e.target.id==='number-separate') state.item.volume=pair.volume;
  state.item.issue=e.target.id==='number-separate' ? pair.issue : pair.printed;
  delete state.item.atlas.journalNumbering;
  drawLanguage(true);
});
$('manual-panel').addEventListener('input',e=>{
  const key=e.target.dataset.field;if(!key) return;
  clearProblem();state.explanation='';
  setField(state.item,key,e.target.value);state.sample='';$('sample').value='';state.dirtyDoi=false;
  if(key==='atlas.jurisdiction') {drawFields();document.getElementById('f-'+key)?.focus();}
  if (state.sourceStatus) sourceStatus('');
  renderControls();schedule();
});
$('source-type').addEventListener('change',e=>{
  const value=e.target.value,previous=state.item;
  clearProblem();state.explanation='';
  // Keep descriptive fields that are shared across types. Drop unrelated case/report data.
  const common=['title','author','issued','URL','DOI','language','accessed'];
  state.item={...blank(value),...Object.fromEntries(common.filter(k=>previous[k]).map(k=>[k,previous[k]]))};
  state.sample='';$('sample').value='';state.locator='';state.label=value==='legislation'?'section':'page';
  drawLanguage();
});
$('clear').addEventListener('click',()=>{
  stopLookup();loadItem(blank(),'',{mode:state.mode});focusSource();
});
$('sample').addEventListener('change',e=>{
  const key=e.target.value,ex=examples[key];
  if (!ex) return;
  stopLookup();
  loadItem(structuredClone(ex.item),ex.raw,{...ex,sample:key,message:'exampleLoaded'});
  $('source-tools').open=false;$('target').focus();
});
$('target').addEventListener('change',e=>{
  if (!activeLookup) clearProblem();
  [state.style,state.output]=e.target.value.split(':');
  state.needsConversion=true;state.copied=false;renderControls();schedule(0);
});
$('locale').addEventListener('change',e=>{state.locale=e.target.value;renderControls();schedule(0);});
for (const [id,prop] of [['label','label'],['pin','locator'],['paper-number','paperNumber']]) {
  $(id).addEventListener('input',e=>{clearProblem();if(prop==='label' || prop==='locator') {state.explanation='';state.locatorEdited=true;}state[prop]=e.target.value;renderControls();schedule();});
}
$('case-explanation').addEventListener('input',e=>{clearProblem();state.explanation=e.target.value;schedule();});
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
  if (seq===copyRevision) {
    $('copy-status').textContent=t(status);
    if (node===$('citation') && status!=='copyFail') {state.copied=true;drawDemo();}
  }
}
function route() {
  const routeId=['#guide','#help'].includes(location.hash) ? location.hash.slice(1) : 'workspace';
  if (routeId==='workspace') {
    const next=location.hash==='#demo' ? demoState : workspaceState;
    if (next!==state) {
      const panels=['source-tools','citation-options','more','raw-detail'];
      state.openPanels=panels.filter(id=>$(id).open);
      clearProblem();stopLookup();state=next;
      for (const id of panels) $(id).open=state.openPanels.includes(id);
      drawLanguage();
    }
  }
  for (const id of ['workspace','guide','help']) $(id).hidden=id!==routeId;
  for(const [id,active] of [['nav-work',routeId==='workspace'],['nav-guide',routeId==='guide'],['nav-help',routeId==='help']]) {
    if(active) $(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0);});
drawLanguage();route();
