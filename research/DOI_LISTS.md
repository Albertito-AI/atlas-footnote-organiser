# Comparing the identifiers in notes and a bibliography

A writer cites a paper twice in her notes. Her bibliography includes it once, under a DOI link. A different work occurs twice in the bibliography and never in the notes. Counting rows would obscure both features.

Open **Compare DOIs in your notes and bibliography (English)** below the formatter. Select **Try an example** with the two boxes empty. These identifiers are invented for the exercise. The control leaves the separate citation draft alone.

## Read the result

| Example | Evidence in the two lists | Editorial question |
| --- | --- | --- |
| Class A | Notes 1 and 2, bibliography 1 | Are these citations to different passages of the same work? Check both passages. |
| Class B | Note 3 only | Is this source missing, or does the house style exclude it from the bibliography? |
| Class C | Bibliography 2 and 3 only | Is this wider reading intended? Are the entries redundant or do the records disagree? |

A repeated bibliography identifier is counted once and may also appear in a one-sided total. A work can legitimately occur many times in footnotes. Repeating a citation is not by itself evidence of an error.

Clear the example and paste one identifier per line in each box. Preserve blank lines if you want the location numbers to continue tracking a working list. The comparison identifies the lines supplied, which need not coincide with manuscript footnote numbers. A change to either input clears the previous result. Select the text in the review record to copy it. The checker makes no external lookup, saves no list and sends no report. Browser extensions, shared computers and the system clipboard remain separate privacy considerations.

## Interpretation and limits

The checker accepts a narrow ASCII profile for comparing identifiers already selected by a reader. It removes surrounding whitespace, a single DOI label or an ordinary doi.org resolver prefix. It compares upper and lower case ASCII letters together. See the DOI Foundation’s [DOI Handbook, section 2.4, Case sensitivity](https://www-old.doi.org/doi_handbook/2_Numbering.html).

The numerical prefix after `10.` must have four to nine digits. Accepted suffixes contain ASCII letters, digits, hyphens, full stops, underscores, semicolons, parentheses, colons or slashes. Unbalanced parentheses, a final full stop, semicolon, colon or slash, a possible second DOI, URL parameters and unsupported or encoded characters prompt a review. Check the published record before deciding whether punctuation belongs to the identifier. A flag can concern a genuine DOI outside the supported profile. Crossref discusses [the limits of pattern matching](https://www.crossref.org/blog/dois-and-matching-regular-expressions/).

Both lists must contain an identifier. A flagged line pauses the comparison. This avoids treating an omitted or uncertain line as evidence that the other list is incomplete. Each input is limited to 5,000 physical lines and 500,000 UTF-16 code units. For larger sets partition **both** lists by the same DOI prefix ranges to keep matches together. Splitting each file by row number can create false differences.

A match establishes only that two input strings reduce to the same supported identifier. It cannot establish registration, the right edition, the complete author list, the accuracy of a pinpoint, support for a proposition or a complete bibliography. Check sources without DOIs separately.

## Reproducible comparison

From the repository root, run `node --test test/doi-lists.test.mjs` and `node scripts/benchmark-doi.mjs` using Node.js 24. The benchmark uses the built-in SQLite module and needs no network or database file. With the locked development dependencies installed, `node --test test/doi-lists-ui.test.mjs` also checks recovery from a stale report, labels, focus and preservation of the citation draft.

The fixture generates two lists with repeated identifiers and an offset between them. Each method receives identical normalised rows. The checker builds one map. The in-process alternative uses two Object.groupBy operations and unions their keys. SQLite builds an in-memory table, groups rows and returns the same line arrays. The timed work includes database setup and data transfer for SQLite. Verification of keys and all line numbers takes place outside the timed grouping. The last column measures parsing, grouping and report creation together, excluding screen rendering.

Local medians in milliseconds on 2 January 2027, Node.js 24.24.0 and SQLite 3.54.1, seven trials per size with rotating order.

| Rows per list | Single map | Two groups | SQLite | Full text comparison |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0.0541 | 0.1620 | 0.7423 | 0.3002 |
| 1,000 | 0.2585 | 1.5373 | 6.3352 | 3.0527 |
| 5,000 | 2.1860 | 12.6620 | 35.4013 | 23.0103 |

All three methods agreed. At the largest size the in-process comparison favoured the single map by about 5.8 times. The SQLite figure also reflects creating a fresh database for each input pair. These figures say little about a persistent database, a particular reader’s browser or how long scholarly verification will take.

[Return to the project](../README.md)
