import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, openForRender, UserError } from '../core.js';

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Compress PDF',
  options: [
    { id: 'mode', label: 'Mode', type: 'select', default: 'keep', choices: [['keep', 'Keep text (small savings)'], ['small', 'Smaller file (pages become pictures)']] },
    { id: 'level', label: 'Picture quality', type: 'select', default: 'balanced', showIf: (o) => o.mode === 'small', hint: 'Text will no longer be selectable or searchable.', choices: [['high', 'High (150 dpi)'], ['balanced', 'Balanced (110 dpi)'], ['low', 'Smallest (80 dpi)']] },
  ],
  async run({ files, opts, progress }) {
    const original = files[0];
    const name = `${baseName(original.name)}-compressed.pdf`;
    let blob;
    if (opts.mode === 'keep') {
      const doc = await loadPdf(await readBytes(original));
      blob = pdfBlob(await doc.save({ useObjectStreams: true }));
      progress(1);
    } else {
      const { PDFDocument } = await PDFLib();
      const spec = { high: [150, 0.8], balanced: [110, 0.65], low: [80, 0.5] }[opts.level];
      const src = await openForRender(await readBytes(original));
      const out = await PDFDocument.create();
      for (let i = 1; i <= src.numPages; i++) {
        const page = await src.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(spec[0] / 72, Math.sqrt(16_000_000 / (base.width * base.height)));
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        const c = canvas.getContext('2d');
        c.fillStyle = '#fff';
        c.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: c, canvas, viewport: vp }).promise;
        const jpg = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', spec[1]));
        const img = await out.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
        out.addPage([base.width, base.height]).drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
        page.cleanup();
        canvas.width = canvas.height = 0;
        progress(i / src.numPages, `Page ${i} of ${src.numPages}`);
      }
      src.destroy();
      blob = pdfBlob(await out.save());
    }
    if (blob.size >= original.size) {
      return [{ name: original.name, blob: original, note: `This file is already compact: the new version was not smaller (${Math.round((blob.size / original.size) * 100)}%). Your original is returned.` }];
    }
    const saved = Math.round((1 - blob.size / original.size) * 100);
    return [{ name, blob, note: `${saved}% smaller than the original` }];
  },
};
