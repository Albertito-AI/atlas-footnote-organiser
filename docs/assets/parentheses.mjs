import {sourceJurisdiction} from './records.mjs';

const academic=new Map([
  ['apa','https://apastyle.apa.org/style-grammar-guidelines/citations/quotations/index'],
  ['modern-language-association','https://style.mla.org/in-text-citations-overview/'],
  ['chicago-author-date','https://www.chicagomanualofstyle.org/tools_citationguide/citation-guide-2.html'],
  ['harvard-university-of-leeds','https://library.leeds.ac.uk/info/1402/referencing/50/leeds-harvard-introduction']
]);
export function parenthesisMode(style,item,output) {
  if (output!=='cite' || !item?.title?.trim()) return '';
  if (item.type==='legal_case' || item.type==='legislation')
    return style.id==='bluebook-law-review' && item.type==='legal_case' && sourceJurisdiction(item)==='us' ? 'legal' : '';
  if (style.id==='nlm-citation-sequence') return 'numeric';
  return academic.has(style.id) ? 'standard' : '';
}
export function parenthesisAuthority(style) {
  if (style.id==='bluebook-law-review') return 'https://www.law.georgetown.edu/academics/wp-content/uploads/sites/58/2026/07/Parentheticals_2026.pdf';
  return academic.get(style.id) || style.guide;
}
export function explanatoryPhrase(input) {
  let phrase=String(input || '').trim();
  if (!phrase) return '';
  let depth=0,closesAt=-1;
  for (const [i,ch] of Array.from(phrase).entries()) {
    if (ch==='(') depth++;
    if (ch===')') {if (--depth<0) return null;if (depth===0 && closesAt<0) closesAt=i;}
  }
  if (depth!==0 || phrase.length>500 || /[\r\n]/u.test(phrase)) return null;
  if (phrase[0]==='(' && closesAt===Array.from(phrase).length-1) phrase=phrase.slice(1,-1).trim();
  return !phrase || /[.!?。！？]$/u.test(phrase) ? null : phrase;
}

// Use citeproc's own author suppression, including its translated locator labels.
// APA separates the year after the name from the location after a short quotation.
export function namedRecommendation(style,item,locator,preview) {
  if (!item.author?.length) return {};
  if (style.id==='modern-language-association' && !locator) return {advice:'namedMlaEmpty'};
  const good=text=>typeof text==='string' && text.trim() && !/NO_PRINTED_FORM|STYLE ERROR/iu.test(text);
  if (style.id==='apa') {
    const year=preview(false);
    if (!good(year)) return {};
    const parts=[{label:'yearAfter',html:year}];
    if (locator) {
      const combined=preview(true),base=/^([（(])(.+)([)）])$/u.exec(year);
      if (!good(combined) || !base || !combined.startsWith(base[1]+base[2]) || !combined.endsWith(base[3])) return {};
      const suffix=combined.slice(base[1].length+base[2].length,-base[3].length);
      const loc=/^[,，、،]\s*(.+)$/u.exec(suffix);
      if (!loc) return {};
      parts.push({label:'locatorAfter',html:base[1]+loc[1]+base[3]});
    }
    return {parts};
  }
  const form=preview(true);
  if (!good(form)) return {};
  return {parts:[{label:'named',html:form}],...(style.id==='modern-language-association'?{advice:'multipleWorks'}:{})};
}
