import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, openForRender, renderPage, h } from '../core.js';
import { view, drawImage } from './stamp.js';

/** Cuts a canvas down to the inked part, with a little room around it. */
function trim(canvas) {
  const { width, height } = canvas;
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  let x0 = width; let y0 = height; let x1 = -1; let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
  }
  if (x1 < 0) return null;
  const pad = 6;
  const out = h('canvas');
  out.width = x1 - x0 + 1 + pad * 2;
  out.height = y1 - y0 + 1 + pad * 2;
  out.getContext('2d').drawImage(canvas, x0, y0, x1 - x0 + 1, y1 - y0 + 1, pad, pad, x1 - x0 + 1, y1 - y0 + 1);
  return out;
}

const STYLES = [
  ['Script', '"Snell Roundhand","Segoe Script","Brush Script MT","Apple Chancery",cursive', 'normal'],
  ['Italic serif', 'Georgia,"Times New Roman",serif', 'italic'],
];

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Save signed PDF',
  optionsView(box, { files }) {
    let gone = false;
    let doc = null;
    let pages = 1;
    const st = { page: 1, sig: null, bytes: null, x: 0.72, y: 0.88, w: 0.26, apply: 'this' };

    // --- making the signature ---
    const pad = h('canvas', { class: 'pad', width: 900, height: 280, 'aria-label': 'Draw your signature here' });
    const ctx = pad.getContext('2d');
    let ink = '#101828';
    let drawing = false;
    const pos = (e) => { const r = pad.getBoundingClientRect(); return [((e.clientX - r.left) * pad.width) / r.width, ((e.clientY - r.top) * pad.height) / r.height]; };
    pad.addEventListener('pointerdown', (e) => { drawing = true; pad.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.1, y); ctx.stroke(); });
    pad.addEventListener('pointermove', (e) => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); });
    ['pointerup', 'pointercancel'].forEach((t) => pad.addEventListener(t, () => { drawing = false; }));

    const typed = h('input', { type: 'text', placeholder: 'Type your name', 'aria-label': 'Your name', maxLength: 40 });
    const styleSel = h('select', { 'aria-label': 'Style' }, STYLES.map(([l], i) => h('option', { value: i, text: l })));
    const upload = h('input', { type: 'file', accept: 'image/*', 'aria-label': 'Signature image' });
    const clean = h('input', { type: 'checkbox', checked: true, id: 'sig-clean' });
    const panes = {
      draw: h('div', { class: 'pane' }, pad, h('div', { class: 'inline-row' },
        h('button', { class: 'button quiet', type: 'button', text: 'Clear', onclick: () => ctx.clearRect(0, 0, pad.width, pad.height) }),
        h('label', { class: 'inline' }, 'Ink ', h('select', { onchange: (e) => { ink = e.target.value; } }, h('option', { value: '#101828', text: 'Black' }), h('option', { value: '#1b3fd0', text: 'Blue' }))))),
      type: h('div', { class: 'pane' }, typed, styleSel),
      upload: h('div', { class: 'pane' }, upload, h('label', { class: 'inline' }, clean, ' Remove white background')),
    };
    let mode = 'draw';
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const showPane = () => {
      Object.entries(panes).forEach(([k, el]) => { el.hidden = k !== mode; });
      [...tabs.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
    };
    [['draw', 'Draw'], ['type', 'Type'], ['upload', 'Upload']].forEach(([k, l]) => tabs.append(h('button', { class: 'tab', type: 'button', role: 'tab', 'data-mode': k, text: l, onclick: () => { mode = k; showPane(); } })));
    const note = h('small', { class: 'sig-note' });

    const make = async () => {
      let c;
      if (mode === 'draw') c = pad;
      else if (mode === 'type') {
        const name = typed.value.trim();
        if (!name) { note.textContent = 'Type your name first.'; return; }
        const [, fam, wt] = STYLES[Number(styleSel.value)];
        const m = h('canvas').getContext('2d');
        m.font = `${wt} 120px ${fam}`;
        c = h('canvas');
        c.width = Math.ceil(m.measureText(name).width) + 40;
        c.height = 200;
        const x = c.getContext('2d');
        x.font = `${wt} 120px ${fam}`;
        x.fillStyle = '#101828';
        x.textBaseline = 'middle';
        x.fillText(name, 20, 100);
      } else {
        const f = upload.files[0];
        if (!f) { note.textContent = 'Choose an image of your signature first.'; return; }
        const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
        c = h('canvas');
        const k = Math.min(1, 900 / bmp.width);
        c.width = Math.round(bmp.width * k);
        c.height = Math.round(bmp.height * k);
        const x = c.getContext('2d');
        x.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        if (clean.checked) {
          const img = x.getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < img.data.length; i += 4) {
            const lum = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3;
            if (lum > 225) img.data[i + 3] = 0;
            else if (lum > 160) img.data[i + 3] = Math.round(((225 - lum) / 65) * img.data[i + 3]);
          }
          x.putImageData(img, 0, 0);
        }
      }
      const t = trim(c);
      if (!t) { note.textContent = 'Nothing to use yet. Draw, type or upload your signature.'; return; }
      st.sig = t;
      st.bytes = new Uint8Array(await (await new Promise((r) => t.toBlob(r, 'image/png'))).arrayBuffer());
      note.textContent = 'Signature ready. Drag it on the page to place it.';
      overlay.src = t.toDataURL('image/png');
      overlay.hidden = false;
      layout();
    };

    // --- placing it ---
    const stage = h('div', { class: 'sign-stage' });
    const overlay = h('img', { class: 'sig-overlay', alt: 'Your signature', hidden: true, draggable: false });
    stage.append(overlay);
    let canvas = null;
    const layout = () => {
      if (!canvas || !st.sig) return;
      const w = st.w * canvas.clientWidth;
      const hh = (w * st.sig.height) / st.sig.width;
      overlay.style.width = `${w}px`;
      overlay.style.left = `${st.x * canvas.clientWidth - w / 2}px`;
      overlay.style.top = `${st.y * canvas.clientHeight - hh / 2}px`;
    };
    const place = (e) => {
      const r = canvas.getBoundingClientRect();
      st.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      st.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      layout();
    };
    let moving = false;
    stage.addEventListener('pointerdown', (e) => { if (!st.sig) return; moving = true; stage.setPointerCapture(e.pointerId); place(e); });
    stage.addEventListener('pointermove', (e) => { if (moving) place(e); });
    ['pointerup', 'pointercancel'].forEach((t) => stage.addEventListener(t, () => { moving = false; }));

    const pageLabel = h('span', { class: 'page-label' });
    const draw = async () => {
      if (!doc) return;
      pageLabel.textContent = `Page ${st.page} of ${pages}`;
      const c = await renderPage(doc, st.page, { width: 560 });
      if (gone) return;
      c.className = 'sign-page';
      canvas?.remove();
      canvas = c;
      stage.prepend(c);
      layout();
    };
    const go = (by) => { st.page = Math.min(pages, Math.max(1, st.page + by)); draw(); };
    const size = h('input', { type: 'range', min: 0.08, max: 0.6, step: 0.01, value: st.w, 'aria-label': 'Signature size', oninput: (e) => { st.w = Number(e.target.value); layout(); } });
    const where = h('select', { 'aria-label': 'Put the signature on', onchange: (e) => { st.apply = e.target.value; } },
      h('option', { value: 'this', text: 'This page only' }), h('option', { value: 'last', text: 'Last page only' }), h('option', { value: 'all', text: 'Every page' }));

    box.append(
      h('div', { class: 'sign' },
        h('div', { class: 'sign-make' }, h('h3', { text: '1. Make your signature' }), tabs, panes.draw, panes.type, panes.upload,
          h('button', { class: 'button primary', type: 'button', text: 'Use this signature', onclick: make }), note),
        h('div', { class: 'sign-place' }, h('h3', { text: '2. Place it' }),
          h('div', { class: 'inline-row' }, h('button', { class: 'button quiet', type: 'button', text: '‹', 'aria-label': 'Previous page', onclick: () => go(-1) }), pageLabel,
            h('button', { class: 'button quiet', type: 'button', text: '›', 'aria-label': 'Next page', onclick: () => go(1) })),
          stage,
          h('div', { class: 'field range' }, h('label', { text: 'Size' }), size),
          h('div', { class: 'field select' }, h('label', { text: 'Apply to' }), where))));
    showPane();
    (async () => {
      doc = await openForRender(await readBytes(files[0]));
      pages = doc.numPages;
      await draw();
    })().catch(() => { pageLabel.textContent = 'The page could not be drawn.'; });
    addEventListener('resize', layout);

    return {
      getOptions: () => ({ page: st.page, x: st.x, y: st.y, w: st.w, apply: st.apply, bytes: st.bytes, sigW: st.sig?.width, sigH: st.sig?.height }),
      validate: () => (st.bytes ? null : 'Make your signature first, then drag it where you want it.'),
      destroy() { gone = true; removeEventListener('resize', layout); doc?.destroy(); },
    };
  },
  async run({ files, opts }) {
    return signWith(files[0], opts);
  },
};

async function signWith(file, opts) {
  const { degrees } = await PDFLib();
  const doc = await loadPdf(await readBytes(file));
  const img = await doc.embedPng(opts.bytes);
  const pages = doc.getPages();
  const targets = opts.apply === 'all' ? pages.map((_, i) => i) : opts.apply === 'last' ? [pages.length - 1] : [opts.page - 1];
  for (const i of targets) {
    const page = pages[i];
    const v = view(page);
    const width = opts.w * v.width;
    const height = (width * opts.sigH) / opts.sigW;
    const sx = Math.min(v.width - width, Math.max(0, opts.x * v.width - width / 2));
    const sy = Math.min(v.height - height, Math.max(0, v.height - opts.y * v.height - height / 2));
    drawImage(page, img, sx, sy, width, height, degrees);
  }
  return [{ name: `${baseName(file.name)}-signed.pdf`, blob: pdfBlob(await doc.save()), note: targets.length === 1 ? `page ${targets[0] + 1}` : `${targets.length} pages` }];
}
