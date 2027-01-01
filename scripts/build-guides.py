"""Build the public handbooks from research/*.md using Pandoc, optionally also the PDF."""
import argparse
import json
from html import escape, unescape
from pathlib import Path
import posixpath
import re
import subprocess
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'guides'
SITE = 'https://alberttansinhon.com/atlas-footnote-organiser/formatter/'
REPO = 'https://github.com/Albertito-AI/atlas-footnote-organiser'
GUIDES = {
    'HOW_TO.md': ('how-to.html', 'Student handbook'),
    'LOGIC.md': ('logic.html', 'Logic and functions'),
    'WHITEPAPER.md': ('whitepaper.html', 'White paper'),
    'STYLES.md': ('styles.html', 'Style guide'),
    'VALIDATION.md': ('validation.html', 'Accuracy tests'),
}
DESCRIPTIONS = {
    'HOW_TO.md': 'Turn a source into a footnote, in-text citation or reference entry. Follow examples for journal articles, books and judgments in Atlas Footnote Organiser.',
    'LOGIC.md': 'Trace a reference from the original text to the clipboard. See how Atlas Footnote Organiser interprets dates, bylines, missing details and legal authorities.',
    'WHITEPAPER.md': 'Albert Tan Sin Hon explains how Atlas Footnote Organiser separates the source, the cited passage and the choice of style. Includes a classroom exercise.',
    'STYLES.md': 'Compare APA, MLA and Chicago citations for the same passage, then work through legal footnotes, section numbers and case citations.',
    'VALIDATION.md': 'Review the citation tests for Atlas Footnote Organiser, reproduce the examples and see where a human reader still needs to check the source.',
}
AUTHOR = {
    '@type': 'Person', '@id': 'https://alberttansinhon.com/#person',
    'name': 'Albert Tan Sin Hon', 'url': 'https://alberttansinhon.com/',
    'sameAs': 'https://orcid.org/0009-0001-8996-7933',
}
PDF = 'atlas-footnote-organiser-whitepaper.pdf'
ANCHOR = re.compile(r'(<a\b[^>]*?\bhref=")([^"]+)(")')

def public_href(target):
    if target.startswith('#') or urlsplit(target).scheme:
        return target
    path, sep, fragment = target.partition('#')
    dest = posixpath.normpath(posixpath.join('research', path))
    known = {('research/' + k): v[0] for k, v in GUIDES.items()}
    link = known.get(dest) or (REPO + '/blob/main/' + dest)
    return link + (sep + fragment if sep else '')

def rewrite(body, converter):
    return ANCHOR.sub(lambda m: m[1] + escape(converter(unescape(m[2])), quote=True) + m[3], body)

def creator_note(source):
    exercise = ('<a href="how-to.html#a-classroom-self-check">Check your answer</a>'
                if source == 'STYLES.md' else
                '<a href="styles.html#one-article-three-ways-to-cite-a-page">Compare three styles</a>')
    return f'''<aside class="atlas-credit" aria-labelledby="atlas-creator">
  <div>
    <p class="credit-label">Creator of Atlas Footnote Organiser</p>
    <h2 id="atlas-creator"><a rel="author" href="{AUTHOR['url']}">{AUTHOR['name']}</a></h2>
    <a href="https://alberttansinhon.com/asean-esg-law/">Research on ESG law in ASEAN</a>
  </div>
  <div class="credit-example">
    <p>Baron’s article spans pages 193–200. How would you cite page 194?</p>
    <div class="credit-links">
      {exercise}
      <a href="https://alberttansinhon.com/work-with-albert/#citation-training">Citation workshops</a>
    </div>
  </div>
</aside>'''

NEXT_STEPS = {
    'HOW_TO.md': ('styles.html#legal-footnotes', 'Compare legal footnotes'),
    'LOGIC.md': ('validation.html#reproducing-the-checks', 'Reproduce the tests'),
    'STYLES.md': ('how-to.html#a-classroom-self-check', 'Try the classroom exercise'),
    'VALIDATION.md': ('logic.html#source-record-and-input', 'Trace a source record'),
    'WHITEPAPER.md': ('how-to.html#make-your-first-citation', 'Make your first citation'),
}


def next_steps(source):
    href, label = NEXT_STEPS[source]
    return f"""<nav class="atlas-next" aria-label="Explore Albert Tan Sin Hon’s work" lang="en" dir="ltr">
    <strong>Follow the footnote</strong>
    <a href="{escape(href)}">{escape(label)}</a>
    <a href="https://alberttansinhon.com/atlas-footnote-organiser/">APA or MLA?</a>
    <a href="https://alberttansinhon.com/legal-reasoning/">Practise legal reasoning</a>
    <a href="https://alberttansinhon.com/writings/">Read Albert’s work</a>
    <details class="ats-index"><summary>More from Albert</summary><div><a href="https://alberttansinhon.com/listen-and-learn/#music">Bert Chan’s music</a><a href="https://alberttansinhon.com/math-arcade/">Math Arcade</a><a href="https://alberttansinhon.com/writings/#book">Books</a><a href="https://alberttansinhon.com/thq/issues/2026-number-1/">THQ Journal</a><a href="https://github.com/Albertito-AI">GitHub projects</a><a href="https://papers.ssrn.com/sol3/cf_dev/AbsByAuth.cfm?per_id=3025132">SSRN papers</a><a href="https://alberttansinhon.com/explore/">Explore all work</a></div></details>
  </nav>"""


def document(source, page, title):
    canonical = SITE + "guides/" + page.removesuffix(".html")
    metadata = {
        '@context': 'https://schema.org', '@type': 'TechArticle',
        'headline': f'{title} · Atlas Footnote Organiser',
        'description': DESCRIPTIONS[source], 'url': canonical,
        'author': AUTHOR, 'inLanguage': 'en-GB',
        'about': {'@type': 'WebApplication', '@id': SITE + '#software',
                  'name': 'Atlas Footnote Organiser', 'url': SITE},
    }
    fragment = subprocess.run(['pandoc', '--from=gfm+raw_html', '--to=html5', '--section-divs', '--wrap=none', '--no-highlight', str(ROOT/'research'/source)], check=True, capture_output=True, text=True).stdout
    fragment = rewrite(fragment, public_href)
    nav = ''.join('<a href="'+v[0]+'"'+(' aria-current="page"' if v[0]==page else '')+'>'+v[1]+'</a>' for v in GUIDES.values())
    download = '<a class="download" href="'+PDF+'" download>Download PDF</a>' if source=='WHITEPAPER.md' else ''
    return f'''<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="author" content="{AUTHOR['name']}"><meta name="dcterms.created" content="2026-11-30"><meta name="description" content="{escape(DESCRIPTIONS[source])}">
<meta property="og:description" content="{escape(DESCRIPTIONS[source])}">
<script type="application/ld+json">{json.dumps(metadata, ensure_ascii=False)}</script>
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{title} · Atlas Footnote Organiser"><meta property="og:type" content="article"><meta property="og:url" content="{canonical}"><meta property="og:image" content="{SITE}assets/share.png"><meta name="twitter:card" content="summary_large_image">
<title>{title} · Atlas Footnote Organiser</title><link rel="icon" href="../assets/mark.svg"><link rel="stylesheet" href="../assets/guides.css"><link rel="stylesheet" href="../assets/creator.css">
<link rel="stylesheet" href="../assets/print/atlas.css"></head>
<body class="{'whitepaper' if source=='WHITEPAPER.md' else 'handbook'}"><header class="doc-header"><a class="mast" href="../"><span aria-hidden="true">¶</span> Atlas <i>Footnote Organiser</i></a><a href="../">Open the formatter</a></header>
<div class="doc-shell"><nav class="documents" aria-label="Project documentation">{nav}{download}</nav><main><article>{fragment}</article>
{creator_note(source)}
{next_steps(source)}
</main></div>
<footer class="doc-footer"><a href="../">Atlas Footnote Organiser</a> · <a href="{REPO}">Source code</a></footer></body></html>
'''

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='Report stale or missing HTML without writing files.')
    mode.add_argument('--pdf', action='store_true', help='Also render the white paper; requires WeasyPrint 66.0.')
    args = parser.parse_args()
    stale = []
    if not args.check:
        OUT.mkdir(parents=True, exist_ok=True)
    for name, (page, title) in GUIDES.items():
        html = document(name, page, title)
        destination = OUT / page
        if args.check:
            if not destination.is_file() or destination.read_text(encoding='utf-8') != html:
                stale.append(page)
            continue
        destination.write_text(html, encoding='utf-8')
        if args.pdf and name == 'WHITEPAPER.md':
            from weasyprint import HTML
            def online(h):
                if h.startswith('#'):
                    return h
                url = urljoin(SITE + 'guides/', h)
                if url.startswith(SITE + 'guides/'):
                    return re.sub(r'\.html(?=#|$)', '', url)
                return url
            HTML(string=rewrite(html, online),base_url=OUT.as_uri()+'/').write_pdf(OUT / PDF, pdf_tags=True)
    if stale:
        raise SystemExit('Guides differ from the current build: ' + ', '.join(stale) +
                         '. Check the Pandoc version and review the output of python3 scripts/build-guides.py.')
    print(('Checked ' if args.check else 'Built ') + ', '.join(v[0] for v in GUIDES.values()) + (', ' + PDF if args.pdf else ''))

if __name__ == '__main__':
    main()
