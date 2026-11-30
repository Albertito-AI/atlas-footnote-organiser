# OSCOLA 5th edition, community preview

The optional preset freezes Michael Veale’s proposed fifth-edition style in its standard notes form. The upstream pull request was open on 30 November 2026. Students can compare its output with Oxford’s published fifth edition. [Pull request 8115](https://github.com/citation-style-language/styles/pull/8115) · [Oxford guide](https://www.law.ox.ac.uk/oscola)

| Field | Verified value |
| --- | --- |
| Source repository and file | `veale/styles`, `oscola.csl` |
| Commit | `51c0b6ea791e09cd3974b5349fed829888b14b55` |
| Download | [Immutable source file](https://raw.githubusercontent.com/veale/styles/51c0b6ea791e09cd3974b5349fed829888b14b55/oscola.csl) |
| Vendored file | `docs/styles/oscola-5-preview.csl`. The copy is byte-for-byte identical to the source. |
| File integrity | 30,006 bytes. Git blob `7f61e8319c303d74fa3d98b4fd2bb428abea3e5e`. SHA-256 `27c7de8dfdabb67d2261c5d25db89092a3a028a63134b73646b3c5f286fd39e0`. |
| Attribution | Fifth-edition adaptation by Michael Veale. Original OSCOLA style by Sebastian Karcher and Andrew Dunning. [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) |
| CSL metadata | Independent note class, default locale `en-GB`, bibliography provided, internal title `OSCOLA 5th edition`. |

**Integration.** The preview and fourth-edition assets share the same upstream style ID. Distinct local preset keys preserve users’ edition choices. The style omits a terminal full stop so that writers can join references within a note. Oxford §1.1 requires appropriate terminal punctuation for a completed footnote. When copying a complete standalone footnote, add a full stop unless sentence-final punctuation is already present. Keep bibliography entries as rendered. [Oxford fifth edition, §§1.1 and 1.7](https://www.law.ox.ac.uk/sites/default/files/2026-03/OSCOLA%205.pdf)

**Source checks.** Rendering with citeproc-js 2.4.63 produced the expected full and repeated Hart notes, the UK statute section, and the neutral citation, subsequent report and paragraph for *Patel v Mirza*. In that last fixture the structured source used `issued=2016`, `authority=UKSC`, `number=42`, `volume=[2017]`, `container-title=AC` and `page=467`. The separate citation locator was `paragraph 120`. The year included in the report’s volume string is essential to this mapping. With separate given and family names and the abbreviated journal title, a journal fixture produced `(2009) 72 MLR 554, 556`. [Supreme Court judgment, para 120](https://supremecourt.uk/uploads/uksc_2014_0218_judgment_550b6bc9f0.pdf#page=40) · [Equality Act 2010, s 13](https://www.legislation.gov.uk/ukpga/2010/15/section/13) · [Oxford journal examples](https://www.law.ox.ac.uk/oscola-5th-edition-faqs)

**Scope.** The file’s own notes identify field-entry conventions for court identifiers and published reports. Students must select the appropriate report and confirm the edition, pinpoint, court and jurisdiction. In longer works the writer prepares separate tables of cases and legislation. The style’s bibliography method also returns entries for those primary materials, so its raw list can require further arrangement. [Oxford fifth edition, §§1.6–1.7](https://www.law.ox.ac.uk/sites/default/files/2026-03/OSCOLA%205.pdf)
