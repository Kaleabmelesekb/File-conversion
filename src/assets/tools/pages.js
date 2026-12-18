// Split, remove, extract and rotate share this: open a PDF, choose pages, write a new PDF.
import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, parseGroups, parsePages, UserError } from '../core.js';

const pdfOnly = { accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF' };

async function copyOf(src, indices) {
  const { PDFDocument } = await PDFLib();
  const out = await PDFDocument.create();
  (await out.copyPages(src, indices)).forEach((p) => out.addPage(p));
  return pdfBlob(await out.save());
}

export const split = {
  ...pdfOnly, button: 'Split PDF',
  options: [
    { id: 'mode', label: 'Split by', type: 'select', default: 'ranges', choices: [['ranges', 'Page ranges'], ['every', 'Every N pages'], ['each', 'One file per page']] },
    { id: 'ranges', label: 'Ranges', type: 'text', default: '', placeholder: 'e.g. 1-3, 4-9, 10-', hint: 'Each comma-separated part becomes its own file.', showIf: (o) => o.mode === 'ranges' },
    { id: 'every', label: 'Pages per file', type: 'number', default: 5, min: 1, step: 1, showIf: (o) => o.mode === 'every' },
  ],
  async run({ files, opts, progress }) {
    const src = await loadPdf(await readBytes(files[0]));
    const total = src.getPageCount();
    let groups;
    if (opts.mode === 'ranges') groups = parseGroups(opts.ranges, total);
    else if (opts.mode === 'every') {
      const n = Math.floor(opts.every);
      if (!(n >= 1)) throw new UserError('Pages per file must be 1 or more.');
      groups = [];
      for (let i = 0; i < total; i += n) groups.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k));
    } else groups = Array.from({ length: total }, (_, i) => [i]);
    if (groups.length > 500) throw new UserError('That would make more than 500 files. Choose bigger groups.');
    const base = baseName(files[0].name);
    const width = String(groups.length).length;
    const out = [];
    for (let i = 0; i < groups.length; i++) {
      const first = groups[i][0] + 1;
      const last = groups[i].at(-1) + 1;
      out.push({
        name: `${base}-${String(i + 1).padStart(width, '0')}.pdf`,
        blob: await copyOf(src, groups[i]),
        note: first === last ? `page ${first}` : `pages ${first}-${last}`,
      });
      progress((i + 1) / groups.length, `Made ${i + 1} of ${groups.length}`);
    }
    return out;
  },
};

export const remove = {
  ...pdfOnly, button: 'Remove pages',
  options: [{ id: 'pages', label: 'Pages to remove', type: 'text', default: '', placeholder: 'e.g. 2, 5-7', hint: 'Use "last" for the last page.' }],
  async run({ files, opts }) {
    const src = await loadPdf(await readBytes(files[0]));
    const total = src.getPageCount();
    const gone = new Set(parsePages(opts.pages, total));
    const keep = src.getPageIndices().filter((i) => !gone.has(i));
    if (!keep.length) throw new UserError('That would remove every page. Keep at least one.');
    return [{ name: `${baseName(files[0].name)}-removed.pdf`, blob: await copyOf(src, keep), note: `${keep.length} of ${total} pages kept` }];
  },
};

export const extract = {
  ...pdfOnly, button: 'Extract pages',
  options: [{ id: 'pages', label: 'Pages to keep', type: 'text', default: '', placeholder: 'e.g. 1, 4-6, 9', hint: 'Pages come out in the order you type them.' }],
  async run({ files, opts }) {
    const src = await loadPdf(await readBytes(files[0]));
    const keep = parsePages(opts.pages, src.getPageCount());
    return [{ name: `${baseName(files[0].name)}-extract.pdf`, blob: await copyOf(src, keep), note: `${keep.length} page${keep.length === 1 ? '' : 's'}` }];
  },
};

export const rotate = {
  accept: 'application/pdf,.pdf', multiple: true, ordered: false,
  dropLabel: 'Drop PDF files here', pickLabel: 'Choose PDF files', button: 'Rotate PDF',
  options: [
    { id: 'angle', label: 'Turn', type: 'select', default: 90, choices: [[90, '90° clockwise'], [180, '180°'], [270, '90° counter-clockwise']] },
    { id: 'pages', label: 'Pages', type: 'text', default: 'all', placeholder: 'all, or e.g. 2, 4-6', hint: 'Applied to each file you add.' },
  ],
  async run({ files, opts, progress }) {
    const { degrees } = await PDFLib();
    const out = [];
    for (let f = 0; f < files.length; f++) {
      const doc = await loadPdf(await readBytes(files[f]));
      const chosen = parsePages(opts.pages, doc.getPageCount());
      const pages = doc.getPages();
      chosen.forEach((i) => pages[i].setRotation(degrees((pages[i].getRotation().angle + Number(opts.angle)) % 360)));
      out.push({ name: `${baseName(files[f].name)}-rotated.pdf`, blob: pdfBlob(await doc.save()), note: `${chosen.length} page${chosen.length === 1 ? '' : 's'} turned` });
      progress((f + 1) / files.length);
    }
    return out;
  },
};
