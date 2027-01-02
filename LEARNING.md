# A missing author can hide in a correct short citation

**A 15-minute editorial exercise with two published references**

A student sees `(Thedthong et al., 2023)` in a draft. The year and first author look right. Could a co-author still be missing from the bibliography?

Use the [two original pastes](test/fixtures/multilingual-pastes.json). A *fixture* is a saved input that lets the developers repeat a test after the software changes. The exercises below can be done by reading the records. No account or manuscript upload is needed.

## Find the missing credit

1. Read the `thai` entry. Count the named contributors and write down the first three surnames in order.
2. Compare them with the [journal’s author list for the Betong article](https://so05.tci-thaijo.org/index.php/psujssh/article/view/264283). Identify any change in position. Would comparing only the short citation reveal the discrepancy?
3. Imagine the same paste gives pages 70–91 instead of 69–82. Would you accept the same correction without checking the work? Decide what to preserve while you investigate.

### Answer

The saved paste names five people, beginning with Thedthong, Suwannarat and Kongmuang. The journal names six. **Arachamon Pichetworakoon belongs in second position**, between Pornpon Thedthong and Wasin Suwannarat. Appending the missing name at the end would still misstate the order.

The [multilingual tests](test/multilingual-pastes.test.mjs) check the full ordered list and the short citation separately. The short form displays only the first surname and year alongside “et al.” It cannot settle who is included in that abbreviation.

With pages 70–91, the test expects `publisherConflict`. The supplied range and five names remain available for inspection. Check the article itself before changing the record. A plausible match could conceal a citation to a different work.

## Decide what the numbers mean

In the `ukrainian` entry, the journal name is followed by `4 (55)` and the year. A colleague proposes entering volume 4, issue 55. Check the expected fields in the test for the exact Ukrainian paste. Then read the test where the journal name alone changes to `Східний часопис`. Which output can still be produced without settling the numbering?

### Answer

For the matched Kostenko record the test preserves **issue 4(55)** and leaves the volume unset. It keeps pages 24–45. For the substituted journal, the unlabelled numbers remain unresolved. The APA short citation `(Костенко, 2025)` can still be rendered because it omits the disputed fields. The APA reference entry requires a decision.

The substituted journal is a test variation. It supplies no evidence about how another journal actually numbers its issues. The two examples show why a convincing short citation is a poor audit of the underlying record.

## Repeat the checks

Read the [validation report](research/VALIDATION.md) for the editorial history. With the development setup in the [README](README.md) and the locked dependencies installed, run the focused tests from the repository root.

```sh
node --test test/multilingual-pastes.test.mjs
```

A passing run checks these recorded examples. It cannot establish accuracy for every language, byline or journal. For a new reference, retain the original paste and record the source used for each correction.
