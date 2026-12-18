import { readBytes, baseName, openForRender, parsePages, UserError } from '../core.js';

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Convert to images',
  options: [
    { id: 'pages', label: 'Pages', type: 'text', default: 'all', placeholder: 'all, or e.g. 1-3, 7' },
    { id: 'type', label: 'Image type', type: 'select', default: 'jpg', choices: [['jpg', 'JPG (smaller)'], ['png', 'PNG (sharper edges)']] },
    { id: 'dpi', label: 'Sharpness', type: 'select', default: 150, choices: [[72, '72 dpi, small'], [150, '150 dpi, screens'], [220, '220 dpi, print'], [300, '300 dpi, large']] },
  ],
  async run({ files, opts, progress }) {
    const doc = await openForRender(await readBytes(files[0]));
    const pages = parsePages(opts.pages, doc.numPages);
    if (pages.length > 400) throw new UserError('Choose 400 pages or fewer at a time.');
    const mime = opts.type === 'png' ? 'image/png' : 'image/jpeg';
    const width = String(doc.numPages).length;
    const out = [];
    let clamped = false;
    for (let k = 0; k < pages.length; k++) {
      const page = await doc.getPage(pages[k] + 1);
      const base = page.getViewport({ scale: 1 });
      const want = Number(opts.dpi) / 72;
      const scale = Math.min(want, Math.sqrt(16_000_000 / (base.width * base.height)));
      clamped ||= scale < want;
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: c, canvas, viewport: vp }).promise;
      const blob = await new Promise((r) => canvas.toBlob(r, mime, 0.92));
      out.push({ name: `${baseName(files[0].name)}-page-${String(pages[k] + 1).padStart(width, '0')}.${opts.type}`, blob, note: `${canvas.width}×${canvas.height}px` });
      page.cleanup();
      canvas.width = canvas.height = 0;
      progress((k + 1) / pages.length, `Page ${k + 1} of ${pages.length}`);
    }
    doc.destroy();
    if (clamped) out[0].note += ' · very large pages were drawn a little smaller to fit your device';
    return out;
  },
};
