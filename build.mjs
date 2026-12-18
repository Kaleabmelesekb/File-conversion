// Builds the static site into dist/. No dependencies: `node build.mjs`.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { categories, tools, byId } from './tools.mjs';

const cfg = JSON.parse(await readFile('site.config.json', 'utf8'));
const base = cfg.url.endsWith('/') ? cfg.url : `${cfg.url}/`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// How many files each tool accepts. Used on the home page to offer only tools that fit what was dropped.
const limits = { merge: [2, 999], rotate: [1, 999], jpg2pdf: [1, 999], scan: [1, 999], compare: [2, 2] };
const lim = (id) => limits[id] || [1, 1];
// Tools worth suggesting after a result, most useful first.
const popular = ['compress', 'merge', 'split', 'organize', 'sign', 'numbers', 'watermark', 'rotate', 'crop', 'pdf2jpg'];

const catColour = { organize: 'c', optimize: 'm', convert: 'y', edit: 'k' };
const catOf = Object.fromEntries(categories.map((c) => [c.id, c]));

const mark = `<svg class="mark" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 3h12l6 6v16H5z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M17 3v6h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M5 17h18" stroke="var(--proof)" stroke-width="2.2"/></svg>`;

function shell({ root, title, desc, canonical, body, extraHead = '', script = '' }) {
  const ads = cfg.adsenseClient ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(cfg.adsenseClient)}" crossorigin="anonymous"></script>` : '';
  return `<!doctype html>
<html lang="en" data-root="${root}"${cfg.adsenseClient ? ' data-ads="1"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#ffffff">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}assets/app.css">
${extraHead}${ads}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
  <a class="brand" href="${root}">${mark}<span>${esc(cfg.name)}</span></a>
  <nav aria-label="Main"><a href="${root}#tools">All tools</a><a href="${root}about/">About</a><a href="${root}privacy/">Privacy</a></nav>
</div></header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap">
  <p><strong>${esc(cfg.name)}</strong>. Your files are opened and changed inside your browser. They are never uploaded.</p>
  <p><a href="${root}about/">About</a> · <a href="${root}privacy/">Privacy</a>${cfg.contactEmail ? ` · <a href="mailto:${esc(cfg.contactEmail)}">Contact</a>` : ''}${cfg.supportUrl ? ` · <a href="${esc(cfg.supportUrl)}">Support this site</a>` : ''}</p>
</div></footer>
${script}
</body>
</html>
`;
}

const ad = (slot) => `<aside class="ad" data-slot="${slot}" aria-label="Advertisement" hidden></aside>`;

function toolRows(list, root) {
  return list.map((t) => `<li class="row ${catColour[t.category]}"><a href="${root}${t.slug}/"><span class="row-name">${esc(t.name)}</span><span class="row-desc">${esc(t.short)}</span></a></li>`).join('\n');
}

// ---------- home ----------
function home() {
  const groups = categories.map((c) => `
<section class="group ${catColour[c.id]}" aria-labelledby="g-${c.id}">
  <h3 id="g-${c.id}"><span class="swatch" aria-hidden="true"></span>${esc(c.name)}<span class="blurb">${esc(c.blurb)}</span></h3>
  <ul class="rows">
${toolRows(tools.filter((t) => t.category === c.id), './')}
  </ul>
</section>`).join('\n');
  const data = JSON.stringify(tools.map((t) => ({ id: t.id, slug: t.slug, name: t.name, short: t.short, takes: t.takes, min: lim(t.id)[0], max: lim(t.id)[1] })));
  const body = `
<section class="hero"><div class="wrap">
  <h1>Fix a PDF without sending it anywhere.</h1>
  <p class="lede">Merge, split, compress, sign and convert. Everything runs in your browser, so your files stay on your device.</p>
  <div class="frame" id="home-drop">
    <div class="drop home" tabindex="0" role="button" aria-label="Choose files">
      <span class="drop-title">Drop PDFs or images here</span>
      <span class="drop-or">or</span>
      <span class="button primary">Choose files</span>
      <span class="drop-note">Nothing is uploaded.</span>
    </div>
    <input type="file" id="home-input" multiple accept="application/pdf,.pdf,image/*" hidden>
    <div id="chooser" hidden></div>
  </div>
</div></section>
<div class="wrap">
${ad('home')}
<section class="index" id="tools" aria-labelledby="all-tools">
  <h2 id="all-tools">All tools</h2>
${groups}
</section>
<section class="why">
  <h2>Why it is different</h2>
  <dl>
    <div><dt>Your files stay with you</dt><dd>Other sites upload your file to a server. Here the work happens in your browser tab, which is also why it needs no sign-up and has no daily limit.</dd></div>
    <div><dt>Honest about limits</dt><dd>When a tool cannot do something well, it says so. The Compress tool tells you if a file was already small, and gives it back unchanged.</dd></div>
    <div><dt>What is not here yet</dt><dd>Word, Excel and PowerPoint conversion, OCR, and password protection need heavier software. They are planned, and will say clearly where your file goes if that is needed.</dd></div>
  </dl>
</section>
</div>
<script type="application/json" id="tools-data">${data.replace(/</g, '\\u003c')}</script>`;
  const ld = { '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.name, url: base, description: cfg.tagline };
  return shell({
    root: './', title: `${cfg.name}: free PDF tools that run on your device`,
    desc: 'Merge, split, compress, sign, rotate and convert PDF files in your browser. Free, no sign-up, and your files are never uploaded.',
    canonical: base, body, extraHead: `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n`,
    script: `<script type="module" src="./assets/home.js"></script>`,
  });
}

// ---------- tool pages ----------
function related(t) {
  const out = t.id === 'pdf2jpg' ? ['jpg2pdf', 'pdf2text'] : t.id === 'pdf2text' ? ['compare', 'split'] : popular.filter((id) => id !== t.id);
  return out.slice(0, 4).map((id) => byId[id]);
}

function toolPage(t) {
  const root = '../';
  const cat = catOf[t.category];
  const moreSame = tools.filter((x) => x.category === t.category && x.id !== t.id);
  const more = [...moreSame, ...related(t).filter((x) => !moreSame.includes(x))].slice(0, 6);
  const body = `
<div class="wrap tool">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}">${esc(cfg.name)}</a><span aria-hidden="true">/</span><a href="${root}#g-${t.category}">${esc(cat.name)}</a></nav>
  <h1>${esc(t.name)}</h1>
  <p class="lede">${esc(t.short)}</p>
  ${ad('top')}
  <div class="frame" id="workspace" data-tool="${t.id}"><noscript><p class="status warn">This tool needs JavaScript, because the work happens in your browser.</p></noscript></div>
  <section class="how" aria-labelledby="how"><h2 id="how">How it works</h2>
    <ol>${t.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="privacy-line">${t.takes.includes('image') ? 'Your photos' : 'Your files'} are processed on this device. They are never uploaded.</p>
  </section>
  ${ad('middle')}
  <section class="faq" aria-labelledby="faq"><h2 id="faq">Questions</h2>
    <dl>${t.faq.map(([q, a]) => `<div><dt>${esc(q)}</dt><dd>${esc(a)}</dd></div>`).join('')}</dl>
  </section>
  <section class="more" aria-labelledby="more"><h2 id="more">More tools</h2>
    <ul class="rows">${toolRows(more, root)}</ul>
  </section>
</div>
<script type="application/json" id="tool-meta">${JSON.stringify({ id: t.id, name: t.name, takes: t.takes, related: related(t).map((r) => ({ name: r.name, href: `${root}${r.slug}/` })) }).replace(/</g, '\\u003c')}</script>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: `${t.name} (${cfg.name})`, url: `${base}${t.slug}/`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', description: t.desc, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  return shell({
    root, title: `${t.title} | ${cfg.name}`, desc: t.desc, canonical: `${base}${t.slug}/`, body,
    extraHead: ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>\n`).join(''),
    script: `<script type="module" src="${root}assets/page.js"></script>`,
  });
}

// ---------- plain pages ----------
function plain(slug, title, desc, html) {
  const root = '../';
  return shell({ root, title: `${title} | ${cfg.name}`, desc, canonical: `${base}${slug}/`, body: `<div class="wrap prose"><h1>${esc(title)}</h1>${html}</div>` });
}

const about = plain('about', `About ${cfg.name}`, `What ${cfg.name} is and how it works.`, `
<p>${esc(cfg.name)} is a set of free PDF and image tools. The difference from most similar sites is where the work happens: in your browser, on your own device.</p>
<h2>What that means for you</h2>
<ul>
<li>Your files are not uploaded to a server, so nobody else can see or keep them.</li>
<li>There is no account and no daily limit set by the site. The only limit is your device memory.</li>
<li>The tools keep working if your connection drops after the page has loaded.</li>
</ul>
<h2>What it cannot do yet</h2>
<p>Converting between PDF and Word, Excel or PowerPoint, reading scanned pages with OCR, and adding a password need software that does not run well in a browser. They are not offered until they can be done honestly.</p>
<h2>How it is paid for</h2>
<p>The site costs almost nothing to run because it has no servers that process files. It may show advertising. Ads never see your files.</p>
<h2>Software it uses</h2>
<p><a href="https://pdf-lib.js.org">pdf-lib</a> (MIT), <a href="https://mozilla.github.io/pdf.js/">PDF.js</a> (Apache 2.0) and <a href="https://stuk.github.io/jszip/">JSZip</a> (MIT).</p>`);

const privacy = plain('privacy', 'Privacy', `How ${cfg.name} treats your files and data.`, `
<p><strong>Your files are not uploaded.</strong> When you choose a file, your browser reads it and the tool changes it in the same browser tab. The file is not sent to ${esc(cfg.name)} or to anyone else. When you close the tab, the file is gone.</p>
<h2>What is stored on your device</h2>
<p>When you pass a file from one tool to the next, the page keeps it briefly in your browser storage (IndexedDB) and deletes it as soon as the next page has read it. A signature you make is kept only in the open tab.</p>
<h2>Advertising and measurement</h2>
<p>This site may show advertising and may use cookies set by the advertising provider to show and measure ads. Those providers do not receive your files. Where the law requires it, you will be asked for consent before such cookies are used.</p>
<h2>Hosting logs</h2>
<p>Like any website, the host may log technical details of a visit, such as the page requested and your IP address, for security and basic statistics.</p>
${cfg.contactEmail ? `<h2>Questions</h2><p>Write to <a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>.</p>` : ''}`);

// ---------- write ----------
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('src/assets', 'dist/assets', { recursive: true });
await writeFile('dist/index.html', home());
for (const t of tools) {
  await mkdir(`dist/${t.slug}`, { recursive: true });
  await writeFile(`dist/${t.slug}/index.html`, toolPage(t));
}
for (const [slug, html] of [['about', about], ['privacy', privacy]]) {
  await mkdir(`dist/${slug}`, { recursive: true });
  await writeFile(`dist/${slug}/index.html`, html);
}
const urls = [base, ...tools.map((t) => `${base}${t.slug}/`), `${base}about/`, `${base}privacy/`];
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
await writeFile('dist/.nojekyll', '');
console.log(`Built ${tools.length} tool pages into dist/`);
