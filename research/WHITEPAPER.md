# Atlas Footnote Organiser

*An open-source method for converting and teaching academic citations*

Albert Tan Sin Hon · Project white paper · 30 November 2026

## Abstract

A student converting an existing reference must decide which details identify the work and which identify the passage cited. Conflating the two can produce an attractive footnote that sends the reader to the wrong page. Atlas Footnote Organiser addresses this problem by keeping a source record, a passage locator and the choice of citation style separate. This paper explains the design through a journal article, judgments and legislation. It examines what can be recovered from a formatted reference, where human judgement enters legal citation and how a multilingual interface can preserve the names and titles of the original publication. The accompanying reproduction script checks ten exact outputs and two inputs that require further information. These checks establish what the specified software produces for those records. The educational question of whether students learn to cite more accurately remains open.

## 1. What survives a change of style?

Naomi S. Baron’s article on digital reading appeared on pages 193–200 of the January 2013 issue of *PMLA*. A student discussing page 194 has two legitimate page values. The range helps a reader identify the complete article in a reference list. The single page locates the material used in the student’s argument. If a converter stores both in a single box, changing the output can replace either the range or the passage. The resulting reference can look entirely plausible. The Modern Language Association uses this very article and page to explain an in-text citation. [Publisher’s record](https://doi.org/10.1632/pmla.2013.128.1.193) · [Modern Language Association, in-text citations](https://style.mla.org/in-text-citations-overview/)

The design therefore separates three decisions. The first is *identification*. Who created the work, what was it called, and where and when was it published? The second is *location*. Which page, paragraph, chapter or section supports this sentence? The third is *presentation*. Does the assignment require a full footnote, an author-page pointer, an author-date citation, a reference number or a reference-list entry? A change in that third decision should preserve what the student knows about the first two. Chicago, for example, offers both notes and bibliography and author-date. A student needs to know which system the course expects. [University of Chicago Press, citation guide](https://www.chicagomanualofstyle.org/tools_citationguide.html)

## 2. Recovering a source record

The formatter accepts one source at a time. A student can type the details, paste a formatted reference or a structured record, or request metadata for a digital object identifier. Structured input can preserve authors as separate people, dates as components and the journal and article as distinct titles. The app accepts BibTeX, RIS and Citation Style Language JSON. Plain-text recognition uses local rules for recognisable patterns. It retains the original citation for comparison when the reader opens the fields. A short form such as *ibid* cannot by itself identify a publication. The app leaves the source to be supplied by the student. [Source-entry logic](../docs/assets/records.mjs) · [Recognition rules](../docs/assets/parse-text.mjs)

Conversion is asymmetric. A full record can produce a short citation. Reconstructing the record from that citation may be impossible. Even the full footnote to a journal article can name only the page used in the argument. A personal name reduced to initials is another example. The interface gives the student an opportunity to compare the result with the work. It has no grounds for expanding initials by guesswork. A DOI lookup can recover fuller information from a deposited record, though the student must still check the edition, publication date and title against the version actually read. [DOI Foundation, content negotiation](https://citation.doi.org/docs.html) · [Crossref, metadata retrieval](https://www.crossref.org/documentation/retrieve-metadata/content-negotiation/)

The application keeps the reviewed source and the current citation settings in the browser tab. A switch from Chicago to APA changes the formatting request. The source pages remain available even when the output displays only an author, year and pinpoint. A numeric paper also supplies a number. The same source may be the seventh item in one student’s paper and the second in another’s. That number belongs to the paper’s order of citation.

## 3. Legal authorities and the cost of a plausible error

In *Patel v Mirza*, 2016 is the year of the UK Supreme Court’s decision. The court assigned neutral citation number 42. The selected law report appeared in 2017, beginning at page 467, while the student’s passage is paragraph 120. The court’s website also gives `UKSC/2014/0218` as the case file identifier. Combining that docket identifier with the decision year would manufacture a false neutral citation. The Organiser accepts the neutral citation as an explicit value and keeps the report and pinpoint separately. [UK Supreme Court, case details](https://www.supremecourt.uk/cases/uksc-2014-0218) · [Judgment, paragraph 120](https://supremecourt.uk/uploads/uksc_2014_0218_judgment_550b6bc9f0.pdf#page=40) · [Oxford, fifth edition, §§1.1 and 2.1](https://www.law.ox.ac.uk/sites/default/files/2026-03/OSCOLA%205.pdf)

| Record | Checked output | What the reader can recover |
| --- | --- | --- |
| United Kingdom, OSCOLA 5 community preview | *Patel v Mirza* [2016] UKSC 42, [2017] AC 467 [120]. | The judgment, the law report and the numbered paragraph. |
| United States, Bluebook Law Review | Brown v. Bd. of Educ., 347 U.S. 483, 495 (1954). | Volume 347, the opinion opening at page 483 and the passage at page 495. |
| United Kingdom, OSCOLA 4 | Equality Act 2010, s 13(1). | The Act and subsection rather than a page in one printed copy. |

The US example uses a case name already abbreviated for a law-review footnote. The source scan confirms that the opinion opens at page 483 and that the passage falls at page 495. Legal citation requires editorial choices about party names, courts and reports. An Australian case offers a further distinction. Under AGLC4, a reported judgment generally takes priority over its medium neutral counterpart. A case included in an AGLC bibliography has a different job from a note pinpointing a passage. For *R v Tang*, the reproducible bibliography entry is *R v Tang* (2008) 237 CLR 1. The note’s pinpoint is omitted. [US Reports, p 495](https://www.govinfo.gov/content/pkg/USREPORTS-347/pdf/USREPORTS-347-483.pdf#page=13) · [Equality Act 2010, s 13](https://www.legislation.gov.uk/ukpga/2010/15/section/13) · [AGLC4, rr 1.13, 2.2.2 and 2.3.1](https://law.unimelb.edu.au/__data/assets/pdf_file/0011/3090935/AGLC4-with-Bookmarks.pdf)

An Act’s title can itself be insufficient evidence of jurisdiction. The United Kingdom and Ireland each enacted a *Data Protection Act 2018*. A student pasting the bare title and a section must identify the jurisdiction before the program can determine the legal format. The legal renderer also returns a manual-review message for source and style combinations beyond its coverage. [United Kingdom, 2018 c 12](https://www.legislation.gov.uk/ukpga/2018/12/contents/enacted) · [Ireland, Act No 7 of 2018](https://revisedacts.lawreform.ie/eli/2018/act/7/revised/en/html) · [Coverage by source and jurisdiction](STYLES.md#entering-primary-law)

## 4. Language, editions and scholarly responsibility

The language of the interface, the language of the publication and the language selected for generated citation terms are independent. A Thai-speaking student can use Thai instructions while preparing an English-language paper that cites a Chinese-language work. Switching the interface leaves the bibliographic record intact. A citation locale can change terms, quotation marks or date forms where a style uses those features. An authoritative translated title or a transliteration requires its own evidence. The program preserves an organisation or an undivided personal name as a literal value. Where the division is known, the student can identify family and given names explicitly. [Citation Style Language specification, locale files and names](https://docs.citationstyles.org/en/stable/specification.html)

A style name also needs a version or a variant. At the date of this paper, Oxford had published the fifth OSCOLA manual, while the established community style file identified itself as fourth edition. The Organiser makes the earlier file and a frozen fifth-edition community proposal separately selectable. The definition for Bluebook Law Review covers academic notes and gives no numbered edition. The software labels the particular Leeds Harvard variant and distinguishes Chicago’s two systems. Every shipped style is tied to a source file, rights notice and checksum. This gives a student a way to investigate a difference and a maintainer a way to reproduce it. [Oxford’s OSCOLA materials](https://www.law.ox.ac.uk/oscola) · [OSCOLA proposal record](OSCOLA-5.md) · [Harvard Law School Library, Bluebook](https://guides.library.harvard.edu/law/bluebook) · [Asset register](csl-assets.json)

## 5. A reproducible check

The following comparison holds the author, work, year and selected page constant. It assigns the article the number seven for the three numeric presets. All six rows are outputs of the included command. The Chinese numeric style also carries superscript formatting in rich text. NLM’s citation marker points to the source and leaves the writer to follow the journal’s rules for identifying the particular passage. [MLA, in-text citations](https://style.mla.org/in-text-citations-overview/) · [APA, author-date system](https://apastyle.apa.org/style-grammar-guidelines/citations/basic-principles/author-date) · [NLM sample references](https://www.nlm.nih.gov/bsd/uniform_requirements.html)

| Selected style | Citation for the same record |
| --- | --- |
| APA 7 | (Baron, 2013, p. 194) |
| Chicago 18, author-date | (Baron 2013, 194) |
| MLA 9 | (Baron 194) |
| IEEE | [7, p. 194] |
| Vancouver, NLM citation-sequence | (7) |
| GB/T 7714–2025, numeric | <sup>[7]194</sup> |

Run `node scripts/reproduce-paper.mjs` from the repository root with Node.js 20 or later. The command uses the bundled processor, styles and locale data. It checks the six rows above, the three first notes in section 3 and the Australian bibliography entry. It also checks that an isolated *ibid* and a bare, jurisdictionally ambiguous Act citation return no inferred record. A mismatch in any expected output stops execution. The wider `npm test` suite covers additional inputs, field edits, lookup failure and source-number handling. [Reproduction script](../scripts/reproduce-paper.mjs) · [Regression tests](../test/formatter.test.mjs) · [Parser tests](../test/parse-text.test.mjs)

The cases were chosen to expose particular errors. They constitute neither a representative sample of student references nor an estimate of conversion accuracy in another language or jurisdiction. A successful string comparison also cannot establish whether a passage supports the proposition for which it is cited. A source can be perfectly formatted and substantively irrelevant. Those questions require inspection of the work and the argument in which the student uses it.

## 6. Teaching with the tool

A tutor can give students one source and a sentence relying on it, then ask them to produce both a first note and a reference-list entry. Ask each student to explain what happened to the passage locator, the article’s opening page and the journal title. Repeat the exercise with the decision year and report year in *Patel*. The student has to explain which piece of information performs which function. A comparison of answers can reveal whether an incorrect output came from a source-selection error, a transcription error or a style choice.

A useful evaluation would give learners previously unseen sources and assess their unaided ability to identify them, choose the correct pinpoint and recognise information they must verify. A separate test would compare outputs with independently annotated examples from the relevant jurisdictions and languages. This paper reports the software checks above. It makes no claim about measured effects on student learning. The practical handbook gives readers an immediate exercise, while the technical reference explains the decisions a contributor would need to revisit to extend coverage. [Student handbook](HOW_TO.md) · [Logic and function reference](LOGIC.md)

The follow-up [accuracy study](VALIDATION.md) reports 668 automated trials and identifies which examples required corrections in releases 1.0.1 and 1.0.2, including the browser delivery and parenthetical checks added in 1.1.0.

## Availability

The tool is available without an account. The application code and original documentation are released under the MIT licence. The processor, style definitions, language files and fonts retain their respective licences. Manual formatting can run offline from a downloaded copy. DOI lookup requires a network connection. [Open the formatter](https://alberttansinhon.com/atlas-footnote-organiser/formatter/) · [Source and issue tracker](https://github.com/Albertito-AI/atlas-footnote-organiser) · [Third-party credits](../THIRD-PARTY.md)
