import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, UserError } from '../core.js';
import { view, drawText, checkLatin } from './stamp.js';

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Add numbers',
  options: [
    { id: 'position', label: 'Position', type: 'select', default: 'bottom-center', choices: [['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['top-center', 'Top centre'], ['top-right', 'Top right'], ['top-left', 'Top left']] },
    { id: 'format', label: 'Format', type: 'select', default: 'n', choices: [['n', '1'], ['page', 'Page 1'], ['of', 'Page 1 of 10'], ['slash', '1 / 10'], ['dash', '- 1 -']] },
    { id: 'from', label: 'Start on page', type: 'number', default: 1, min: 1, step: 1, hint: 'Pages before this stay without a number, for a cover.' },
    { id: 'first', label: 'First number shown', type: 'number', default: 1, min: 0, step: 1 },
    { id: 'size', label: 'Text size', type: 'number', default: 11, min: 6, max: 48, step: 1 },
  ],
  async run({ files, opts, progress }) {
    const { StandardFonts, rgb, degrees } = await PDFLib();
    const doc = await loadPdf(await readBytes(files[0]));
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const from = Math.floor(opts.from);
    if (!(from >= 1) || from > pages.length) throw new UserError(`Start on a page from 1 to ${pages.length}.`);
    const size = Math.min(48, Math.max(6, opts.size || 11));
    const shown = pages.length - from + 1;
    const [vert, horiz] = opts.position.split('-');
    pages.forEach((page, i) => {
      if (i + 1 < from) return;
      const n = Math.floor(opts.first) + (i + 1 - from);
      const last = Math.floor(opts.first) + shown - 1;
      const text = { n: `${n}`, page: `Page ${n}`, of: `Page ${n} of ${last}`, slash: `${n} / ${last}`, dash: `- ${n} -` }[opts.format];
      if (!checkLatin(font, text)) throw new UserError('That text cannot be drawn.');
      const v = view(page);
      const w = font.widthOfTextAtSize(text, size);
      const margin = 28;
      const x = horiz === 'left' ? margin : horiz === 'right' ? v.width - margin - w : (v.width - w) / 2;
      const y = vert === 'top' ? v.height - margin - size * 0.7 : margin;
      drawText(page, font, text, x, y, { size, color: rgb(0, 0, 0), degrees });
      if (i % 20 === 0) progress((i + 1) / pages.length);
    });
    return [{ name: `${baseName(files[0].name)}-numbered.pdf`, blob: pdfBlob(await doc.save()), note: `${shown} page${shown === 1 ? '' : 's'} numbered` }];
  },
};
