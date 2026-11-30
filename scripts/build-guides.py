"""Build the public handbooks from research/*.md using Pandoc, optionally also the PDF."""
import argparse
from html import escape, unescape
from pathlib import Path
import posixpath
import re
import subprocess
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'guides'
SITE = 'https://albertito-ai.github.io/atlas-footnote-organiser/'
REPO = 'https://github.com/Albertito-AI/atlas-footnote-organiser'
GUIDES = {
    'HOW_TO.md': ('how-to.html', 'Student handbook'),
    'LOGIC.md': ('logic.html', 'Logic and functions'),
    'WHITEPAPER.md': ('whitepaper.html', 'White paper'),
    'STYLES.md': ('styles.html', 'Style guide'),
    'VALIDATION.md': ('validation.html', 'Accuracy tests'),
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

def document(source, page, title):
    fragment = subprocess.run(['pandoc', '--from=gfm+raw_html', '--to=html5', '--section-divs', '--wrap=none', '--no-highlight', str(ROOT/'research'/source)], check=True, capture_output=True, text=True).stdout
    fragment = rewrite(fragment, public_href)
    nav = ''.join('<a href="'+v[0]+'"'+(' aria-current="page"' if v[0]==page else '')+'>'+v[1]+'</a>' for v in GUIDES.values())
    download = '<a class="download" href="'+PDF+'" download>Download PDF</a>' if source=='WHITEPAPER.md' else ''
    return f'''<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="author" content="Albert Tan Sin Hon"><meta name="dcterms.created" content="2026-11-30"><meta name="description" content="{title} for Atlas Footnote Organiser.">
<link rel="canonical" href="{SITE}guides/{page}">
<meta property="og:title" content="{title} · Atlas Footnote Organiser"><meta property="og:type" content="article"><meta property="og:url" content="{SITE}guides/{page}"><meta property="og:image" content="{SITE}assets/share.png"><meta name="twitter:card" content="summary_large_image">
<title>{title} · Atlas Footnote Organiser</title><link rel="icon" href="../assets/mark.svg"><link rel="stylesheet" href="../assets/guides.css"></head>
<body class="{'whitepaper' if source=='WHITEPAPER.md' else 'handbook'}"><header class="doc-header"><a class="mast" href="../"><span aria-hidden="true">¶</span> Atlas <i>Footnote Organiser</i></a><a href="../">Open the formatter</a></header>
<div class="doc-shell"><nav class="documents" aria-label="Project documentation">{nav}{download}</nav><main><article>{fragment}</article></main></div>
<footer class="doc-footer"><a href="../">Atlas Footnote Organiser</a> · <a href="{REPO}">Source code</a></footer></body></html>
'''

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pdf', action='store_true', help='Also render the white paper; requires WeasyPrint 66.0.')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (page, title) in GUIDES.items():
        html = document(name, page, title)
        (OUT / page).write_text(html, encoding='utf-8')
        if args.pdf and name == 'WHITEPAPER.md':
            from weasyprint import HTML
            online = lambda h: h if h.startswith('#') else urljoin(SITE + 'guides/', h)
            HTML(string=rewrite(html, online),base_url=OUT.as_uri()+'/').write_pdf(OUT / PDF, pdf_tags=True)
    print('Built ' + ', '.join(v[0] for v in GUIDES.values()) + (', ' + PDF if args.pdf else ''))

if __name__ == '__main__':
    main()
