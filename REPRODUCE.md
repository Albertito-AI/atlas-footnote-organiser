# Atlas Footnote Organiser · Reproducibility exercise

**A DOI appears twice with different titles. Which entry should the author keep?**

Use the [2 January 2027 source snapshot](https://github.com/Albertito-AI/atlas-footnote-organiser/tree/d217d5f9be182dfbd023ed96c60bd1f2ba23dc9d). Write down your decision and the passage or value on which it depends before opening the guide.

<details>
<summary>Review the reasoning</summary>

Compare the original publication, edition and pinpoint before consolidating. Check that a paragraph number survives a style change.

**Boundary of the conclusion**
The identifier does not verify the proposition or the cited passage.

</details>

## Find the evidence

- [README.md](https://github.com/Albertito-AI/atlas-footnote-organiser/blob/d217d5f9be182dfbd023ed96c60bd1f2ba23dc9d/README.md)
- [research/HOW_TO.md](https://github.com/Albertito-AI/atlas-footnote-organiser/blob/d217d5f9be182dfbd023ed96c60bd1f2ba23dc9d/research/HOW_TO.md)
- [research/STYLES.md](https://github.com/Albertito-AI/atlas-footnote-organiser/blob/d217d5f9be182dfbd023ed96c60bd1f2ba23dc9d/research/STYLES.md)
- [research/LOGIC.md](https://github.com/Albertito-AI/atlas-footnote-organiser/blob/d217d5f9be182dfbd023ed96c60bd1f2ba23dc9d/research/LOGIC.md)
- [research/DOI_LISTS.md](https://github.com/Albertito-AI/atlas-footnote-organiser/blob/d217d5f9be182dfbd023ed96c60bd1f2ba23dc9d/research/DOI_LISTS.md)

## Compare the workflow

Produce first and repeated citations for the same source set and style version, with one changed pinpoint.

Use [Zotero word processor integration](https://www.zotero.org/support/word_processor_plugin_usage) as the reference point. Keep inputs and scoring criteria fixed. Record errors before comparing elapsed times.

- **Measure** Correct title, authority and pinpoint fields, plus correction time.
- **Scope** Use an independent answer key for the exact style edition. Score unsupported item types separately.

This is a comparison design. It makes no claim of superiority.

## Check a local copy

The following command checks the selected bytes at the linked revision from the repository root using GNU coreutils. It reads local files only. If a file differs, check the revision and line endings before relying on it. A later revision may legitimately differ.

```sh
sha256sum --check <<'DIGESTS'
b856940e9db407f83ed722fe4c43de5d3882c6319544cb3238ee2c26d947d2d6  README.md
ecd0d818ce8c4dd887ebde0ceb6fc9a98b525c1b5ca447207ce8fab4b4221a7b  research/HOW_TO.md
4de9ea44e5041b9b869bfd9d0dee8b1d2424c4efec53025f76de56c8a15f775e  research/STYLES.md
12d24ee9885a546e350a33758c7cde80cd76f0d4fe3a5fbde046a4961b6c91d4  research/LOGIC.md
9c6582a3ffca52d3133ec146826a1cc996aba8c6a0d4fea341390ba69e098cde  research/DOI_LISTS.md
DIGESTS
```

These digests check the selected files. They cannot establish the correctness of a decision. Keep your source revision, evidence, decision and any unresolved issue together.
