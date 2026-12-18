import { PDFLib, loadPdf, readBytes, pdfBlob } from '../core.js';

export default {
  accept: 'application/pdf,.pdf', multiple: true, min: 2,
  dropLabel: 'Drop PDF files here', pickLabel: 'Choose PDF files', button: 'Merge PDF',
  async run({ files, progress }) {
    const { PDFDocument } = await PDFLib();
    const out = await PDFDocument.create();
    for (let i = 0; i < files.length; i++) {
      const src = await loadPdf(await readBytes(files[i]));
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach((p) => out.addPage(p));
      progress((i + 1) / files.length, `Joined ${i + 1} of ${files.length}`);
    }
    return [{ name: 'merged.pdf', blob: pdfBlob(await out.save()) }];
  },
};
