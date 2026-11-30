// Exercise the released rich-text formatter through LibreOffice Writer's native
// footnotes and both exchange formats. The browser clipboard has separate tests.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {examples,locales,styles} from '../docs/assets/catalog.mjs';
import {renderCitation,safeFragment} from '../docs/assets/format.mjs';

const asset=p=>readFileSync(new URL('../docs/'+p,import.meta.url),'utf8');
const dictionaries=Object.fromEntries(Object.keys(locales).map(t=>[t,asset('locales/locales-'+t+'.xml')]));
const sample=[
  {id:'oscola',source:examples.uk,locator:'120',label:'paragraph'},
  {id:'china-national-standard-gb-t-7714-2025-numeric',source:examples.article,locator:'260',label:'page'}
];
const doc=new JSDOM('').window.document;
const notes=sample.map(({id,source,locator,label})=>{
  const style=styles.find(s=>s.id===id);
  const rendered=renderCitation({style,xml:asset('styles/'+id+'.csl'),locales:dictionaries,item:source.item,locator,label,paperNumber:2});
  assert.ok(rendered.html);const block=doc.createElement('div');block.append(safeFragment(rendered.html,doc));return block;
});
const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const elements=(el,tag)=>[...el.getElementsByTagNameNS(w,tag)];
function packageXml(file,part) {
  const contents=execFileSync('unzip',['-p',file,'word/'+part+'.xml'],{encoding:'utf8'});
  return new JSDOM(contents,{contentType:'application/xml'}).window.document;
}
function checkFootnotes(file) {
  const notesXml=packageXml(file,'footnotes'),documentXml=packageXml(file,'document');
  const native=elements(notesXml,'footnote').filter(n=>!n.hasAttributeNS(w,'type'));
  assert.deepEqual(elements(documentXml,'footnoteReference').map(r=>r.getAttributeNS(w,'id')),native.map(n=>n.getAttributeNS(w,'id')));
  assert.deepEqual(native.map(n=>elements(n,'t').map(t=>t.textContent).join('').trim()),notes.map(n=>n.textContent));
  const stylesXml=packageXml(file,'styles');
  const namedStyles=new Map(elements(stylesXml,'style').map(s=>[s.getAttributeNS(w,'styleId'),s]));
  function runStyles(note,needle) {
    const run=elements(note,'r').find(r=>elements(r,'t').some(t=>t.textContent.trim()===needle));assert.ok(run,needle);
    const result=[run];let name=elements(run,'rStyle')[0]?.getAttributeNS(w,'val');
    while(namedStyles.has(name) && !result.includes(namedStyles.get(name))) {
      const style=namedStyles.get(name);result.push(style);name=elements(style,'basedOn')[0]?.getAttributeNS(w,'val');
    }
    return result;
  }
  assert.ok(runStyles(native[0],'Patel v Mirza').some(r=>elements(r,'i').some(i=>!['0','false','off'].includes(i.getAttributeNS(w,'val')))),'Case name lost italics');
  assert.ok(runStyles(native[1],'[2]260').some(r=>elements(r,'vertAlign').some(v=>v.getAttributeNS(w,'val')==='superscript') || elements(r,'position').some(v=>Number(v.getAttributeNS(w,'val'))>0)),'Pinpoint lost its raised baseline');
}
const work=mkdtempSync(join(tmpdir(),'atlas-writer-'));
try {
  const refs=notes.map((_,i)=>'<a class="sdfootnoteanc" name="sdfootnote'+(i+1)+'anc" href="#sdfootnote'+(i+1)+'sym"><sup>'+(i+1)+'</sup></a>');
  const bodies=notes.map((note,i)=>'<div id="sdfootnote'+(i+1)+'"><p class="sdfootnote"><a class="sdfootnotesym" name="sdfootnote'+(i+1)+'sym" href="#sdfootnote'+(i+1)+'anc">'+(i+1)+'</a> '+note.innerHTML+'</p></div>');
  const html=join(work,'trial.html');writeFileSync(html,'<!doctype html><html><head><meta charset="utf-8"></head><body><p>Formatting trial '+refs.join(' and ')+'</p>'+bodies.join('')+'</body></html>');
  const convert=(from,folder,ext,filter)=>{
    const dir=join(work,folder);mkdirSync(dir);
    execFileSync('soffice',['-env:UserInstallation='+pathToFileURL(join(work,'profile')).href,'--headless','--convert-to',filter,'--outdir',dir,from],{timeout:60000});
    return join(dir,'trial.'+ext);
  };
  const docx=convert(html,'first','docx','docx:Office Open XML Text');checkFootnotes(docx);
  const odt=convert(docx,'open','odt','odt');checkFootnotes(convert(odt,'reopened','docx','docx:Office Open XML Text'));
  console.log(execFileSync('soffice',['--version'],{encoding:'utf8'}).trim());
  console.log('Two native footnotes retained their text, case italics and raised pinpoint in DOCX and after the ODT round trip.');
} finally {rmSync(work,{recursive:true,force:true});}
