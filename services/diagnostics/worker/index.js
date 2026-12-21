const atlas = 'https://albertito-ai.github.io';
const reasons = new Set('shortReference multipleSources invalidExport missingTitle missingType invalidDate textTooLong unrecognisedLayout invalidDoi lookupUnavailable noAuthorMatch publisherConflict unsupportedFormat invalidNumber invalidPhrase formatterUnavailable emptyInput'.split(' '));
const styles = new Set('chicago-notes-bibliography oscola-5-preview oscola bluebook-law-review australian-guide-to-legal-citation apa modern-language-association chicago-author-date harvard-university-of-leeds ieee nlm-citation-sequence china-national-standard-gb-t-7714-2025-numeric'.split(' '));
const idFormat = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const saveEvent = 'INSERT INTO conversion_failures (id, day, reason, style, output, example) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING';
const addExample = 'INSERT INTO conversion_failures (id, day, reason, style, output, example) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET example = excluded.example WHERE conversion_failures.reason = excluded.reason AND conversion_failures.style = excluded.style AND conversion_failures.output = excluded.output AND (conversion_failures.example IS NULL OR conversion_failures.example = excluded.example)';

function response(status, body, origin) {
  const headers = { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'Vary':'Origin' };
  if (origin === atlas) Object.assign(headers, {
    'Access-Control-Allow-Origin':atlas,
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type',
    'Access-Control-Max-Age':'86400'
  });
  return new Response(body ? JSON.stringify(body) : null, {status,headers});
}

async function readReport(request) {
  if (!request.body) return null;
  const reader=request.body.getReader(), decoder=new TextDecoder();
  let size=0, text='';
  while (true) {
    const chunk=await reader.read();
    if (chunk.done) break;
    size+=chunk.value.byteLength;
    if (size>24576) { await reader.cancel(); return null; }
    text+=decoder.decode(chunk.value,{stream:true});
  }
  try { return JSON.parse(text+decoder.decode()); } catch { return null; }
}

export default {
  async fetch(request, env) {
    const {pathname}=new URL(request.url), origin=request.headers.get('Origin');
    if (request.method==='GET' && pathname==='/health') return response(200,{service:'Atlas citation diagnostics',ready:true},origin);
    if (request.method==='GET' && pathname==='/') {
      // Keep the public notice self-contained. No font host, trackers or scripts.
      return new Response(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Atlas citation diagnostics</title>
<style>
@font-face{font-family:Anton;src:url(data:font/woff2;base64,d09GMgABAAAAAASgAA4AAAAACHgAAAROAAIdsgAAAAAAAAAAAAAAAAAAAAAAAAAAGhYbgRQcKgZgAGQRCAqGKIUHATYCJAM4Cx4ABCAFg0oHIBvCBlGUMMoQiB8JmZs+miUgLg8OD3NSa5Epy6K9UXwTD/+t/e6bmd0viCYRr0QOSbM2koVMyYSomVIICTKUxg7haddkvFQvd6LTDoKfbvcC+h+gXff/XI4bC8NsbNGACjiRG+s3xrIumgt7ASYW4HXYWFYUyHkvTWCBBJxtIZts/lMsEn1PdQ+UIAK9gCSEXiHQtUAWcmhojgPyvWdMGCAr8JcxdOcbFQa4+GoUSZd0zXl6w9VhOB1azoZmI8QExL9AHCJD86uwU5R8vYQ68CmJXK/0WM5LhBV7p2RzyS9RoaLaLxcAz+by9MUv5yBH4Z99vI2PARto8E7gXzeg5yB1IaD6qR8AZqBIyBiFCoxicw4YRIVihh4DJsxZwRsBM3QYMGbOkm3DbVi3atmShYL8YojmfxTQDyYAQ4BfII4BAAWQZMGiJIobapehzr2Qh0hk44BkbCeXOBeWTEkkOkEHdywJYsmkYibwdB1nMg3u6zAJK94iEDIhTCxmhsUXIL2eRSwCZ/ZtrJjJBImIZh6FRddBnbEZnERJSGISS6ZAEYSkkCUHiQ1jJyUSOSHH4U4kHAglcl6RJI56qsytIKiTQ07F6xAsGmUmlkzpQTxMVyGyZ16EHMkvZDBTjOaVUAIJxK0oPkbIZLEYDBahTPImQjRLa7BoBU3b0K9UeOgbWDJEtyEw8TDse0CHcQ8s9h64vuuApHwH27V0KrDE8eDuxtjSlkWKQ6PTnrhD1nfah7Wa/tJmLtzEWOaAmcIk3cwUkW8qzLpjJs7Q1PlnA55T1l+8ZYmDs5SnqUedw+eKpW/YrOJEZXgM1SJNhoU3+U3UNLwsXry83IBnA3eyNzczr46097BusX2xbmblcN9hmgy4wsEGD8A+EyS+YoMgn5nZ+wAHDI2IAB8p1+79+6j/6M5LJlMlH+l/dPBf0rNuds6ydMh1shUyTLubg/mFSZJ3aiuMh31otlTdrIAm50mLJ4Z8gB+nm7T7/xe3Be8pH6+/5xhxuaPBry8pbaRtcyTE0stAp7V2om/r4eXXJz+dJXD6JfLn862FCQgI0fvPHj3jm6Hxkvxjbq+noCq7YovYXjGFAiAA6dCUkdFFdXeK+lcuChc7+G6uDv5OBUbsbD7k4/UH1NIH/y0lQf4PUNq5AIFAP1h7mh85nK+b2nO0sxnmtonLNLMk/FHwBBJd/opJa1nUzngACPTbgIIg21ouoKJ08MHSFLo+TEm/T1O246SpGPPNVDkK6nW1sWAAPeEiJIoSyF+AGDSypFWKBneKfM/XESZGuDA01qKEC+LLWwwsioWA2RglGo1woXUxIkRTJUWKv8AgvlheJHkLFwogJoSPxhC+/IQ3gWhoqp3P8PZJFpkVgVO2fOm1sUJ4iiJLkgwZitSE8RUvhlrCHIk5DdqjZRh8t+ILDJguHkHbWtWPp9gbAggthW/7eePIkKRMkhyR5hGUuPr/4gc=) format("woff2");font-display:swap}
@font-face{font-family:Fraunces;src:url(data:font/woff2;base64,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) format("woff2");font-style:italic;font-weight:800;font-display:swap}
body{background:#fff9e9;color:#18151a;width:min(52rem,100% - 3rem);margin:auto;font:1.15rem/1.54 Arial,sans-serif}
a{color:#6022c9;font-weight:700;text-underline-offset:.25em}
a:focus-visible{outline:3px solid #6022c9;outline-offset:5px}
header{border-bottom:2px solid;padding:1rem 0}
header a{color:inherit;display:inline-flex;align-items:center;gap:.6rem;text-decoration:none;font:400 1.65rem/1.2 Anton,Impact,sans-serif;text-transform:uppercase}
header svg{width:1.4em;height:1.4em;flex:none}
main{padding:clamp(1rem,5vw,4rem) 0}
h1{font:400 clamp(2.5rem,10vw,6.8rem)/1.06 Anton,Impact,sans-serif;text-transform:uppercase;margin:.3em 0;overflow-wrap:anywhere}
h1 em{color:#6022c9;font:italic 800 .88em/1.04 Fraunces,Georgia,serif;text-transform:lowercase;letter-spacing:-.04em}
p{max-width:55ch}
main a{display:inline-block;margin-top:.5rem;padding:.65rem 1rem;background:#cefa2b;color:#18151a;border:2px solid;box-shadow:4px 4px #18151a;text-decoration:none}
main a:hover{background:#6022c9;color:white;border-color:#18151a}
nav{display:flex;flex-wrap:wrap;gap:.25rem 1.35rem;padding:1rem 0 2rem;border-top:2px solid;font-size:1rem}
nav a{padding:.6rem 0}
a:hover{text-decoration:underline .15em #ff481e}
@media screen {
  html body details.ats-index {
    display:block;flex:1 0 10rem; min-width:0; max-width:100%; box-sizing:border-box;
    margin:0; padding:0; position:static; box-shadow:none; border:0; border-radius:0; background:transparent; color:#18151a;
  }
  html body details.ats-index > summary {
    box-sizing:border-box; display:flex; align-items:center; justify-content:space-between; gap:.6rem;
    margin:0 0 0 auto; padding:.55rem .8rem; min-height:44px; width:max-content; max-width:100%;
    color:#fff9e9; background:#18151a; border:0; border-radius:0; cursor:pointer; text-transform:none;
    font:bold 1rem/1.35 system-ui,sans-serif; letter-spacing:-.02em; text-align:left; list-style:none;
  }
  html body details.ats-index > summary::-webkit-details-marker { display:none }
  html body details.ats-index > summary::before { content:none }
  html body details.ats-index > summary::after { content:"+"; font:700 1.3rem/1 monospace; color:#cefa2b; transform:none }
  html body details.ats-index[open] > summary::after { content:"−" }
  html body details.ats-index > summary:hover { background:#6022c9 }
  html body details.ats-index[open] { flex-basis:100%; width:100% }
  html body details.ats-index[open] > summary { margin:0 }
  html body details.ats-index > div {
    display:flex; gap:0 1.35rem; align-items:center; flex-wrap:wrap; box-sizing:border-box;
    margin:0; padding:.4rem .85rem; color:#18151a; background:#cefa2b;
  }
  html body details.ats-index > div > a[href] {
    display:inline-flex;align-items:center;box-sizing:border-box;min-height:44px;max-width:100%;padding:.44rem 0;margin:0;
    background:none;box-shadow:none;color:#18151a;border:0;font:bold 1rem/1.3 system-ui,sans-serif;
    letter-spacing:-.02em; text-transform:none; text-align:left; text-decoration:underline;
    text-underline-offset:.2em;white-space:normal;overflow-wrap:anywhere;
  }
  html body details.ats-index > div > a[href]::after,html body details.ats-index > div > a[href]::before { content:none }
  html body details.ats-index > div > a[href]:hover { color:#461296; text-decoration-thickness:3px }
  html body details.ats-index :is(summary,a):focus-visible { outline:3px solid #6022c9; outline-offset:3px }
}
@media screen and (max-width:38rem) {
  html body details.ats-index {flex:0 1 auto;width:100%}
  html body details.ats-index > summary {width:100%;margin-top:.4rem}
}
@media print {html body details.ats-index {display:none!important}}
@media screen {html body nav details.ats-index {flex-basis:100%} html body nav details.ats-index > summary {margin-inline:0}}
</style>
<!--
Copyright 2018 The Fraunces Project Authors (https://github.com/undercasetype/Fraunces)
Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
-->
</head><body>
<header><a href="https://alberttansinhon.com/"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50">
<path fill="#ff451c" d="m21 0 7 1-1 15L36 3l5 4-10 12 15-7 3 7-16 4 17 2-2 7-15-4 12 10-5 5-10-12 5 16-7 2-3-16-4 17-7-2 6-16L8 44l-4-6 13-10-16 5-1-8 16-1L1 17l4-6 14 9L9 5l7-3 6 14Z"/>
<circle cx="25" cy="25" r="4.2" fill="#18151a"/>
</svg> Albert Tan Sin Hon</a></header>
<main>
  <h1>Atlas citation <em>diagnostics</em></h1>
  <p>The organiser records which conversion failed, the selected style and the output. A visitor may choose to send an edited example for private review.</p>
  <p><a href="https://albertito-ai.github.io/atlas-footnote-organiser/">Open the Atlas Footnote Organiser</a></p>
</main>
<nav aria-label="Explore Atlas and Albert’s work">
  <a href="https://albertito-ai.github.io/atlas-footnote-organiser/guides/how-to.html#if-a-conversion-stops">If a conversion stops</a>
  <a href="https://alberttansinhon.com/atlas-footnote-organiser/">APA or MLA?</a>
  <a href="https://alberttansinhon.com/legal-reasoning/">Practise legal reasoning</a>
  <a href="https://alberttansinhon.com/writings/">Read Albert’s work</a>
  <details class="ats-index"><summary>More from Albert</summary><div><a href="https://alberttansinhon.com/listen-and-learn/#music">Bert Chan’s music</a><a href="https://alberttansinhon.com/math-arcade/">Math Arcade</a><a href="https://alberttansinhon.com/writings/#book">Books</a><a href="https://thehumanquestionjournal.com/issues/2026-number-1/">THQ Journal</a><a href="https://github.com/Albertito-AI">GitHub projects</a><a href="https://papers.ssrn.com/sol3/cf_dev/AbsByAuth.cfm?per_id=3025132">SSRN papers</a><a href="https://alberttansinhon.com/explore/">Explore all work</a></div></details>
</nav>
</body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    }
    if (pathname==='/v1/examples') return response(410,{error:'Refresh the organiser to share an edited example'},origin);
    const example=pathname==='/v2/examples';
    if (!example && pathname!=='/v1/failures') return response(404,{error:'Unknown route'},origin);
    if (origin!==atlas) return response(403,{error:'Origin not allowed'},origin);
    if (request.method==='OPTIONS') return response(204,null,origin);
    if (request.method!=='POST') return response(405,{error:'POST required'},origin);
    if (request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json') return response(415,{error:'JSON required'},origin);
    const input=await readReport(request);
    const keys=example ? ['id','reason','style','output','consent','example'] : ['id','reason','style','output'];
    if (!input || Object.keys(input).length!==keys.length || !keys.every(key=>Object.hasOwn(input,key)) ||
        typeof input.id!=='string' || !idFormat.test(input.id) || !reasons.has(input.reason) || !styles.has(input.style) ||
        !['cite','reference'].includes(input.output) || (example && (input.consent!==true || typeof input.example!=='string' || !input.example.trim() || input.example.length>4000))) {
      return response(400,{error:'Invalid report'},origin);
    }
    const day=new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);
    try {
      const result=await env.DB.prepare(example ? addExample : saveEvent).bind(input.id,day,input.reason,input.style,input.output,example ? input.example.trim() : null).run();
      if (!result.success) throw new Error('Storage unavailable');
      if (example && !result.meta.changes) return response(409,{error:'Report already has a different example'},origin);
      return response(200,{recorded:true},origin);
    } catch {return response(503,{error:'Log unavailable'},origin);}
  }
};
