import { readBytes, baseName, openForRender, UserError } from '../core.js';
import { pageLines } from './text.js';

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Extract text',
  options: [{ id: 'marks', label: 'Mark where each page starts', type: 'checkbox', default: true }],
  async run({ files, opts, progress }) {
    const doc = await openForRender(await readBytes(files[0]));
    const parts = [];
    let words = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const lines = await pageLines(doc, i);
      words += lines.join(' ').split(/\s+/).filter(Boolean).length;
      parts.push((opts.marks ? `--- Page ${i} ---\n` : '') + lines.join('\n'));
      progress(i / doc.numPages, `Page ${i} of ${doc.numPages}`);
    }
    doc.destroy();
    if (!words) throw new UserError('This PDF has no text inside. It is probably a scan, which is a picture of a page. Reading scans needs OCR, which is not available yet.');
    return [{ name: `${baseName(files[0].name)}.txt`, blob: new Blob([parts.join('\n\n')], { type: 'text/plain;charset=utf-8' }), note: `${words.toLocaleString()} words` }];
  },
};
