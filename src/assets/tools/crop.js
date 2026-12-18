import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, openForRender, renderPage, h, UserError } from '../core.js';

const MM = 72 / 25.4;

/** Screen margins (top, right, bottom, left) -> margins on the unturned page. */
function unturned(rot, m) {
  if (rot === 90) return { left: m.top, bottom: m.left, right: m.bottom, top: m.right };
  if (rot === 180) return { left: m.right, right: m.left, bottom: m.top, top: m.bottom };
  if (rot === 270) return { left: m.bottom, right: m.top, top: m.left, bottom: m.right };
  return m;
}

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Crop PDF',
  optionsView(box, { files }) {
    const fields = {};
    let page = { w: 210, h: 297 };
    const shade = () => h('div', { class: 'shade' });
    const shades = { top: shade(), right: shade(), bottom: shade(), left: shade() };
    const stage = h('div', { class: 'crop-stage' }, ...Object.values(shades));
    const read = () => Object.fromEntries(['top', 'right', 'bottom', 'left'].map((k) => [k, Math.max(0, Number(fields[k].value) || 0)]));
    const paint = () => {
      const m = read();
      shades.top.style.cssText = `top:0;left:0;right:0;height:${(m.top / page.h) * 100}%`;
      shades.bottom.style.cssText = `bottom:0;left:0;right:0;height:${(m.bottom / page.h) * 100}%`;
      shades.left.style.cssText = `top:0;bottom:0;left:0;width:${(m.left / page.w) * 100}%`;
      shades.right.style.cssText = `top:0;bottom:0;right:0;width:${(m.right / page.w) * 100}%`;
    };
    const row = (key, label) => {
      fields[key] = h('input', { id: `crop-${key}`, type: 'number', min: 0, step: 1, value: 0, oninput: paint });
      return h('div', { class: 'field number' }, h('label', { for: `crop-${key}`, text: label }), fields[key]);
    };
    box.append(h('div', { class: 'crop' },
      h('div', { class: 'crop-fields' }, row('top', 'Top (mm)'), row('right', 'Right (mm)'), row('bottom', 'Bottom (mm)'), row('left', 'Left (mm)'),
        h('small', { text: 'Applied to every page. The grey area is cut away.' })),
      stage));
    let gone = false;
    (async () => {
      try {
        const doc = await openForRender(await readBytes(files[0]));
        const first = await doc.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        page = { w: vp.width / MM, h: vp.height / MM };
        const canvas = await renderPage(doc, 1, { width: 320 });
        if (!gone) stage.prepend(canvas);
        doc.destroy();
        paint();
      } catch { /* the preview is only a help */ }
    })();
    return {
      getOptions: read,
      validate() {
        const m = read();
        if (m.left + m.right >= page.w - 10 || m.top + m.bottom >= page.h - 10) return 'That cuts away almost the whole page. Use smaller margins.';
        return null;
      },
      destroy() { gone = true; },
    };
  },
  async run({ files, opts, progress }) {
    const doc = await loadPdf(await readBytes(files[0]));
    const m = { top: opts.top * MM, right: opts.right * MM, bottom: opts.bottom * MM, left: opts.left * MM };
    const pages = doc.getPages();
    pages.forEach((page, i) => {
      const rot = ((page.getRotation().angle % 360) + 360) % 360;
      const u = unturned(rot, m);
      const box = page.getCropBox();
      const w = box.width - u.left - u.right;
      const hh = box.height - u.top - u.bottom;
      if (w < 20 || hh < 20) throw new UserError(`Page ${i + 1} is too small for that crop. Use smaller margins.`);
      page.setCropBox(box.x + u.left, box.y + u.bottom, w, hh);
    });
    progress(1);
    return [{ name: `${baseName(files[0].name)}-cropped.pdf`, blob: pdfBlob(await doc.save()), note: 'edges hidden, not erased' }];
  },
};
