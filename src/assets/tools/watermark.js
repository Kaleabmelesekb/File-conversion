import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, UserError } from '../core.js';
import { view, drawText, centred, checkLatin } from './stamp.js';

const colours = { grey: [0.45, 0.45, 0.45], red: [0.8, 0.1, 0.1], blue: [0.1, 0.3, 0.8], black: [0, 0, 0] };

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Add watermark',
  options: [
    { id: 'text', label: 'Text', type: 'text', default: 'CONFIDENTIAL', placeholder: 'e.g. DRAFT' },
    { id: 'layout', label: 'Layout', type: 'select', default: 'center', choices: [['center', 'One in the middle'], ['repeat', 'Repeat across the page']] },
    { id: 'angle', label: 'Angle', type: 'select', default: 45, choices: [[45, 'Rising diagonal'], [0, 'Flat'], [-45, 'Falling diagonal']] },
    { id: 'size', label: 'Text size', type: 'number', default: 64, min: 8, max: 300, step: 1 },
    { id: 'opacity', label: 'See-through', type: 'range', default: 0.25, min: 0.05, max: 1, step: 0.05, hint: 'Lower is fainter.' },
    { id: 'colour', label: 'Colour', type: 'select', default: 'grey', choices: [['grey', 'Grey'], ['red', 'Red'], ['blue', 'Blue'], ['black', 'Black']] },
  ],
  async run({ files, opts, progress }) {
    const { StandardFonts, rgb, degrees } = await PDFLib();
    const text = String(opts.text || '').trim();
    if (!text) throw new UserError('Type the watermark text.');
    const doc = await loadPdf(await readBytes(files[0]));
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    if (!checkLatin(font, text)) throw new UserError('For now the watermark can only use English letters, numbers and common symbols.');
    const size = Math.min(300, Math.max(8, opts.size || 64));
    const theta = Number(opts.angle);
    const a = (theta * Math.PI) / 180;
    const [r, g, b] = colours[opts.colour] || colours.grey;
    const w = font.widthOfTextAtSize(text, size);
    const pages = doc.getPages();
    pages.forEach((page, i) => {
      const v = view(page);
      const spots = [];
      if (opts.layout === 'center') spots.push([v.width / 2, v.height / 2]);
      else {
        const stepX = w + size * 1.5;
        const stepY = size * 3;
        const reach = Math.hypot(v.width, v.height);
        for (let j = -reach; j <= reach; j += stepY) {
          for (let k = -reach; k <= reach; k += stepX) {
            // A grid turned by the angle, centred on the page.
            const x = v.width / 2 + k * Math.cos(a) - j * Math.sin(a);
            const y = v.height / 2 + k * Math.sin(a) + j * Math.cos(a);
            if (x > -w && x < v.width + w && y > -size && y < v.height + size) spots.push([x, y]);
          }
        }
      }
      for (const [cx, cy] of spots) {
        const s = centred(cx, cy, w, size, theta);
        drawText(page, font, text, s.x, s.y, { size, theta, color: rgb(r, g, b), opacity: opts.opacity, degrees });
      }
      if (i % 10 === 0) progress((i + 1) / pages.length);
    });
    return [{ name: `${baseName(files[0].name)}-watermarked.pdf`, blob: pdfBlob(await doc.save()) }];
  },
};
