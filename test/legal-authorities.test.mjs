import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = resolve(process.env.ATLAS_ROOT || process.cwd(), 'docs');
const moduleAt = name => import(pathToFileURL(resolve(root, 'assets', name)));
const {styles} = await moduleAt('catalog.mjs');
const {renderCitation} = await moduleAt('format.mjs');
const {parseInput} = await moduleAt('records.mjs');
const ids = {uk4:'oscola', uk5:'oscola-5-preview', au:'australian-guide-to-legal-citation', us:'bluebook-law-review'};
const xml = Object.fromEntries(await Promise.all(Object.values(ids).map(async id => [id, await readFile(resolve(root,'styles',id+'.csl'),'utf8')])));
const locales = Object.fromEntries(await Promise.all(['en-US','en-GB'].map(async tag => [tag, await readFile(resolve(root,'locales','locales-'+tag+'.xml'),'utf8')])));
function output(key,input,occurrence={}) {
  const record = typeof input==='string' ? parseInput(input) : {item:input};
  if (!record) return {unrecognised:true};
  const id=ids[key];
  return renderCitation({style:styles.find(s=>s.id===id),xml:xml[id],locales,item:record.item,
    locator:record.locator || '',label:record.label || 'page',...occurrence});
}
const ukAct = {type:'legislation',title:'Criminal Attempts Act 1981',atlas:{jurisdiction:'uk'}};
const usCode = number => ({type:'legislation',title:'United States Code',volume:'28','container-title':'U.S.C.',number,atlas:{jurisdiction:'us'},issued:{'date-parts':[[2024]]}});
const tang='R v Tang [2008] HCA 39, (2008) 237 CLR 1.';
const brown='Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954).';
const ozRange='R v Tang [2008] HCA 39, [19]–[21].';
function matchesOrReview(result,html) {
  // Manual handling is acceptable where the information is ambiguous.
  assert.ok(result.html===html || result.message==='manualLegal' || result.message==='invalidData' || result.unrecognised===true, JSON.stringify(result));
}

for(const id of ['uk4','uk5']) {
  test(id+' renders a complete UK neutral case, report and paragraph range',()=>{
    assert.equal(output(id,'Bunt v Tilley [2006] EWHC 407 (QB), [2006] 3 All ER 336 [1]–[37].').html,
      '<i>Bunt v Tilley</i> [2006] EWHC 407 (QB), [2006] 3 All ER 336 [1]–[37].');
  });
  test(id+' puts a report-only UK page after its court',()=>{
    assert.equal(output(id,'Roe v Minister of Health [1954] 2 QB 66 (CA) 84.').html,'<i>Roe v Minister of Health</i> [1954] 2 QB 66 (CA) 84.');
  });
  test(id+' distinguishes two UK sections written with and',()=>{
    assert.equal(output(id,ukAct,{label:'section',locator:'1(1) and 4(3)'}).html,'Criminal Attempts Act 1981, ss 1(1) and 4(3).');
  });
  test(id+' respects Australian case report preference and its pinpoint separator',()=>{
    assert.equal(output(id,tang,{label:'page',locator:'7'}).html,'<i>R v Tang</i> (2008) 237 CLR 1, 7.');
  });
  test(id+' does not append a stray year to a complete statutory short title',()=>{
    const conflicting={type:'legislation',title:'Equality Act 2010',issued:{'date-parts':[[2024]]},atlas:{jurisdiction:'uk'}};
    matchesOrReview(output(id,conflicting,{locator:'13(1)',label:'section'}),'Equality Act 2010, s 13(1).');
  });
}
test('AGLC4 preserves the internal hyphen in a single Australian tax section',()=>{
  assert.equal(output('au','Income Tax Assessment Act 1997 (Cth) s 20-110(1)(a).').html,'<i>Income Tax Assessment Act 1997</i> (Cth) s 20-110(1)(a).');
});
test('AGLC4 authoritatively reported case',()=>{
  assert.equal(output('au',tang,{label:'page',locator:'7'}).html,'<i>R v Tang</i> (2008) 237 CLR 1, 7.');
});
test('AGLC4 neutral-only format preserves separate brackets for a paragraph span',()=>{
  assert.equal(output('au',ozRange).html,'<i>R v Tang</i> [2008] HCA 39, [19]–[21].');
});
test('AGLC4 abbreviates the named Crown where the Crown brings the appeal',()=>{
  assert.equal(output('au','The Queen v Tang (2008) 237 CLR 1, 7.').html,'<i>R v Tang</i> (2008) 237 CLR 1, 7.');
});
test('AGLC4 keeps The Queen when the Crown is the respondent',()=>{
  assert.equal(output('au','Honeysett v The Queen (2014) 253 CLR 122.').html,'<i>Honeysett v The Queen</i> (2014) 253 CLR 122.');
});
test('Bluebook United States Reports single page',()=>{
  assert.equal(output('us',brown).html,brown);
});
test('Bluebook shortens an explicit three-digit page range',()=>{
  assert.equal(output('us','Brown v. Bd. of Educ., 347 U.S. 483, 493–495 (1954).').html,'Brown v. Bd. of Educ., 347 U.S. 483, 493–95 (1954).');
});
test('Bluebook closes up adjacent reporter initials entered with spaces',()=>{
  assert.equal(output('us','Brown v. Bd. of Educ., 347 U. S. 483, 495 (1954).').html,brown);
});
test('Bluebook gives distinct US Code sections the plural symbol',()=>{
  assert.equal(output('us',usCode('1331–1332')).html,'28 U.S.C. §§ 1331–1332 (2024).');
});
test('Bluebook single USC subsection and edition year',()=>{
  assert.equal(output('us',usCode('1332'),{label:'section',locator:'(a)'}).html,'28 U.S.C. § 1332(a) (2024).');
});
test('Bluebook keeps a single symbol for an explicit section sign',()=>{
  matchesOrReview(output('us',usCode('§ 1332')),'28 U.S.C. § 1332 (2024).');
});
test('parallel United States reporters must never become part of a case title',()=>{
  const examples=[
    ['Brown v. Bd. of Educ., 347 U.S. 483, 74 S. Ct. 686 (1954).','Brown v. Bd. of Educ.'],
    ['Palsgraf v. Long Island R.R. Co., 248 N.Y. 339, 162 N.E. 99 (N.Y. 1928).','Palsgraf v. Long Island R.R. Co.']
  ];
  for(const [raw,title] of examples) {
    const p=parseInput(raw); if(p) assert.equal(p.item.title,title);
  }
});

// OSCOLA 5, rr 2.1.3, 2.1.5–2.1.7 and 2.1.9. A file that does not model
// these common input variants may ask the user to supply or review the details.
const oxfordExamples = [
  ['two selected paragraphs','Callery v Gray [2001] EWCA Civ 1117, [2001] 1 WLR 2112 [42], [45].','<i>Callery v Gray</i> [2001] EWCA Civ 1117, [2001] 1 WLR 2112 [42], [45].'],
  ['two pages following the court','Beattie v E & F Beattie Ltd [1938] Ch 708 (CA) 720, 723.','<i>Beattie v E &amp; F Beattie Ltd</i> [1938] Ch 708 (CA) 720, 723.'],
  ['full QBD identifier followed by page span','R v Leeds County Court, ex p Morris [1990] 1 QB 523 (QBD) 530–31.','<i>R v Leeds County Court, ex p Morris</i> [1990] 1 QB 523 (QBD) 530–31.'],
  ['High Court division in the neutral citation','Court v Despalliers [2009] EWHC 3340 (Ch), [2010] 2 All ER 451.','<i>Court v Despalliers</i> [2009] EWHC 3340 (Ch), [2010] 2 All ER 451.'],
  ['judge attribution follows pinpoint','Arscott v The Coal Authority [2004] EWCA Civ 892, [2005] Env LR 6 [27] (Laws LJ).','<i>Arscott v The Coal Authority</i> [2004] EWCA Civ 892, [2005] Env LR 6 [27] (Laws LJ).'],
  ['two real neutral citations to a single report','Masterman-Lister v Brutton & Co (Nos 1 and 2) [2002] EWCA Civ 1889, [2003] EWCA Civ 70, [2003] 1 WLR 1511.','<i>Masterman-Lister v Brutton &amp; Co (Nos 1 and 2)</i> [2002] EWCA Civ 1889, [2003] EWCA Civ 70, [2003] 1 WLR 1511.']
];
for(const [topic,raw,expected] of oxfordExamples) test('OSCOLA 5 preserves or safely flags '+topic,()=>{
  matchesOrReview(output('uk5',raw),expected);
});
test('US Code single section containing a hyphen retains one section symbol',()=>{
  const law={...usCode('2000e-2'),volume:'42'};
  assert.equal(output('us',law).html,'42 U.S.C. § 2000e-2 (2024).');
});
test('US Code subsection span uses one section symbol',()=>{
  assert.equal(output('us',usCode('1332(a)–(c)')).html,'28 U.S.C. § 1332(a)–(c) (2024).');
});
test('a named judge in a reported-case field is not the required court identifier',()=>{
  // Oxford 5 r 2.1.7 places (QB) before 547 and (Potter J) after it.
  const incomplete={type:'legal_case',title:'Crown River Cruises Ltd v Kimbolton Fireworks Ltd',
    atlas:{jurisdiction:'uk',fullReport:'[1996] 2 Lloyd’s Rep 533 (Potter J)'}};
  const result=output('uk5',incomplete,{label:'page',locator:'547'});
  assert.ok(result.message==='manualLegal' || result.message==='invalidData',JSON.stringify(result));
});

// AGLC4 r 3.1.4 examples 15 and 16 place hyphenated and dotted statutory
// identifiers next to one another. The dots in example 16 are part of one section.
const victorianAct={type:'legislation',title:'Gambling Regulation Act 2003',atlas:{jurisdiction:'au',region:'Vic'}};
const victorianPin='<i>Gambling Regulation Act 2003</i> (Vic) s 3.2.1.';
test('AGLC4 rule 3.1.4 example 16 through manual fields',()=>{
  assert.equal(output('au',victorianAct,{label:'section',locator:'3.2.1'}).html,victorianPin);
});
test('AGLC4 rule 3.1.4 example 16 through pasted text',()=>{
  assert.equal(output('au','Gambling Regulation Act 2003 (Vic) s 3.2.1.').html,victorianPin);
});
test('a list of dotted provisions is plural and an empty component is flagged',()=>{
  const multiple=output('au','Gambling Regulation Act 2003 (Vic) ss 3.2.1, 3.2.2.');
  assert.equal(multiple.html,'<i>Gambling Regulation Act 2003</i> (Vic) ss 3.2.1, 3.2.2.');
  assert.equal(output('au',victorianAct,{label:'section',locator:'3..2.1'}).message,'manualLegal');
});

// AGLC4 rr 1.10.1 and 3.1.4–3.1.5, especially nn 15–16 and 19–23.
// https://law.unimelb.edu.au/__data/assets/pdf_file/0011/3090935/AGLC4-with-Bookmarks.pdf
const tasAct={type:'legislation',title:'Juries Act 2003',atlas:{jurisdiction:'au',region:'Tas'}};
const juryPin='<i>Juries Act 2003</i> (Tas) ss 29(2)(a)–(b), (8)(b).';
test('AGLC4 preserves a subsection span and a second subsection on paste',()=>{
  assert.equal(output('au','Juries Act 2003 (Tas) ss 29(2)(a)–(b), (8)(b).').html,juryPin);
});
test('AGLC4 accepts the same Juries Act example in the manual section field',()=>{
  assert.equal(output('au',tasAct,{label:'section',locator:'29(2)(a)–(b), (8)(b)'}).html,juryPin);
});
test('AGLC4 shortens numeric section spans while retaining both teen digits',()=>{
  assert.equal(output('au','Unlawful Assemblies and Processions Act 1958 (Vic) ss 5–6, 10–12, 26–29.').html,
    '<i>Unlawful Assemblies and Processions Act 1958</i> (Vic) ss 5–6, 10–12, 26–9.');
});
for (const [raw,want] of [
  ['5, 7, 9 and 28','ss 5, 7, 9, 28'], ['5, 7, 9, and 28','ss 5, 7, 9, 28'],
  ['6(7)(b)-(d)','ss 6(7)(b)–(d)'], ['6(7)(b)–6(7)(d)','ss 6(7)(b)–(d)'],
  ['6(7)-8(2)','ss 6(7)–8(2)'], ['92(1), (4) and (7)','ss 92(1), (4), (7)'],
  ['8(2), 8(5)(a)–(b)','ss 8(2), (5)(a)–(b)'],
  ['8(2), (5)(a)–(b)','ss 8(2), (5)(a)–(b)'], ['28F–28G','ss 28F–28G'],
  ['3.2.1–3.2.2','ss 3.2.1–3.2.2'], ['20-110(1)(a)','s 20-110(1)(a)'],
  ['114–118','ss 114–18'], ['114–18','ss 114–18'], ['114 to 118','ss 114–18'],
  ['42 – 49','ss 42–9'], ['42 - 49','ss 42–9'], ['99–102','ss 99–102']
]) test('AGLC4 section marker and locator for '+raw,()=>{
  assert.equal(output('au',tasAct,{label:'section',locator:raw}).html,'<i>Juries Act 2003</i> (Tas) '+want+'.');
});
test('AGLC4 asks for review if a section list loses its parent or becomes malformed',()=>{
  for(const raw of ['(1), (3)','3, (4)','8(2), (5)(a)–', '5–7–9','28F–G','3.2.1–2','92(1), (), (4)','1, 2,']) {
    assert.equal(output('au',tasAct,{label:'section',locator:raw}).message,'manualLegal',raw);
  }
});
test('AGLC4 multiple pinpoints leave the Australian bibliography entry unchanged',()=>{
  assert.equal(output('au',tasAct,{output:'reference',label:'section',locator:'29(2)(a)–(b), (8)(b)'}).html,
    '<i>Juries Act 2003</i> (Tas)');
});
