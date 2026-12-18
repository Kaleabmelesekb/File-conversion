// End-to-end check: drives each tool in a real browser and saves what it produces to tests/out/.
// Run: node build.mjs && python3 -m http.server 8080 -d dist &   then   node tests/e2e.mjs
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:8080';
const FX = resolve('tests/fixtures');
const OUT = resolve('tests/out');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const fx = (...n) => n.map((x) => `${FX}/${x}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1100, height: 900 } });
const problems = [];

async function tool(name, slug, files, setup, { shot } = {}) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errs.push(`console: ${m.text()}`));
  page.on('requestfailed', (r) => errs.push(`requestfailed: ${r.url()}`));
  try {
    await page.goto(`${BASE}/${slug}/`);
    await page.setInputFiles('#workspace input[type=file]', files);
    await page.waitForSelector('.actions:not([hidden]) .button.primary:not([disabled])', { timeout: 30000 });
    if (setup) await setup(page);
    await page.click('.actions .button.primary');
    await page.waitForSelector('.results:not([hidden]), .status.warn', { timeout: 90000 });
    const warn = await page.$('.status.warn');
    if (warn && (await warn.textContent())) throw new Error(`tool says: ${await warn.textContent()}`);
    const saved = [];
    const buttons = await page.$$('.result .button');
    for (let i = 0; i < buttons.length; i++) {
      const [dl] = await Promise.all([page.waitForEvent('download'), buttons[i].click()]);
      const path = `${OUT}/${name}__${dl.suggestedFilename()}`;
      await dl.saveAs(path);
      saved.push(path);
    }
    const summary = (await page.$eval('.results', (r) => r.innerText)).replace(/\s+/g, ' ').slice(0, 220);
    if (shot) await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    console.log(`OK   ${name}: ${saved.length} file(s) | ${summary}`);
    if (errs.length) { console.log(`     console problems: ${errs.join(' | ')}`); problems.push(name); }
    return { page, saved };
  } catch (e) {
    console.log(`FAIL ${name}: ${e.message}`);
    if (errs.length) console.log(`     ${errs.join(' | ')}`);
    problems.push(name);
    await page.screenshot({ path: `${OUT}/${name}-FAIL.png`, fullPage: true }).catch(() => {});
    return { page, saved: [] };
  } finally {
    await page.close();
  }
}
const set = (page, id, v) => page.fill(`#o-${id}`, String(v));
const pick = (page, id, v) => page.selectOption(`#o-${id}`, String(v));

await tool('merge', 'merge-pdf', fx('a.pdf', 'b.pdf'), null, { shot: true });
await tool('split-each', 'split-pdf', fx('a.pdf'), (p) => pick(p, 'mode', 'each'));
await tool('split-ranges', 'split-pdf', fx('a.pdf'), (p) => set(p, 'ranges', '1-2, 3'));
await tool('remove', 'remove-pdf-pages', fx('a.pdf'), (p) => set(p, 'pages', '2'));
await tool('extract', 'extract-pdf-pages', fx('a.pdf'), (p) => set(p, 'pages', '3, 1'));
await tool('rotate', 'rotate-pdf', fx('rotated.pdf'), (p) => pick(p, 'angle', 90));
await tool('numbers', 'add-page-numbers', fx('a.pdf'), (p) => pick(p, 'format', 'of'));
await tool('numbers-rotated', 'add-page-numbers', fx('rotated.pdf'), (p) => pick(p, 'format', 'page'));
await tool('watermark', 'add-watermark', fx('a.pdf'), null, { shot: false });
await tool('watermark-rotated-repeat', 'add-watermark', fx('rotated.pdf'), (p) => pick(p, 'layout', 'repeat'));
await tool('crop', 'crop-pdf', fx('rotated.pdf'), async (p) => { for (const k of ['top', 'right', 'bottom', 'left']) await p.fill(`#crop-${k}`, '20'); await p.waitForTimeout(500); }, { shot: true });
await tool('compress-keep', 'compress-pdf', fx('a.pdf'));
await tool('compress-small', 'compress-pdf', fx('scan.pdf'), (p) => pick(p, 'mode', 'small'));
await tool('jpg2pdf', 'jpg-to-pdf', fx('photo.jpg', 'green.png'));
await tool('scan', 'scan-to-pdf', fx('photo.jpg'));
await tool('pdf2jpg', 'pdf-to-jpg', fx('a.pdf'));
await tool('pdf2text', 'pdf-to-text', fx('a.pdf'));

await tool('organize', 'organize-pdf', fx('a.pdf'), async (p) => {
  await p.waitForSelector('.tile canvas', { timeout: 20000 });
  await p.waitForFunction(() => document.querySelectorAll('.tile').length === 3);
  const tiles = await p.$$('.tile');
  await (await tiles[0].$('[title="Turn right"]')).click();
  await (await tiles[1].$('[title="Delete or restore this page"]')).click();
  await (await tiles[2].$('[title="Add a blank page after this one"]')).click();
}, { shot: true });

await tool('sign', 'sign-pdf', fx('a.pdf'), async (p) => {
  await p.waitForSelector('.sign-page');
  const pad = await p.$('.pad');
  const box = await pad.boundingBox();
  await p.mouse.move(box.x + 40, box.y + 60);
  await p.mouse.down();
  for (let i = 0; i < 30; i++) await p.mouse.move(box.x + 40 + i * 8, box.y + 60 + Math.sin(i / 3) * 30);
  await p.mouse.up();
  await p.click('text=Use this signature');
  await p.waitForSelector('.sig-overlay:not([hidden])');
  const page = await p.$('.sign-page');
  const pb = await page.boundingBox();
  await p.mouse.click(pb.x + pb.width * 0.5, pb.y + pb.height * 0.6);
  await p.selectOption('select[aria-label="Put the signature on"]', 'all');
}, { shot: true });

await tool('compare', 'compare-pdf', fx('a.pdf', 'a2.pdf'), null, { shot: true });

// Home page: drop -> choose a tool -> the file arrives there.
{
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  await page.setInputFiles('#home-input', fx('a.pdf'));
  await page.waitForSelector('#chooser:not([hidden]) a');
  await page.screenshot({ path: `${OUT}/home-chooser.png`, fullPage: true });
  await page.click('#chooser a:has-text("Compress PDF")');
  await page.waitForSelector('.files .file-name');
  console.log(`${(await page.textContent('.files .file-name')) === 'a.pdf' ? 'OK  ' : 'FAIL'} home handoff -> ${page.url()}`);
  await page.close();
  const home = await ctx.newPage();
  await home.goto(`${BASE}/`);
  await home.screenshot({ path: `${OUT}/home.png`, fullPage: true });
  await home.setViewportSize({ width: 390, height: 800 });
  await home.screenshot({ path: `${OUT}/home-mobile.png`, fullPage: true });
  await home.close();
}

await browser.close();
console.log(problems.length ? `\nProblems: ${problems.join(', ')}` : '\nAll scenarios ran.');
process.exit(problems.length ? 1 : 0);
