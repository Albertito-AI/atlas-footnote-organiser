// Offline recognition of common full references. A successful parse is a draft
// for review. A short citation cannot identify the missing publication details.
const YEAR = '[12]\\d{3}';
const PAGE = '[A-Za-z]?\\d+(?:\\s*[-–—]\\s*[A-Za-z]?\\d+)?';
const PARAGRAPH = /^(?:at\s+)?\[(\d+[A-Za-z]?)\](?:\s*([-–—])\s*\[(\d+[A-Za-z]?)\])?$/i;
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const groupWord = /\b(?:universit(?:y|ies)|institut(?:e|ion)|organi[sz]ation|department|ministry|committee|association|council|commission|foundation|society|agency|office|academy|bureau|cent(?:re|er)|united nations|world bank|government|collaboration|working group|research group)\b/i;
const publisherWord = /\b(?:press|publish(?:er|ers|ing)|books|editions|verlag|routledge|wiley|bloomsbury|springer|elsevier|macmillan|penguin|picador|pearson|sage|harpercollins|oup|cup)\b/i;
const particle = /^(?:al|bin|binti|da|de|del|della|den|der|di|dos|du|el|la|le|van|von|y)$/i;
const yearDate = year => ({ 'date-parts': [[Number(year)]] });
const lastStop = text => text.trim().replace(/\.$/u, '').trimEnd();
const fields = (type, title, author, issued) => ({ type, title, author, issued });

function dateParts(value) {
  const match = value.match(/\b([12]\d{3})(?:[a-z])?\b/i);
  if (!match) return null;
  const parts = [Number(match[1])];
  const rest = value.slice(0, match.index) + ' ' + value.slice(match.index + match[0].length);
  const month = rest.match(/\b([a-z]{3,9})\b/i);
  const index = month && months.indexOf(month[1].toLowerCase().slice(0, 3));
  if (month && index >= 0) {
    parts.push(index + 1);
    const day = rest.match(/\b([0-3]?\d)\b/);
    if (day && Number(day[1]) >= 1 && Number(day[1]) <= 31) parts.push(Number(day[1]));
  }
  return { 'date-parts': [parts] };
}

function singleName(value, mode) {
  const name = value.trim();
  if (!name || name.length > 200 || /[():;!?]/u.test(name)) return null;
  if (groupWord.test(name)) return { literal: name };
  if (!/^[\p{L}\p{M}.'’ʼ\-\s]+$/u.test(name)) return null;
  // A script does not identify a person's surname or a language's name order.
  if (/[^\p{Script=Latin}\p{M}\p{P}\s]/u.test(name)) return { literal: name };
  const words = name.split(/\s+/u);
  if (words.length === 1) return /^[A-Z]{2,}$/.test(name) ? { literal: name } : { family: name };
  if (words.length > 8) return null;
  if (mode === 'vancouver') {
    const parts = /^(.+?)\s+([A-Z](?:\s?[A-Z]){0,4})$/u.exec(name);
    if (!parts) return null;
    return { family: parts[1], given: [...parts[2].replaceAll(' ', '')].map(ch => ch + '.').join(' ') };
  }
  if (words.some(w => !/^[\p{Lu}\p{Lt}]/u.test(w) && !particle.test(w))) return null;
  if (/^\p{Lu}\.?$/u.test(words.at(-1))) return null;
  let familyStart = words.length - 1;
  while (familyStart > 1 && particle.test(words[familyStart - 1])) familyStart--;
  return { family: words.slice(familyStart).join(' '), given: words.slice(0, familyStart).join(' ') };
}

function names(value, mode = 'normal') {
  const source = value.trim().replace(/,\s*$/, '');
  if (!source || source.length > 1000 || /\bet\s+al\b|[…]|\.{3}/i.test(source)) return null;
  // Keep connecting words inside corporate names, e.g. Department of Health and Social Care.
  if (groupWord.test(source) && !source.includes(',') && !source.includes(';')) {
    const groups = source.split(/\s+(?:and|&)\s+/iu);
    if (groups.length === 1 || !groups.every(part => groupWord.test(part))) return [{ literal: source }];
  }
  const entries = source.split(/\s*;\s*|,?\s+(?:and|&)\s+/iu);
  // In a natural-order list the last person follows a conjunction without
  // a comma between their given and family names. Inverted names retain one.
  if (entries.length > 1 && !entries.at(-1).includes(',') && mode === 'normal') {
    const people = entries.flatMap(entry => entry.split(/\s*,\s*/u)).map(token => singleName(token, mode));
    if (people.every(person => person && (person.given || person.literal))) return people;
  }
  const result = [];
  for (const entry of entries) {
    const tokens = entry.split(/\s*,\s*/).filter(Boolean);
    if (tokens.length === 1 || mode === 'vancouver') {
      for (const token of tokens) {
        const person = singleName(token, mode);
        if (!person) return null;
        result.push(person);
      }
      continue;
    }
    if (tokens.length % 2) return null;
    for (let i = 0; i < tokens.length; i += 2) {
      const [family, given] = tokens.slice(i, i + 2);
      if (![family, given].every(x => /^[\p{L}\p{M}.'’ʼ\-\s]+$/u.test(x) && x.length < 110)) return null;
      if (groupWord.test(family) || groupWord.test(given)) return null;
      result.push({ family, given });
    }
  }
  return result.length ? result : null;
}

export function doiFromUrl(value) {
  if (/\s/u.test(value) || !/^https?:\/\/(?:dx\.)?doi\.org\//iu.test(value)) return '';
  try {
    const id = decodeURIComponent(new URL(value).pathname.slice(1));
    return /^10\.\d{4,9}\/[^\s<>"]+$/iu.test(id) ? id : '';
  } catch { return ''; }
}

function tailLink(text) {
  const match = /(?:\s+|^)(?:<)?(?:doi\s*:\s*(10\.\d{4,9}\/[^\s<>]+)|(https?:\/\/[^\s<>]+))(?:>[.,]?)?$/iu.exec(text);
  if (!match) return { text, metadata: {} };
  let link = (match[1] || match[2]).replace(/[.,;>]+$/u, '');
  while (link.endsWith(')') && link.split(')').length > link.split('(').length) link = link.slice(0, -1);
  const doi = match[1] ? link : doiFromUrl(link);
  const metadata = doi ? { DOI: doi } : { URL: link };
  let before = text.slice(0, match.index).trimEnd().replace(/(?:available (?:at|from)\s*:|[,;])$/iu, '').trimEnd();
  const accessed = /\[Accessed\s+([^\]]+)\]\.?$/iu.exec(before);
  if (accessed) {
    const accessDate = dateParts(accessed[1]);
    if (accessDate) metadata.accessed = accessDate;
    before = before.slice(0, accessed.index).trimEnd();
  }
  const retrieved = /\bRetrieved\s+([a-z]{3,9}\s+\d{1,2},\s+[12]\d{3}|\d{1,2}\s+[a-z]{3,9}\s+[12]\d{3}),?\s+from$/iu.exec(before);
  if (retrieved) {
    const date = dateParts(retrieved[1]);
    if (date?.['date-parts'][0].length === 3) {
      metadata.accessed = date;
      before = before.slice(0, retrieved.index).trimEnd();
    }
  }
  return { text: before, metadata };
}

// Clipboard text can contain a Markdown link whose label repeats its URL.
// Leave conflicting visible URLs and destinations intact for review.
export function unwrapCitationLinks(text) {
  return text.replace(/\[(https?:\/\/[^\s\]]+)\]\(<?\1>?\)/gu, '$1')
    .replace(/\[(?:SSRN|abstract|DOI)\]\((https?:\/\/[^\s()<>]+)\)/giu, '$1');
}

// Offer an explicit registry lookup only if an unrecognised reference ends
// with one unambiguous DOI. A correction or withdrawal can cite a second
// version whose registry record differs from the work described in the paste.
export function trailingCitationDoi(input) {
  if (!input || input.length > 12000 || multipleReferences(input)) return '';
  const clean = unwrapCitationLinks(input.trim());
  if (/^(?:[@{]|\[\s*\{|TY\s+-)|\]\(|\b(?:SSRN|withdrawn|withdrawal|retracted|retraction|erratum|corrigendum)\b/iu.test(clean)) return '';
  if ((clean.match(/\b10\.\d{4,9}\//gu) || []).length !== 1) return '';
  const {text, metadata} = tailLink(clean.replace(/\s+(10\.\d{4,9}\/\S+)$/u, ' doi: $1'));
  return text && !/https?:\/\//iu.test(text) ? metadata.DOI || '' : '';
}

const ssrnMarker = /\bavailable\s+at\s+SSRN\s*:\s*/iu;
const ssrnName = String.raw`[\p{L}\p{M}.’ʼ'-]+(?:\s+(?!and\b)[\p{L}\p{M}.’ʼ'-]+)*`;
const ssrnPerson = ssrnName + ',\\s*' + ssrnName;
const ssrnByline = new RegExp('^(' + ssrnPerson + '(?:,?\\s+(?:and|&)\\s+' + ssrnPerson + ')*),\\s*(.+)$', 'iu');
const monthName = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const monthDay = '(?:0?[1-9]|[12]\\d|3[01])';
const datedMonth = monthName + '(?:\\s+' + monthDay + ')?[,\\s]+';
const datedDay = monthDay + '\\s+' + monthName + '\\s+';
const ssrnDate = new RegExp('\\s*\\(((?:' + datedMonth + '|' + datedDay + ')?' + YEAR + ')\\)[.,]?$', 'iu');

function ssrnIdentifiers(footer) {
  const metadata = {};
  let abstractId;
  const links = lastStop(footer).split(/\s+or\s+/iu);
  if (links.length > 2) return null;
  for (const entry of links) {
    const link = entry.trim().replace(/^<(.+)>$/u, '$1');
    const doi = /^(?:(?:https?:\/\/(?:dx\.)?doi\.org\/)|(?:doi:\s*)?)(10\.2139\/ssrn\.(\d+))$/iu.exec(link);
    const abstract = /^https?:\/\/(?:www\.)?ssrn\.com\/abstract=(\d+)\/?(?:[?#][^\s<>]*)?$/iu.exec(link)
      || /^https?:\/\/(?:papers\.)?ssrn\.com\/sol3\/papers\.cfm\?abstract_id=(\d+)(?:[&#][^\s<>]*)?$/iu.exec(link);
    const id = doi?.[2] || abstract?.[1];
    if (!id || (abstractId && abstractId !== id)) return null;
    abstractId = id;
    if (doi) metadata.DOI = doi[1].toLowerCase();
    else metadata.URL = 'https://ssrn.com/abstract=' + id;
  }
  return metadata;
}

function ssrnPaper(text) {
  const unquoted = text.replace(/^(?:"(.+)"|“(.+)”|'(.+)'|‘(.+)’)\.?$/u,
    (_, straight, curly, single, curlySingle) => straight || curly || single || curlySingle);
  const parts = unquoted.replace(/^suggested citation:\s*/iu, '').split(ssrnMarker);
  if (parts.length !== 2) return null;
  const metadata = ssrnIdentifiers(parts[1]);
  if (!metadata) return null;
  const head = parts[0].trimEnd();
  const date = ssrnDate.exec(head);
  const byline = date && ssrnByline.exec(head.slice(0, date.index).trimEnd());
  const author = byline && names(byline[1]);
  if (author) {
    // The date printed in an SSRN citation can precede the repository posting.
    return { item: { ...fields('article', byline[2], author, dateParts(date[1])), publisher: 'SSRN', ...metadata } };
  }
  // A published journal reference can use SSRN merely as its access link.
  const published = ordinaryReference(head);
  if (published?.item.type !== 'article-journal') return null;
  if (published.item.DOI && metadata.DOI && published.item.DOI.toLowerCase() !== metadata.DOI) return null;
  return { ...published, item: { ...metadata, ...published.item } };
}

function withLocator(item, value, label = 'page') {
  return value ? { item, label, locator: value.trim() } : { item };
}

const isCaseName = name => /(?:\s(?:v\.?|vs\.?)\s|^(?:Re |In re |Ex parte ))/iu.test(name);
const usCite = new RegExp('^(.+?),?\\s+(\\d{1,4})\\s+(U\\.\\s*S\\.|S\\.\\s*Ct\\.|L\\.\\s*Ed\\.(?:\\s*2d)?|F\\.\\s*Supp\\.(?:\\s*(?:2d|3d))?|F\\.\\s*(?:2d|3d|4th|App[’\']x)|F\\.|[AP]\\.(?:2d|3d)?|N\\.[EW]\\.(?:2d|3d)?|S\\.[EW]\\.(?:2d|3d)?|N\\.W\\.(?:2d|3d)?|So\\.(?:\\s*(?:2d|3d))?)\\s+(\\d+)(?:,\\s*(' + PAGE + '))?\\s+\\((?:([^()]*)\\s+)?(' + YEAR + ')\\)$', 'iu');
const neutralPattern = /\[([12]\d{3})\]\s+(UKSC|UKHL|EWCA (?:Civ|Crim)|EWHC|EWFC|UKUT|UKFTT|CSIH|CSOH|NICA|NIQB|NIKB|HCA|FCAFC|FCA|NSWCA|NSWCCA|NSWSC|VSCA|VSC|QCA|QSC|WASCA|WASC|SASCA|SASC|TASSC|ACTCA|ACTSC|NTCA|NTSC)\s+(\d+)(?:\s+\((?:Admin|Ch|KB|QB|Fam|Comm|TCC|Pat|IPEC|Costs|Admlty|AAC|IAC|LC|TC|HESC)\))?/u;
const australianCourt = /^(?:HCA|FCA|NSW|VS[CA]|Q[CS]|WA|SA|TAS|ACT|NT)/u;
const reportPattern = /(\[[12]\d{3}\]|\([12]\d{3}\))\s+(?:(\d+)\s+)?(AC|WLR|All ER|QB|KB|Ch|Fam|ICR|IRLR|Cr App R|SLT|SC|CLR|FCR|NSWLR|VR|Qd R|WAR|SASR|ALR|ALJR)\s+(\d+)/u;
const australianReport = /^(?:CLR|FCR|NSWLR|VR|Qd R|WAR|SASR|ALR|ALJR)$/u;
const singaporeNeutral = /\[([12]\d{3})\]\s+(SGCA|SGHC(?:\([AI]\)|R)?)\s+(\d+)/u;
const singaporeReport = /(\[[12]\d{3}\])\s+(\d+)\s+(SLR(?:\s?\(R\))?)\s+(\d+)/u;
export function validSingaporeCaseId(text, report) {
  return !!text && (report ? singaporeReport : singaporeNeutral).exec(text)?.[0] === text;
}

function caseReference(text) {
  const us = usCite.exec(text);
  if (us && isCaseName(us[1])) {
    const [, title, volume, reporter, page, locator, court, year] = us;
    if (/,\s*\d+\s+[A-Za-z][\w.’'\s]*\s+\d+\b/u.test(title)) return null;
    const item = { type: 'legal_case', title: title.replace(/,$/, ''), volume, 'container-title': reporter, page, issued: yearDate(year), atlas: { jurisdiction: 'us' } };
    if (court) { item.authority = court; item.atlas.court = court; }
    return withLocator(item, locator);
  }
  const neutral = neutralPattern.exec(text) || singaporeNeutral.exec(text);
  const report = reportPattern.exec(text) || singaporeReport.exec(text);
  const first = [neutral, report].filter(Boolean).sort((a, b) => a.index - b.index)[0];
  if (!first) return null;
  const title = text.slice(0, first.index).replace(/[,;\s]+$/u, '');
  if (!isCaseName(title) || /[\[(][12]\d{3}[\])]\s+(?:\d+\s+)?[A-Z][\w().]*\s+\d+/u.test(title)) return null;
  const neutralCountry = neutral && (neutral[2].startsWith('SG') ? 'sg' : australianCourt.test(neutral[2]) ? 'au' : 'uk');
  const reportCountry = report && (report[3].startsWith('SLR') ? 'sg' : australianReport.test(report[3]) ? 'au' : 'uk');
  if (neutralCountry && reportCountry && neutralCountry !== reportCountry) return null;
  const jurisdiction = neutralCountry || reportCountry;
  const item = { type: 'legal_case', title, atlas: { jurisdiction } };
  let tail = text.slice(first.index);
  for (const part of [neutral, report].filter(Boolean).sort((a, b) => a.index - b.index)) {
    tail = tail.replace(/^[,;\s]+/u, '');
    if (!tail.startsWith(part[0])) return null;
    tail = tail.slice(part[0].length);
  }
  if (neutral) {
    item.atlas.neutral = neutral[0]; item.issued = yearDate(neutral[1]);
    item.authority = neutral[2]; item.number = neutral[3];
  }
  if (report) {
    item.atlas.fullReport = report[0]; item.volume = report[2] || report[1];
    item['container-title'] = report[3]; item.page = report[4];
    // A report year can differ from the year of judgment. Preserve it in fullReport.
  }
  tail = tail.replace(/^[,;\s]+/u, '');
  if (jurisdiction === 'sg') tail = tail.replace(/^at\s+(?=\[)/iu, '');
  const court = /^\((HL|SC|CA|PC|HC|KB|QB|KBD|QBD|Ch D|Ch|Fam)\)(?:,?\s*|$)/u.exec(tail);
  if (court) { item.atlas.court = court[1]; item.authority ||= court[1]; tail = tail.slice(court[0].length); }
  if (!tail) return { item };
  const par = PARAGRAPH.exec(tail);
  if (par) return withLocator(item, par[1] + (par[3] ? par[2] + par[3] : ''), 'paragraph');
  if (/^\[\d+[a-z]?\](?:(?:,\s*|[-–])\[\d+[a-z]?\])+$/iu.test(tail)) return withLocator(item,tail.replace(/[\[\]]/gu,''),'paragraph');
  const page = new RegExp('^(?:at\\s+)?(' + PAGE + '(?:,\\s*' + PAGE + ')*)$', 'i').exec(tail);
  return page ? withLocator(item, page[1]) : null;
}

// These teaching examples can be recognised without a URL. Other bare Act
// titles need an explicit jurisdiction or an official legislation.gov.uk URL.
const knownUK = /^(?:Equality Act 2010|Human Rights Act 1998)$/u;
function statuteReference(text, url) {
  const m = /^(.+?\bAct ([12]\d{3}))(?:\s+\((UK|United Kingdom|Cth|NSW|Vic|Qld|WA|SA|Tas|ACT|NT)\))?(?:,?\s+(?:s{1,2}\.?|sections?)\s*(\d.*))?$/iu.exec(text);
  if (!m) return null;
  const [, title, year, place, locator] = m;
  const uk = /^(?:UK|United Kingdom)$/i.test(place || '') || (!place && ((!url && knownUK.test(title)) || /^https?:\/\/(?:www\.)?legislation\.gov\.uk\/ukpga\//i.test(url || '')));
  if (!uk && !place) return null;
  if (locator) {
    // An Australian list may continue with a subsection of the previous section.
    const parts=locator.split(uk ? /,\s*|\s+(?:and|to)\s+/iu : /,\s*(?:and\s+)?|\s+(?:and|to|[-–])\s+/iu);
    const valid=part=>/^\d[\da-z().–-]*$/iu.test(part) ||
      (!uk && /^(?:\([a-z\d]+\))+(?:[-–](?:\([a-z\d]+\))+)?$/iu.test(part));
    if (!parts.every(valid)) return null;
  }
  const atlas = uk ? { jurisdiction: 'uk' } : { jurisdiction: 'au', region: place };
  return withLocator({ type: 'legislation', title, issued: yearDate(year), atlas }, locator, 'section');
}

// Closing quotation marks may be followed by the journal or by publication data.
const quotePairs = { '“': '”', '‘': '’', '"': '"', '«': '»', '„': '“', "'": "'" };
function quoted(text) {
  const opening = /(?:^|[\s,])([“‘"«„'])/u.exec(text);
  if (!opening) return null;
  const start = opening.index + opening[0].length - 1;
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] !== quotePairs[opening[1]] || !/^[\s,.]/u.test(text.slice(i + 1))) continue;
    const title = text.slice(start + 1, i).trim().replace(/[,.]$/u, '');
    if (title) return { before: text.slice(0, start).trimEnd(), title, after: text.slice(i + 1).replace(/^[, .]+/u, '') };
  }
  return null;
}

const articleId = 'article(?:\\s+(?:no\\.?|number))?\\s*:?\\s+((?=[\\w.-]*\\d)[a-z\\d]+(?:[.-][a-z\\d]+)*)(?:\\s+\\[no pagination\\])?';
const volumesPages = new RegExp('(?:,\\s*|\\.\\s*|\\s+)(?:vol\\.?\\s*)?(\\d{1,5})(?:\\s*\\(([^()\\s]+)\\)|,?\\s+(?:no\\.?|issue)\\s+([\\w-]+))?\\s*[,.:]\\s*(?:' + articleId + '|(?:pp?\\.?\\s*)?(' + PAGE + '))$', 'iu');
// A full reference may place its final separator inside a closing quote.
const endTitle = value => value.trim().replace(/\.([”’"]?)$/u, '$1');
function titleAndContainer(text) {
  const q = quoted(text);
  if (q && !q.before && q.after) return [q.title, q.after];
  // Work back from the container so that a question or first sentence in
  // the article title survives. An initial or journal abbreviation can also
  // contain a full stop, as in "U.S. Department" or "J. Med. Ethics".
  const boundaries = [...text.matchAll(/[.!?][”’"]?\s+(?=[\p{Lu}\p{Lt}\p{Lo}])/gu)];
  for (const pos of boundaries.reverse()) {
    const end = pos.index + pos[0].trimEnd().length;
    const left = text.slice(0, end);
    if (/(?:^|[\s.“"])(?:\p{L}|Dr|Mr|Mrs|Ms|Prof|St|vs|fig|Am|Br|Int|Med|Sci|Res|Rev|Soc|Clin|Acad|Psychol|Educ|Biol|Chem|Phys|Econ)\.$/iu.test(left)) continue;
    return [endTitle(left), text.slice(end).trim()];
  }
  return null;
}

function journalRecord(author, title, journal, issued, volume, issue, page) {
  const item = fields('article-journal', title, author, issued);
  item['container-title'] = journal.trim();
  if (volume) item.volume = volume;
  if (issue) item.issue = issue;
  if (page) item.page = page;
  return item;
}

function bookPublication(text, requirePublisher) {
  let value = text.trim();
  if (/,\s*(?:pp?\.\s*)?[A-Za-z]?\d+\s*[-–—]\s*[A-Za-z]?\d+$/iu.test(value)) return null;
  const result = {};
  const edition = /^(\d+)(?:st|nd|rd|th)\s+(?:edn?\.?|edition),\s*/iu.exec(value);
  if (edition) { result.edition = edition[1]; value = value.slice(edition[0].length); }
  if (!value || /(?:^in\s|\b(?:vol\.|pp\.)|\d{4})/iu.test(value) ||
      /^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?$/iu.test(value)) return null;
  const place = /^([^:]{1,75}):\s+(.+)$/u.exec(value);
  if (place) { result['publisher-place'] = place[1]; value = place[2]; }
  if (requirePublisher && !place && !publisherWord.test(value) && !groupWord.test(value)) return null;
  result.publisher = value;
  return result;
}

function editedChapter(body, author, issued) {
  const marker = /([.!?][”’"]?)\s+In\s+(.+?)\s+\((?:Eds?\.?|editors?)\),\s+(.+)$/iu.exec(body);
  if (!marker) return null;
  const editor = names(marker[2]);
  const title = endTitle(body.slice(0, marker.index) + marker[1]);
  if (!editor || !title) return null;
  const imprint = titleAndContainer(marker[3]);
  if (!imprint || /[()]/u.test(imprint[1])) return null;
  let [container, publisher] = imprint;
  const info = /\s+\((?:(\d+)(?:st|nd|rd|th)\s+ed\.?(?:,\s*)?)?(?:pp?\.\s*([a-z]?\d+(?:\s*[-–—]\s*[a-z]?\d+)?))?\)$/iu.exec(container);
  if (info && (info[1] || info[2])) container = container.slice(0, info.index);
  else if (/\([^()]*\b(?:ed|pp?)\./iu.test(container)) return null;
  return {item:{...fields('chapter', title, author, issued), editor, 'container-title':container, publisher,
    ...(info?.[1] && {edition:info[1]}), ...(info?.[2] && {page:info[2]})}};
}

function authorDate(text, metadata) {
  const head = /^(.+?)\s*\(([12]\d{3}[a-z]?(?:,\s*[\p{L}\d .]+)?|n\.d\.)\)\s*[.,]?\s+(.+)$/iu.exec(text)
    || /^(.+?)(?:,\s*|\s+)([12]\d{3}[a-z]?)\.\s+(.+)$/u.exec(text);
  if (!head) return null;
  const byline = head[1].trimEnd();
  const author = names(groupWord.test(byline) || /^[A-Z]{2,}\.$/u.test(byline) ? lastStop(byline) : byline);
  if (!author) return null;
  const issued = dateParts(head[2]);
  const body = head[3].replace(/\.?\s+\[Online\]\.\s+/iu, ', ');
  if (/[.!?][”’"]?\s+In\s+.+?\((?:Eds?\.?|editors?)\)/iu.test(body)) return editedChapter(body, author, issued);
  const tail = volumesPages.exec(body);
  if (tail) {
    const parts = titleAndContainer(body.slice(0, tail.index));
    if (!parts || !parts.every(Boolean)) return null;
    const item = journalRecord(author, parts[0], parts[1], issued, tail[1], tail[2] || tail[3], tail[5]);
    if (tail[2] && !/\bvol\b/iu.test(tail[0]) && usesCompoundIssues(parts[1])) {
      item.issue=tail[1]+'('+tail[2]+')';
      delete item.volume;
    }
    if (tail[4]) item.number = tail[4];
    return { item };
  }
  const issueOnly=issueOnlyPages.exec(body);
  if (issueOnly) {
    const parts=titleAndContainer(body.slice(0,issueOnly.index));
    if (parts?.every(Boolean)) return {item:journalRecord(author,parts[0],parts[1],issued,'',(issueOnly[1] || issueOnly[2]).replace(/\s+/gu,''),issueOnly[3])};
  }
  // Some bibliographies supply just the journal and the published page range.
  // Keep the original pagination and leave unspecified numbers for review.
  const pagesOnly=/,\s*(?:pp?\.\s*)?([A-Za-z]?\d+\s*[-–—]\s*[A-Za-z]?\d+)$/iu.exec(body);
  if (pagesOnly) {
    const parts=titleAndContainer(body.slice(0,pagesOnly.index));
    if (parts?.every(Boolean) && !publisherWord.test(parts[1]) &&
        !/^(?:In\s|Retrieved\s)|\((?:Eds?\.?|editors?)\)|[:;]\s*\d/iu.test(parts[1])) {
      return {item:journalRecord(author,parts[0],parts[1],issued,'','',pagesOnly[1])};
    }
  }
  // A bare year and a link can also describe a book or a report. Recognise
  // website references when the date, byline and URL provide additional cues.
  if (metadata.URL && (head[2] === 'n.d.' || issued?.['date-parts'][0].length > 1 || metadata.accessed)) {
    if (/\bRetrieved\b|(?:^|\s)https?:\/\/|\b(?:report|paper)\s+(?:no\.?|number)\s+\d/iu.test(body)) return null;
    const parts = titleAndContainer(body);
    if (parts && !publisherWord.test(parts[1])) return {item:{...fields('webpage', parts[0], author, issued), 'container-title':parts[1]}};
    if (!parts && author.length === 1 && author[0].literal) return {item:fields('webpage', body, author, issued)};
  }
  const split = /^(.*?)[.]\s+([^.!?]+)$/u.exec(body);
  if (!split || /^(?:in\b|https?:)/i.test(split[2])) return null;
  const publication = bookPublication(split[2], true);
  if (!publication) return null;
  let title = split[1];
  const edition = /\s+\((\d+)(?:st|nd|rd|th)\s+ed\.?\)$/iu.exec(title);
  if (edition) { title = title.slice(0, edition.index); publication.edition = edition[1]; }
  return { item: { ...fields('book', title, author, issued), ...publication } };
}

const volumeLabel = '(?:vol(?:ume)?\\.?|том|т\\.)';
const issueLabel = '(?:no\\.?|issue|№|номер|випуск|вип\\.)';
const numberPart = '[\\p{L}\\d][\\p{L}\\d-]{0,11}';
const printedIssue = numberPart+'(?:\\s*\\(\\s*\\d{1,5}\\s*\\))?';
const issueOnlyPages = new RegExp('(?:,\\s*|\\.\\s*|\\s+)(?:\\(\\s*('+printedIssue+')\\s*\\)|'+issueLabel+'\\s*('+printedIssue+'))\\s*[,.:]\\s*(?:(?:pp?|с)\\.\\s*)?('+PAGE+')$','iu');
const journalNumbers = new RegExp('^(?<journal>.+?)(?:,\\s*|\\s+)(?:'+issueLabel+'\\s*(?<onlyIssue>'+printedIssue+')|(?:(?<label>'+volumeLabel+')\\s*)?(?<first>\\d{1,5})(?:\\s*\\(\\s*(?<second>'+numberPart+')\\s*\\)|,?\\s*'+issueLabel+'\\s*(?<marked>'+printedIssue+'))?)$','iu');
const chicagoPublication = new RegExp('^(.+?)(?:\\s+\\(([^()]*'+YEAR+')\\)\\s*[:,]|\\s*[/,]\\s*('+YEAR+')\\s*[,.:])\\s*(?:(?:pp?|с)\\.\\s*)?('+PAGE+')$','iu');
// The publisher's archive consistently numbers issues № 1(52), № 2(53), etc.
// https://il.ippi.org.ua/issue/archive . The convention applies across articles and years.
const compoundIssueJournals = new Set(['інформація і право','information and law']);
const usesCompoundIssues = journal=>compoundIssueJournals.has(journal.trim().toLowerCase());
function numberedJournal(author,title,publication,isNote) {
  const [,imprint,dated,year,pages]=publication;
  const numbers=journalNumbers.exec(imprint)?.groups;
  if (!numbers) return null;
  const {journal,label,first,second,marked,onlyIssue}=numbers;
  const item=journalRecord(author,title,journal,dateParts(dated || year),'','',isNote?'':pages);
  if (onlyIssue) item.issue=onlyIssue.replace(/\s+/gu,'');
  else if (second && !label && usesCompoundIssues(journal)) item.issue=first+'('+second+')';
  else if (second && !label) item.atlas={journalNumbering:first+'('+second+')'};
  else {
    item.volume=first;
    if (marked || second) item.issue=(marked || second).replace(/\s+/gu,'');
  }
  return withLocator(item,isNote?pages:'');
}
const oscolaJournal = new RegExp('^(?:\\((' + YEAR + ')\\)\\s+(\\d+)(?:\\(([^()]+)\\))?|\\[(' + YEAR + ')\\])\\s+(.+?)\\s+(' + PAGE + ')(?:,\\s*(' + PAGE + '))?$', 'iu');
const mlaJournal = new RegExp('^(.+?),\\s*vol\\.?\\s*(\\d+)(?:,\\s*no\\.?\\s*([\\w-]+))?,\\s*([^,]*' + YEAR + '),\\s*pp?\\.?\\s*(' + PAGE + ')$', 'iu');
const ieeeJournal = new RegExp('^(.+?),\\s*vol\\.?\\s*(\\d+)(?:,\\s*no\\.?\\s*([\\w-]+))?,\\s*pp?\\.?\\s*(' + PAGE + '),\\s*([^,]*' + YEAR + ')$', 'iu');
function noteNames(text) {
  if (!text.includes(',') && /^\p{Lu}[\p{L}’'-]+\s+[A-Z]{1,3}$/u.test(text)) return names(text, 'vancouver');
  return names(text);
}
function quotedJournal(text) {
  const q = quoted(text);
  if (!q || !q.before) return null;
  const isNote = q.before.endsWith(',');
  const author = noteNames(isNote ? q.before.slice(0, -1) : lastStop(q.before));
  if (!author) return null;
  const law = oscolaJournal.exec(q.after);
  if (law) return withLocator(journalRecord(author, q.title, law[5], yearDate(law[1] || law[4]), law[2], law[3], law[6]), law[7]);
  const ch = chicagoPublication.exec(q.after);
  if (ch) {
    const result=numberedJournal(author,q.title,ch,isNote);
    if (result) return result;
  }
  const mla = mlaJournal.exec(q.after);
  if (mla) return { item: journalRecord(author, q.title, mla[1], dateParts(mla[4]), mla[2], mla[3], mla[5]) };
  const ieee = ieeeJournal.exec(q.after);
  if (ieee) return { item: journalRecord(author, q.title, ieee[1], dateParts(ieee[5]), ieee[2], ieee[3], ieee[4]) };
  return null;
}

const medicalJournal = new RegExp('^(.+?)\\.\\s+(.+?)\\.\\s+(.+?)\\.\\s*(' + YEAR + '(?:\\s+[A-Za-z]{3,9}(?:\\s+\\d{1,2})?)?)\\s*;\\s*(\\d+)(?:\\(([^()]+)\\))?\\s*:\\s*(' + PAGE + ')$', 'iu');
function vancouverJournal(text) {
  const m = medicalJournal.exec(text);
  if (!m) return null;
  const author = names(m[1], 'vancouver');
  return author ? { item: journalRecord(author, m[2], m[3], dateParts(m[4]), m[5], m[6], m[7]) } : null;
}

const bookEnd = new RegExp('^(.+)\\s+\\(([^()]+?)(?:,?\\s+)(' + YEAR + ')\\)(?:,?\\s+(?:pp?\\.?\\s*)?(' + PAGE + '))?$', 'iu');
function nameTitle(head) {
  const commas = [...head.matchAll(/,\s+/gu)];
  for (const comma of commas) {
    const prefix = head.slice(0, comma.index);
    if (!/\s(?:and|&)\s/iu.test(prefix)) continue;
    const authors = names(prefix);
    if (authors?.length > 1 && authors.every(person => person.given || person.literal)) {
      return { author: authors, title: head.slice(comma.index + comma[0].length) };
    }
  }
  // An inverted bibliography entry can supply “Family, Given, Title”.
  const inverted = /^([^,\s]+),\s+([^,]+),\s+(.+)$/u.exec(head);
  if (inverted && /^[\p{Lu}\p{Lt}][\p{L}\p{M}.’' -]*$/u.test(inverted[2]) && inverted[2].split(' ').length <= 3 &&
      inverted[2].split(' ').every(w => /^[\p{Lu}\p{Lt}]/u.test(w))) {
    const author = names(inverted[1] + ', ' + inverted[2]);
    if (author) return { author, title: inverted[3] };
  }
  for (const comma of commas) {
    const author = noteNames(head.slice(0, comma.index));
    const title = head.slice(comma.index + comma[0].length);
    if (!author || /^(?:and |& |[\p{Lu}]\.(?:\s|$))/u.test(title)) continue;
    if (title && !/^(?:vol\.|no\.|pp\.)/i.test(title)) return { author, title };
  }
  return null;
}

function bookNote(text) {
  const match = bookEnd.exec(text);
  if (!match) return null;
  const publication = bookPublication(match[2], false);
  const head = nameTitle(match[1]);
  if (!publication || !head) return null;
  return withLocator({ ...fields('book', head.title, head.author, yearDate(match[3])), ...publication }, match[4]);
}

const bluebookJournal = new RegExp('^(.+),\\s+(\\d+)\\s+([\\p{L}][\\p{L}. &’\'-]+?)\\s+(' + PAGE + ')(?:,\\s*(' + PAGE + '))?\\s+\\((' + YEAR + ')\\)$', 'u');
function lawReviewJournal(text) {
  const m = bluebookJournal.exec(text);
  if (!m) return null;
  const head = nameTitle(m[1]);
  return head ? withLocator(journalRecord(head.author, head.title, m[3], yearDate(m[6]), m[2], '', m[4]), m[5]) : null;
}

function bibliographyBook(text) {
  const end = /\.\s+([^.!?]+?)[,;]\s+([12]\d{3})$/u.exec(text);
  if (!end) return null;
  const publication = bookPublication(end[1], true);
  if (!publication) return null;
  const head = text.slice(0, end.index);
  const separators = [...head.matchAll(/\.\s+/gu)];
  for (const m of separators) {
    const entry = head.slice(0, m.index);
    const title = head.slice(m.index + m[0].length);
    if (/^\p{Lu}\.\s/u.test(title) || !/^[\p{Lu}\p{Lt}\p{Lo}]/u.test(title)) continue;
    const author = noteNames(entry);
    if (author && (entry.includes(',') || /\s[A-Z]{1,3}$/u.test(entry))) return { item: { ...fields('book', title, author, yearDate(end[2])), ...publication } };
  }
  const parts = nameTitle(head);
  return parts ? { item: { ...fields('book', parts.title, parts.author, yearDate(end[2])), ...publication } } : null;
}

const chineseJournal = new RegExp('^(.+?)[,，]\\s*(' + YEAR + ')[,，]\\s*(\\d+)(?:[（(]([^()（）]+)[）)])?\\s*[:：]\\s*(' + PAGE + ')$', 'iu');
function gbReference(text) {
  const m = /^(.+?)[.。．]\s*(.+?)[［\[](J|M)(?:\/OL)?[］\]][.。．]\s*(.+)$/iu.exec(text);
  if (!m || /(?:[,，、]\s*等$|\bet\s+al\b)/iu.test(m[1])) return null;
  const author = m[1].split(/\s*[,，、]\s*/u).map(value => singleName(value, 'vancouver'));
  if (author.some(n => !n)) return null;
  if (m[3].toUpperCase() === 'J') {
    const ref = chineseJournal.exec(m[4]);
    return ref ? { item: journalRecord(author, m[2], ref[1], yearDate(ref[2]), ref[3], ref[4], ref[5]) } : null;
  }
  const pub = /^(.+?)[:：]\s*(.+?)[,，]\s*([12]\d{3})$/u.exec(m[4]);
  return pub ? { item: { ...fields('book', m[2], author, yearDate(pub[3])), 'publisher-place': pub[1], publisher: pub[2] } } : null;
}

export function multipleReferences(input) {
  const lines = input.trim().split(/\r?\n/u);
  if (lines.filter(line => /^\s*(?:\[\d{1,3}\]|\d{1,3}\.)\s*(?=\p{L})/u.test(line)).length > 1) return true;
  for (const end of input.matchAll(/\d+\s*[-–—]\s*[A-Za-z]?\d+(?:\.\s+|\s*\n\s*)/gu)) {
    const next=input.slice(end.index+end[0].length,end.index+end[0].length+500).replace(/\s+/gu,' ');
    const head=/^(.{1,400}?)\s*\((?:[12]\d{3}|n\.d\.)\)\.?\s+\S/u.exec(next) ||
      /^(.{1,400}?[.,])\s+[“‘"«„']/u.exec(next);
    if (head && (head[1].includes(',') || /\p{Lu}[\p{L}’'-]+\s+(?:\p{Lu}\.|[\p{Lu}][\p{L}’'-]+)/u.test(head[1])) && names(lastStop(head[1]))) return true;
  }
  const dates = [...input.matchAll(/\((?:[12]\d{3}[a-z]?(?:,\s*[\p{L}\d .]+)?|n\.d\.)\)\.?\s+(?=\S)/giu)];
  return dates.slice(1).some((date,index) => {
    const previous = dates[index];
    const between = input.slice(previous.index + previous[0].length, date.index).trimEnd();
    // Look for a fresh byline as well as a second year. A year in a title
    // or a parenthesised report year alone is insufficient evidence.
    for (const boundary of between.matchAll(/(?:[.!?;]\s+|\n\s*|https?:\/\/\S+\s+)/giu)) {
      const candidate = between.slice(boundary.index + boundary[0].length);
      if ((candidate.includes(',') || groupWord.test(candidate)) && names(candidate)) return true;
    }
    return false;
  });
}

function cleanReference(input) {
  let text=unwrapCitationLinks(input.normalize('NFC').trim()).replace(/\*([^*\n]+)\*/gu, '$1')
    .replace(/^(?:\[\d{1,3}\]\s*|\d{1,3}\.\s*(?=[\p{L}]))/u, '').replace(/\s+/gu, ' ');
  // A complete bibliography entry may itself have been quoted in a message.
  // Preserve quotation marks around the article title and the source's own punctuation.
  const end=quotePairs[text[0]], unpunctuated=lastStop(text);
  if (end && unpunctuated.endsWith(end)) text=unpunctuated.slice(1,-1).trim();
  return text;
}

// The known names and publication coordinates can identify a work, but an
// abbreviated byline must never enter the formatter as a complete author list.
export function abbreviatedJournal(input) {
  if (typeof input!=='string' || input.length>12000 || !/\bet\s+al\b/iu.test(input) || multipleReferences(input)) return null;
  const text=cleanReference(input);
  const markers=[...text.matchAll(/,?\s+et\s+al\b\.?/giu)];
  if (markers.length!==1 || ssrnMarker.test(text)) return null;
  const [marker]=markers;
  const byline=text.slice(0,marker.index).trim();
  if (!names(byline) && !names(byline,'vancouver')) return null;
  const after=text.slice(marker.index+marker[0].length).trimStart();
  // Quoted notes retain the comma after the byline. Bibliographies and
  // Vancouver references separate the byline from the title with a stop.
  const separator=after.startsWith(',') ? '' : /^(?:\([12]\d{3}|[12]\d{3}\.)/u.test(after) ? ' ' : '. ';
  const head=separator==='. ' ? lastStop(byline) : byline;
  const result=ordinaryReference(head+separator+after);
  const item=result?.item;
  if (item?.type!=='article-journal' || !item.author?.length || !item.issued?.['date-parts']?.[0]?.[0] ||
      !item['container-title'] || !(item.volume || item.page || item.number) || item.title.length>600) return null;
  return result;
}

export function parseText(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 12000 || multipleReferences(input)) return null;
  const clean = cleanReference(input);
  return ssrnMarker.test(clean) ? ssrnPaper(clean) : ordinaryReference(clean);
}

function ordinaryReference(clean) {
  const { text, metadata } = tailLink(clean);
  const citation = lastStop(text);
  if (/https?:\/\/|\bdoi:\s*10\.\d{4,9}\//iu.test(citation)) return null;
  const result = caseReference(citation) || statuteReference(citation, metadata.URL)
    || gbReference(citation) || authorDate(citation, metadata) || quotedJournal(citation)
    || vancouverJournal(citation) || lawReviewJournal(citation) || bookNote(citation) || bibliographyBook(citation);
  if (result) Object.assign(result.item, metadata);
  return result;
}
