import { readBytes, openForRender, h, UserError } from '../core.js';
import { pageLines } from './text.js';

async function allLines(file) {
  const doc = await openForRender(await readBytes(file));
  const lines = [];
  for (let i = 1; i <= doc.numPages; i++) (await pageLines(doc, i)).forEach((text) => lines.push({ text, page: i }));
  doc.destroy();
  return lines;
}

/** Line-by-line differences: ops of '=', '-' (only in old) and '+' (only in new). */
function diff(a, b) {
  let s = 0;
  while (s < a.length && s < b.length && a[s].text === b[s].text) s++;
  let ea = a.length;
  let eb = b.length;
  while (ea > s && eb > s && a[ea - 1].text === b[eb - 1].text) { ea--; eb--; }
  const n = ea - s;
  const m = eb - s;
  if (n * m > 25_000_000) throw new UserError('These files are too different or too long to compare here.');
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = a[s + i].text === b[s + j].text ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const ops = [];
  for (let i = 0; i < s; i++) ops.push({ t: '=', a: a[i], b: b[i] });
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[s + i].text === b[s + j].text) { ops.push({ t: '=', a: a[s + i], b: b[s + j] }); i++; j++; }
    else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) ops.push({ t: '-', a: a[s + i++] });
    else ops.push({ t: '+', b: b[s + j++] });
  }
  while (i < n) ops.push({ t: '-', a: a[s + i++] });
  while (j < m) ops.push({ t: '+', b: b[s + j++] });
  for (let k = 0; k < a.length - ea; k++) ops.push({ t: '=', a: a[ea + k], b: b[eb + k] });
  return ops;
}

export default {
  accept: 'application/pdf,.pdf', multiple: true, min: 2, max: 2,
  dropLabel: 'Drop the two PDFs here', pickLabel: 'Choose two PDFs', button: 'Compare',
  async run(ctx) {
    const { files, progress } = ctx;
    progress(0.1, 'Reading the old file…');
    const oldLines = await allLines(files[0]);
    progress(0.5, 'Reading the new file…');
    const newLines = await allLines(files[1]);
    if (!oldLines.length || !newLines.length) {
      throw new UserError('One of these PDFs has no text inside, so there is nothing to compare. Scans are pictures and need OCR first.');
    }
    progress(0.8, 'Comparing…');
    const ops = diff(oldLines, newLines);
    const removed = ops.filter((o) => o.t === '-').length;
    const added = ops.filter((o) => o.t === '+').length;
    const node = h('div', { class: 'diff' });
    const context = 2;
    let k = 0;
    while (k < ops.length) {
      if (ops[k].t === '=') { k++; continue; }
      let from = k;
      let to = k;
      while (to < ops.length && (ops[to].t !== '=' || ops.slice(to, to + 2 * context + 1).some((o) => o.t !== '='))) to++;
      from = Math.max(0, from - context);
      const end = Math.min(ops.length, to + context);
      const first = ops.slice(from, end).find((o) => o.a)?.a;
      const second = ops.slice(from, end).find((o) => o.b)?.b;
      node.append(h('div', { class: 'hunk' },
        h('div', { class: 'hunk-head', text: [first && `Old page ${first.page}`, second && `New page ${second.page}`].filter(Boolean).join(' · ') }),
        ...ops.slice(from, end).map((o) => h('div', { class: `line ${o.t === '-' ? 'del' : o.t === '+' ? 'add' : ''}` },
          h('span', { class: 'mark-sign', 'aria-hidden': true, text: o.t === '=' ? ' ' : o.t }),
          h('span', { class: 'sr', text: o.t === '-' ? 'Removed: ' : o.t === '+' ? 'Added: ' : '' }),
          (o.a || o.b).text))));
      k = end;
    }
    ctx.summary = removed || added ? `${removed} line${removed === 1 ? '' : 's'} removed, ${added} line${added === 1 ? '' : 's'} added. Text only: pictures and layout are not compared.` : 'No text differences found. Pictures and layout are not compared.';
    return removed || added ? [{ node }] : [];
  },
};
