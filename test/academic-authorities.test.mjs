// Run from the formatter checkout with node --test test/academic-authorities.test.mjs
// Alternatively set ATLAS_PROJECT to that checkout. The suite uses the shipped assets offline.
// Each expected result is attributed in research/VALIDATION.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const project = resolve(process.env.ATLAS_PROJECT || process.cwd());
const pathInRepo=file=>join(project,file);
export const {styles}=await import(pathToFileURL(pathInRepo('docs/assets/catalog.mjs')));
export const {renderCitation}=await import(pathToFileURL(pathInRepo('docs/assets/format.mjs')));
export const {normalise,parseInput}=await import(pathToFileURL(pathInRepo('docs/assets/records.mjs')));
const entries=await readdir(pathInRepo('docs/locales'));
const locales=Object.fromEntries(await Promise.all(entries.filter(s=>s.endsWith('.xml')).map(async name=>[name.slice(8,-4),await readFile(pathInRepo('docs/locales/'+name),'utf8')])));
const xmlByStyle=new Map(await Promise.all(styles.map(async st=>[st.id,await readFile(pathInRepo('docs/styles/'+st.id+'.csl'),'utf8')])));
export function render(styleId,item,output='cite',locator='',paperNumber=1,locale=''){
 const style=styles.find(s=>s.id===styleId);
 return renderCitation({style,xml:xmlByStyle.get(style.id),locales,item:normalise(item),output,locator,paperNumber,locale}).html;
}
export const plain=h=>h.replaceAll(/<\/div>\s*<div[^>]*>/g,' ').replaceAll(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&#38;','&').replaceAll('&quot;','"').replaceAll(/\s+/g,' ').trim();
const name=(family,given)=>({family,given}); const date=(...d)=>({'date-parts':[d]});
export const records={
 grady:{type:'article-journal',author:[name('Grady','Jessica Stoltzfus'),name('Her','Malina'),name('Moreno','Geena'),name('Perez','Catherine'),name('Yelinek','Jillian')],title:'Emotions in storybooks: A comparison of storybooks that represent ethnic and racial groups in the United States','container-title':'Psychology of Popular Media Culture',volume:'8',issue:'3',page:'207–217',issued:date(2019),DOI:'10.1037/ppm0000185',language:'en'},
 chapter:{type:'chapter',author:[name('Dillard','J. P.')],title:'Currents in the study of persuasion','container-title':'Media effects: Advances in theory and research',editor:[name('Oliver','M. B.'),name('Raney','A. A.'),name('Bryant','J.')],issued:date(2020),edition:'4',page:'115–129',publisher:'Routledge',language:'en'},
 org:{type:'webpage',author:[{literal:'World Health Organization'}],title:'The top 10 causes of death','container-title':'World Health Organization',URL:'https://www.who.int/news-room/fact-sheets/detail/the-top-10-causes-of-death',issued:date(2018,5,24),language:'en'},
 news:{type:'webpage',author:[name('Schaeffer','Katherine')],title:'What we know about online learning and the homework gap amid the pandemic','container-title':'Pew Research Center',issued:date(2021,10,1),URL:'https://www.pewresearch.org/fact-tank/2021/10/01/what-we-know-about-online-learning-and-the-homework-gap-amid-the-pandemic/',language:'en'},
 census:{type:'webpage',author:[{literal:'U.S. Census Bureau'}],title:'U.S. and world population clock','container-title':'U.S. Department of Commerce',accessed:date(2020,1,9),URL:'https://www.census.gov/popclock/',language:'en'},
 mantel:{type:'book',author:[name('Mantel','Hilary')],title:'Wolf Hall',publisher:'Picador',issued:date(2010),language:'en'},
 edited:{type:'book',editor:[name('Sánchez Prado','Ignacio M.')],title:'Mexican literature in theory',publisher:'Bloomsbury',issued:date(2018),language:'en'},
 yu:{type:'book',author:[name('Yu','Charles')],title:'Interior Chinatown',publisher:'Pantheon Books','publisher-place':'New York',issued:date(2020),language:'en'},
 thoreau:{type:'chapter',author:[name('Thoreau','Henry David')],title:'Walking','container-title':'The making of the American essay',editor:[name('D’Agata','John')],publisher:'Graywolf Press',page:'167–195',issued:date(2016),language:'en'},
 coffee:{type:'chapter',author:[name('Coffin','J. M.')],title:'Molecular biology of HIV','container-title':'The evolution of HIV',editor:[name('Crandall','Keith A.')],publisher:'Johns Hopkins University Press','publisher-place':'Baltimore',issued:date(1999),page:'3-40',language:'en'},
 amis:{type:'book',author:[name('Amis','Kingsley')],title:'I like it here',publisher:'Gollancz',issued:date(1958),language:'en'},
 ieee:{type:'article-journal',author:[name('Chiampi','M. M.'),name('Zilberti','L. L.')],title:'Induction of electric field in human bodies moving near MRI: An efficient BEM computational procedure','container-title':'IEEE Transactions on Biomedical Engineering','container-title-short':'IEEE Trans. Biomed. Eng.',volume:'58',page:'2787–2793',issued:date(2011,10),DOI:'10.1109/TBME.2011.2158315',language:'en'},
 nlm:{type:'article-journal',author:[name('Halpern','S. D.'),name('Ubel','P. A.'),name('Caplan','A. L.')],title:'Solid-organ transplantation in HIV-infected patients','container-title':'New England Journal of Medicine','container-title-short':'N Engl J Med',issued:date(2002,7,25),volume:'347',issue:'4',page:'284-287',language:'en'},
 cn:{type:'book',author:[{literal:'曹凌'}],title:'中国佛教疑伪经综录','publisher-place':'上海',publisher:'上海古籍出版社',issued:date(2011),language:'zh-CN'},
 cnpair:{type:'book',author:[{literal:'战德臣'},{literal:'张丽杰'}],title:'大学计算机：计算思维与信息素养',edition:'3','publisher-place':'北京',publisher:'高等教育出版社',issued:date(2019),language:'zh-CN'},
 morris:{type:'book',author:[name('Morris','Ian')],title:'Why the West rules, for now',publisher:'Farrar, Straus and Giroux','publisher-place':'New York',issued:date(2010),language:'en'}
};
export const gb='china-national-standard-gb-t-7714-2025-numeric',leeds='harvard-university-of-leeds',mla='modern-language-association',nn='nlm-citation-sequence',ch='chicago-notes-bibliography',ad='chicago-author-date';

const r=records;
const check=(name,testFunction)=>test(name,testFunction);
const cite=(style,item,locator='',number=1)=>plain(render(style,item,'cite',locator,number));
const ref=(style,item,number=1)=>plain(render(style,item,'reference','',number));
const normalDashes=s=>s.replaceAll('–','-');

check('APA 7 / five authors, shortened citation and separate publication range',()=>{
 const v=ref('apa',r.grady);
 assert.equal(cite('apa',r.grady,'212'),'(Grady et al., 2019, p. 212)');
 assert.match(v,/^Grady, J\. S\., Her, M\., Moreno, G\., Perez, C\., & Yelinek, J\. \(2019\)\./);
 assert.match(v,/8\(3\), 207–217\. https:\/\/doi\.org\/10\.1037\/ppm0000185$/);
 assert.match(render('apa',r.grady,'reference'),/<i>8<\/i>\(3\)/);
});

check('APA 7 / edited chapter, three editors, edition and full chapter range',()=>{
 const v=ref('apa',r.chapter);
 assert.match(v,/In M\. B\. Oliver, A\. A\. Raney, & J\. Bryant \(Eds\.\),/);
 assert.match(v,/\(4th ed\., pp\. 115–129\)\. Routledge\.$/);
 assert.equal(cite('apa',r.chapter,'118'),'(Dillard, 2020, p. 118)');
});

check('APA 7 / omit a website name identical to its sole group author (WHO 2018 example)',()=>{
 const v=ref('apa',r.org);
 assert.equal(v.split('World Health Organization').length-1,1);
 assert.equal(cite('apa',r.org),'(World Health Organization, 2018)');
 assert.match(render('apa',r.org,'reference'),/<i>The top 10 causes of death<\/i>/);
});

check('APA 7 / retain a distinct website name for an individual author',()=>{
 assert.match(ref('apa',r.news),/^Schaeffer, K\. \(2021, October 1\).*\. Pew Research Center\. https:/);
});

check('APA 7 / undated live web resource, different parent agency and historical retrieval date',()=>{
 const v=ref('apa',r.census);
 assert.equal(cite('apa',r.census),'(U.S. Census Bureau, n.d.)');
 assert.match(v,/U\.S\. Department of Commerce\. Retrieved January 9, 2020, from https:\/\/www\.census\.gov\/popclock\/$/);
});

check('MLA 9 / single-author print book and author-page citation',()=>{
 assert.equal(ref(mla,r.mantel),'Mantel, Hilary. Wolf Hall. Picador, 2010.');
 assert.equal(cite(mla,r.mantel,'28'),'(Mantel 28)');
 assert.match(render(mla,r.mantel,'reference'),/<i>Wolf Hall<\/i>/);
});

check('MLA 9 / edited book, compound surname, accents and role',()=>{
 assert.equal(ref(mla,r.edited),'Sánchez Prado, Ignacio M., editor. Mexican Literature in Theory. Bloomsbury, 2018.');
});

check('Chicago 18 notes / first book note has a pinpoint and omits publication place',()=>{
 assert.equal(cite(ch,r.yu,'45'),'Charles Yu, Interior Chinatown (Pantheon Books, 2020), 45.');
 assert.equal(ref(ch,r.yu),'Yu, Charles. Interior Chinatown. Pantheon Books, 2020.');
});

check('Chicago 18 author-date / same book, year position, pinpoint, no publication place',()=>{
 assert.equal(cite(ad,r.yu,'45'),'(Yu 2020, 45)');
 assert.equal(ref(ad,r.yu),'Yu, Charles. 2020. Interior Chinatown. Pantheon Books.');
});

check('Chicago 18 / chapter bibliography and reference list identify editor without requiring a range',()=>{
 assert.match(ref(ch,r.thoreau),/edited by John D’Agata\. Graywolf Press, 2016\.$/);
 assert.match(ref(ad,r.thoreau),/^Thoreau, Henry David\. 2016\..*edited by John D’Agata\. Graywolf Press\.$/);
});

check('Chicago 18 / notes contract a three-digit pinpoint with either common dash input',()=>{
 const a=cite(ch,r.thoreau,'177-178'),b=cite(ch,r.thoreau,'177–178');
 assert.match(a,/, 177–78\.$/);
 assert.equal(b,a);
});

check('Chicago 18 / author-date contracts the same en-dash pinpoint',()=>{
 assert.equal(cite(ad,r.thoreau,'177–178'),'(Thoreau 2016, 177–78)');
});

check('Leeds Harvard / numeric page pinpoint has closed-up p. prefix',()=>{
 assert.equal(cite(leeds,r.coffee,'24'),'(Coffin, 1999, p.24)');
});

check('Leeds Harvard / Roman preliminary page follows the published Amis example',()=>{
 assert.equal(cite(leeds,r.amis,'iv'),'(Amis, 1958, iv)');
});

check('Leeds Harvard / secondary editor initials and role punctuation follow the chapter pattern',()=>{
 const v=ref(leeds,r.coffee);
 // The publisher verifies Crandall. The Leeds style example misspells this name as Crandell.
 assert.match(v,/In: Crandall, K\.A\. ed\. The evolution of HIV\./);
 assert.match(normalDashes(v),/Baltimore: Johns Hopkins University Press, pp\.3-40\.$/);
});

check('IEEE / author initials, journal abbreviation, published range, date and DOI',()=>{
 const v=ref('ieee',r.ieee,9);
 assert.match(v,/^\[9\] M\. M\. Chiampi and L\. L\. Zilberti,/);
 assert.match(normalDashes(v),/IEEE Trans\. Biomed\. Eng\., vol\. 58, pp\. 2787-2793, Oct\. 2011, doi: 10\.1109\/TBME\.2011\.2158315\.$/);
});

check('IEEE / numerical marker includes the range inside square brackets',()=>{
 assert.equal(cite('ieee',r.ieee,'5–10',3),'[3, pp. 5–10]');
});

check('NLM and ICMJE / three names, date, journal abbreviation, compressed range, round marker',()=>{
 assert.equal(normalDashes(ref(nn,r.nlm,4)),'4. Halpern SD, Ubel PA, Caplan AL. Solid-organ transplantation in HIV-infected patients. N Engl J Med. 2002 Jul 25;347(4):284-7.');
 assert.equal(cite(nn,r.nlm,'',4),'(4)');
});

check('GB/T 7714–2025 / Chinese literal names, third edition, medium, publisher and source number',()=>{
 const v=ref(gb,r.cnpair,9);
 // PDF OCR and spacing differ around Arabic digits; this test assesses semantic fields and order.
 assert.match(v,/^\[9\] 战德臣，张丽杰\. 大学计算机：计算思维与信息素养\[M\]\. 3\s*版\. 北京：高等教育出版社，2019\.$/);
 assert.equal(render(gb,r.cnpair,'cite','',9),'<sup>[9]</sup>');
});

check('GB/T 7714–2025 / repeated-work example keeps the supplied page outside the brackets in superscript',()=>{
 assert.equal(render(gb,r.morris,'cite','260',2),'<sup>[2]260</sup>');
});

check('Input to output / imported five-author APA journal switches to an MLA page citation',()=>{
 const raw='Grady, J. S., Her, M., Moreno, G., Perez, C., & Yelinek, J. (2019). '+r.grady.title+'. Psychology of Popular Media Culture, 8(3), 207–217. https://doi.org/10.1037/ppm0000185';
 const parsed=parseInput(raw);
 assert.equal(parsed.item.author.length,5);
 assert.equal(parsed.item.page,'207–217');
 assert.equal(cite(mla,parsed.item,'212'),'(Grady et al. 212)');
});

check('Input to output / NLM printed reference retains dates and starts at the published opening page',()=>{
 const raw='Halpern SD, Ubel PA, Caplan AL. Solid-organ transplantation in HIV-infected patients. N Engl J Med. 2002 Jul 25;347(4):284-7.';
 const source=parseInput(raw).item;
 assert.deepEqual(source.issued['date-parts'][0],[2002,7,25]);
 assert.equal(source.author.length,3);
 assert.equal(cite('apa',source,'286'),'(Halpern et al., 2002, p. 286)');
});

check('Input to output / same printed MLA book can be pasted, reviewed and converted into a Chicago note',()=>{
 const parsed=parseInput('Mantel, Hilary. Wolf Hall. Picador, 2010.');
 assert.ok(parsed?.item,'Recognise this unambiguous MLA book');
 assert.equal(cite(ch,parsed.item,'28'),'Hilary Mantel, Wolf Hall (Picador, 2010), 28.');
});

check('Input to output / BibTeX book renders in Chicago notes',()=>{
 const item=parseInput('@book{yu2020,author={Yu, Charles},title={Interior Chinatown},publisher={Pantheon Books},year={2020}}').item;
 assert.equal(cite(ch,item,'45'),'Charles Yu, Interior Chinatown (Pantheon Books, 2020), 45.');
});

check('Input to output / RIS book renders in MLA',()=>{
 const item=parseInput('TY  - BOOK\nAU  - Mantel, Hilary\nTI  - Wolf Hall\nPB  - Picador\nPY  - 2010\nER  - ').item;
 assert.equal(ref(mla,item),'Mantel, Hilary. Wolf Hall. Picador, 2010.');
});

check('Input to output / copyright footer alone does not establish a webpage publication date',()=>{
 const parsed=parseInput('U.S. Census Bureau. U.S. and world population clock. Copyright © 2026. https://www.census.gov/popclock/');
 assert.equal(parsed?.item?.issued,undefined);
 const imported=parseInput(JSON.stringify(r.census));
 assert.equal(cite('apa',imported.item),'(U.S. Census Bureau, n.d.)');
});
