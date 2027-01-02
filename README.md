# Atlas Footnote Organiser

[Open the citation formatter](https://alberttansinhon.com/atlas-footnote-organiser/formatter/) · [Try the interactive demo](https://alberttansinhon.com/atlas-footnote-organiser/formatter/#demo) · [How to use it in your language](https://alberttansinhon.com/atlas-footnote-organiser/formatter/#help)

Atlas Footnote Organiser is a free, open-source writing tool for students. Enter a source once, check its details, then switch citation style without retyping it. The copy button puts formatted text and a plain-text version on the clipboard. Word processors that accept rich text can retain italics, small capitals and superscripts.

For a library, research class or editorial team, Albert offers [local setup and citation training](https://alberttansinhon.com/work-with-albert/#citation-training). Bring a public example and the style your readers use.

For a paper or reading list, [cite the archived version 1.1.0 on Zenodo](https://doi.org/10.5281/zenodo.24764503). The record preserves the source, worked examples and the licences that apply to the bundled material.

## Use it in a paper

1. Paste one complete citation in the box. You can paste an SSRN suggested citation with its abstract link, DOI or both, including links copied as Markdown. BibTeX, RIS and CSL-JSON records also work.
2. Open **Convert to** and choose the style and output you need, for example **OSCOLA 4 · Full footnote** or **APA 7 · Reference entry**. Select **Convert now**. The result appears immediately below the form.
3. Choose **Copy citation** and paste the result into your paper. For a footnote, insert the note in your word processor first.

If a journal reference uses “et al.”, paste the whole reference as it appears. **Convert now** can retrieve the full author list from a matching publication record. The same record can then be used for both the short in-text citation and the full reference entry.

**Source details** lets you check the extracted fields against the publication. **Citation options** contains the pinpoint, the citation language and, for numeric styles, the number assigned in your paper. **More source tools** contains manual entry, DOI lookup and worked examples. A pasted DOI can also be looked up directly with **Convert now**. If a reference has an unfamiliar layout and ends with one identifiable DOI, **Look up DOI** retrieves the record and keeps the original paste for comparison.

The [interactive demo](https://alberttansinhon.com/atlas-footnote-organiser/formatter/#demo) starts with a journal reference. Convert it, try a different output and copy the result. **Back to my citation** returns to the draft in the same tab.

## Compare the notes with the bibliography

Open **Compare DOIs in your notes and bibliography (English)** below the formatter. Paste one identifier per line in each list. The offline comparison shows one-sided matches, repeated bibliography entries and their line numbers. It leaves your citation draft alone. Try the fictional example before using your own lists. [Work through the example, interpretation limits and benchmark](research/DOI_LISTS.md).

## Guides for students, teachers and contributors

| Resource | What you can do with it |
| --- | --- |
| [Student handbook](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/how-to) | Follow a journal article, a book and a judgment from source to citation. Includes instructions for inserting footnotes in Word, Google Docs and LibreOffice Writer. |
| [Style guide and worked examples](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/styles) | Compare citation systems, look up editions, and check the authorities and pinpoints behind the legal examples. |
| [Project white paper](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/whitepaper) · [Download the PDF](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/atlas-footnote-organiser-whitepaper.pdf) | Examine the method, reproduce ten worked outputs, and use the classroom exercise to teach the difference between a source and a passage. |
| [Logic and function reference](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/logic) | Trace an input through recognition, review, formatting and copying. Run the JavaScript example or use the reference to extend the project. |

## Style coverage

| Footnote styles | Author-date and author-page styles | Numeric styles |
| --- | --- | --- |
| Chicago 18 notes and bibliography, OSCOLA 4, OSCOLA 5 community preview, Bluebook Law Review, AGLC4 | APA 7, MLA 9, Chicago 18 author-date, University of Leeds Harvard | IEEE, Vancouver/NLM citation-sequence, GB/T 7714–2025 numeric |

Oxford publishes the fifth edition of OSCOLA. The fifth-edition software preset is a pinned community proposal, alongside the established fourth-edition preset. Bluebook Law Review is a community implementation for academic writing. Its upstream metadata identifies no numbered edition. [Oxford](https://www.law.ox.ac.uk/oscola) · [Fifth-edition preset record](research/OSCOLA-5.md) · [Bluebook guidance](https://guides.library.harvard.edu/law/bluebook)

The editor has forms for journal articles, preprints and working papers, books, chapters, web pages, reports, cases and legislation. Primary legal sources need jurisdiction-specific fields. See the [legal coverage table](research/STYLES.md#entering-primary-law) for the combinations supported. A course or journal can also specify local variations.

[Accuracy tests and corrections](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/validation) documents the published examples, the causes of errors found in version 1.0.0, the regression cases and the limits of the evidence. Run `npm ci` and `npm run verify` to run the automated tests. With LibreOffice Writer and `unzip` installed, `npm run test:writer` also checks case-name italics and raised page pinpoints in two native footnotes through a DOCX and ODT round trip.

For APA, MLA, Chicago author-date and Leeds Harvard, **Using parentheses** provides a copyable form when the author already appears in the sentence. APA quotation years and locators have separate copy buttons. Supported Bluebook case notes also accept a short explanatory phrase supplied by the writer. [Worked examples](https://alberttansinhon.com/atlas-footnote-organiser/formatter/guides/how-to#where-parentheses-belong)

## Languages and privacy

The interface is available in English, Simplified Chinese, Traditional Chinese, Thai, Spanish, French, Indonesian, Arabic and Portuguese. Thirteen citation locales control generated terms and date forms where the selected style permits. Source titles and names retain their original script. Arabic has a right-to-left interface. For a personal name enter one author per line as `Family, Given`. Enclose an organisation or an undivided personal name in braces, such as `{World Health Organization}`.

Formatting and parsing run in the browser. Pasting text or choosing a style makes no external lookup. Selecting **Convert now** for a recognised journal reference with an abbreviated byline sends its DOI to DOI.org or Crossref if one is supplied. Otherwise it sends the article title to Crossref. A standalone DOI also uses DOI lookup. The app saves the interface language locally. A verified local publisher record can restore the published byline, issue and native title. The result links to the publisher and preserves the original paste. [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) · [DOI content negotiation](https://citation.doi.org/docs.html)

If a conversion fails, a box below the result explains the reason and gives a recovery step. On the public workspace Atlas sends a random per-attempt identifier, error category, style and output to a private maintainer log. The log stores the Singapore calendar date. The automatic report excludes the citation, DOI, URL and visitor identifiers. **Share an example privately** lets you edit and explicitly send up to 4,000 characters. The demo and local copies do not submit reports. The box confirms delivery or offers a retry. The maintainer reviews the log daily. [Reporting service and tests](services/diagnostics/)

## Run locally or contribute

A downloaded copy works offline for formatting. From the repository root, use Node.js 20 or newer and run `npm run dev`. Open `http://127.0.0.1:4173/`. The browser assets are included. A standard static HTTP server serving `docs/` also works.

For development, use Node.js 24.15.0 or a later 24.x release to support the jsdom test environment. Install the locked dependencies and run the asset checks, test suite and paper examples together.

```sh
npm ci
npm run verify
```

To regenerate the bundled JavaScript dependencies after installation, run `npm run build`. The lockfile pins the package versions. GitHub Pages receives the `docs/` artifact from the verification workflow after the tests and the reproducible bundle check pass on `main`.

The guides are written in Markdown in [research](research/). Regenerate their public HTML with `python3 scripts/build-guides.py` and Pandoc 3 installed. Run `python3 scripts/build-guides.py --check` to detect missing or stale guide pages without changing them. Pandoc versions can differ in the HTML they produce. Review the diff before committing a rebuild. To regenerate the tagged white paper PDF as well, install WeasyPrint 66.0 in a Python environment and use that environment to run `python scripts/build-guides.py --pdf`. These tools are only needed when rebuilding the documentation.

For a correction, include the source type, style and edition, sample input, expected output and a pinpoint in the relevant guide. A public or invented test record makes the discrepancy reproducible. The [asset register](research/csl-assets.json) records upstream commits, authors, licences and checksums.

## Credits and licence

The original application and documentation use the [MIT licence](LICENSE). Frank Bennett's [citeproc-js](https://github.com/Juris-M/citeproc-js) renders CSL and [Citation.js](https://citation.js.org/) reads BibTeX and RIS. The [CSL contributors](https://citationstyles.org/) maintain the style and locale files. Third-party software, XML and fonts retain their own licences. [Third-party notices](THIRD-PARTY.md)
