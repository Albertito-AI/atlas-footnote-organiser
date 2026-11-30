export const repository = 'https://github.com/Albertito-AI/atlas-footnote-organiser';
const chicago = 'https://www.chicagomanualofstyle.org/tools_citationguide.html';
const oxford = 'https://www.law.ox.ac.uk/oscola';
const pinned = 'https://github.com/citation-style-language/styles/blob/2af1e5307375f5471e6c20a4050af5f5e41aacf2/';
const rows = [
  ['chicago-notes-bibliography', 'Chicago 18 · Notes & bibliography', 'note', chicago],
  ['oscola-5-preview', 'OSCOLA 5 · Community preview', 'note', oxford],
  ['oscola', 'OSCOLA 4', 'note', oxford],
  ['bluebook-law-review', 'Bluebook · Law Review (CSL)', 'note', 'https://guides.library.harvard.edu/law/bluebook'],
  ['australian-guide-to-legal-citation', 'AGLC 4', 'note', 'https://law.unimelb.edu.au/mulr/aglc'],
  ['apa', 'APA 7', 'text', 'https://apastyle.apa.org/style-grammar-guidelines/citations'],
  ['modern-language-association', 'MLA 9', 'text', 'https://style.mla.org/in-text-citations-overview/'],
  ['chicago-author-date', 'Chicago 18 · Author-date', 'text', chicago],
  ['harvard-university-of-leeds', 'Harvard · University of Leeds', 'text', 'https://library.leeds.ac.uk/info/1402/referencing/50/leeds-harvard-introduction'],
  ['ieee', 'IEEE', 'numeric', 'https://journals.ieeeauthorcenter.ieee.org/wp-content/uploads/sites/7/IEEE_Reference_Guide.pdf'],
  ['nlm-citation-sequence', 'Vancouver · NLM citation-sequence', 'numeric', 'https://www.nlm.nih.gov/bsd/uniform_requirements.html'],
  ['china-national-standard-gb-t-7714-2025-numeric', 'GB/T 7714–2025 · 顺序编码制', 'numeric', 'https://openstd.samr.gov.cn/bzgk/std/newGbInfo?hcno=C6CE52E55AC09B9C79A20AEA77CEDD14']
];
export const styles = rows.map(([id, name, mode, guide]) => ({
  id, name, mode, guide,
  definition: id === 'oscola-5-preview'
    ? 'https://github.com/veale/styles/blob/51c0b6ea791e09cd3974b5349fed829888b14b55/oscola.csl'
    : pinned + id + '.csl'
}));
export const locales = {
  'en-US': 'English (US)', 'en-GB': 'English (UK)', 'zh-CN': '中文（简体）',
  'zh-TW': '中文（繁體）', 'th-TH': 'ไทย', 'es-ES': 'Español', 'fr-FR': 'Français',
  'id-ID': 'Bahasa Indonesia', ar: 'العربية', 'pt-BR': 'Português (Brasil)',
  'de-DE': 'Deutsch', 'ja-JP': '日本語', 'nl-NL': 'Nederlands'
};
export const kinds = {
  'article-journal': 'article', article: 'repositoryPaper', book: 'book', chapter: 'chapter', webpage: 'web',
  report: 'report', legal_case: 'case', legislation: 'statute'
};
export const locatorLabels = ['page', 'paragraph', 'section', 'chapter'];
export const examples = {
  article: {
    name: 'exampleArticle', raw: 'Baron, N. S. (2013). Redefining reading: The impact of digital communication media. PMLA, 128(1), 193–200. https://doi.org/10.1632/pmla.2013.128.1.193',
    item: { type:'article-journal', author:[{given:'Naomi S.',family:'Baron'}], title:'Redefining reading: The impact of digital communication media', 'container-title':'PMLA', 'container-title-short':'PMLA', volume:'128', issue:'1', page:'193–200', issued:{'date-parts':[[2013,1]]}, DOI:'10.1632/pmla.2013.128.1.193', language:'en' },
    label:'page', locator:'194', style:'chicago-notes-bibliography'
  },
  book: {
    name:'exampleBook', raw:'Elinor Ostrom, Governing the Commons: The Evolution of Institutions for Collective Action (Cambridge University Press 1990).',
    item:{type:'book',author:[{given:'Elinor',family:'Ostrom'}],title:'Governing the commons: The evolution of institutions for collective action',publisher:'Cambridge University Press','publisher-place':'Cambridge',issued:{'date-parts':[[1990]]}, DOI:'10.1017/CBO9780511807763', language:'en'},
    label:'page', locator:'', style:'chicago-notes-bibliography'
  },
  uk: {
    name:'exampleUK', raw:'Patel v Mirza [2016] UKSC 42, [2017] AC 467 [120].',
    item:{type:'legal_case',title:'Patel v Mirza',issued:{'date-parts':[[2016]]},authority:'UKSC',number:'42',volume:'[2017]','container-title':'AC',page:'467',atlas:{jurisdiction:'uk',neutral:'[2016] UKSC 42',fullReport:'[2017] AC 467'}},
    label:'paragraph',locator:'120',style:'oscola-5-preview'
  },
  us: {
    name:'exampleUS', raw:'Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954).',
    item:{type:'legal_case',title:'Brown v. Bd. of Educ.',issued:{'date-parts':[[1954]]},volume:'347','container-title':'U.S.',page:'483',atlas:{jurisdiction:'us'}},
    label:'page',locator:'495',style:'bluebook-law-review'
  }
};
