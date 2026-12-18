import { PDFLib, loadPdf, readBytes, pdfBlob, baseName, openForRender, renderPage, h, UserError } from '../core.js';

let uid = 1;

export default {
  accept: 'application/pdf,.pdf', dropLabel: 'Drop a PDF here', pickLabel: 'Choose a PDF', button: 'Save PDF',
  optionsView(box, { files }) {
    let gone = false;
    let tiles = [];
    const grid = h('div', { class: 'tiles' });
    const hint = h('p', { class: 'hint', text: 'Drag pages to reorder, or use the arrows.' });

    const paint = () => grid.replaceChildren(...tiles.map((t, i) => {
      t.number.textContent = t.src == null ? 'Blank' : `${t.src + 1}`;
      t.el.classList.toggle('gone', t.deleted);
      t.left.disabled = i === 0;
      t.right.disabled = i === tiles.length - 1;
      t.fit();
      return t.el;
    }));

    const make = (src, canvas) => {
      const t = { id: uid++, src, rot: 0, deleted: false, canvas };
      const holder = h('div', { class: 'tile-img' });
      if (canvas) holder.append(canvas);
      else holder.append(h('span', { class: 'blank', text: 'blank page' }));
      t.holder = holder;
      t.fit = () => {
        if (!t.canvas) return;
        const turned = t.rot % 180 !== 0;
        const s = turned ? Math.min(1, 140 / t.canvas.height, 170 / t.canvas.width) : 1;
        t.canvas.style.transform = `rotate(${t.rot}deg) scale(${s})`;
      };
      const btn = (label, title, fn) => h('button', { class: 'icon', type: 'button', title, 'aria-label': title, onclick: fn, text: label });
      t.left = btn('←', 'Move earlier', () => move(t, -1));
      t.right = btn('→', 'Move later', () => move(t, 1));
      t.number = h('span', { class: 'tile-number' });
      t.el = h('div', { class: 'tile', draggable: true },
        holder,
        h('div', { class: 'tile-bar' }, t.number,
          btn('↺', 'Turn left', () => { t.rot = (t.rot + 270) % 360; t.fit(); }),
          btn('↻', 'Turn right', () => { t.rot = (t.rot + 90) % 360; t.fit(); }),
          t.left, t.right,
          btn('＋', 'Add a blank page after this one', () => {
            tiles.splice(tiles.indexOf(t) + 1, 0, make(null, null));
            paint();
          }),
          btn('✕', 'Delete or restore this page', () => { t.deleted = !t.deleted; paint(); })));
      t.el.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', String(t.id)));
      t.el.addEventListener('dragover', (e) => e.preventDefault());
      t.el.addEventListener('drop', (e) => {
        e.preventDefault();
        const from = tiles.findIndex((x) => String(x.id) === e.dataTransfer.getData('text/plain'));
        const to = tiles.indexOf(t);
        if (from < 0 || from === to) return;
        tiles.splice(to, 0, tiles.splice(from, 1)[0]);
        paint();
      });
      return t;
    };
    function move(t, by) {
      const i = tiles.indexOf(t);
      const j = i + by;
      if (j < 0 || j >= tiles.length) return;
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      paint();
    }

    const bulk = h('div', { class: 'toolbar' },
      h('button', { class: 'button quiet', type: 'button', text: 'Turn all right', onclick: () => { tiles.forEach((t) => { t.rot = (t.rot + 90) % 360; t.fit(); }); } }),
      h('button', { class: 'button quiet', type: 'button', text: 'Reverse order', onclick: () => { tiles.reverse(); paint(); } }),
      h('button', { class: 'button quiet', type: 'button', text: 'Restore deleted', onclick: () => { tiles.forEach((t) => { t.deleted = false; }); paint(); } }));
    box.append(bulk, hint, grid);

    (async () => {
      try {
        const doc = await openForRender(await readBytes(files[0]));
        for (let i = 1; i <= doc.numPages && !gone; i++) {
          const t = make(i - 1, await renderPage(doc, i, { width: 140 }));
          tiles.push(t);
          if (i === 1 || i % 8 === 0 || i === doc.numPages) paint();
        }
        paint();
        doc.destroy();
      } catch (e) {
        hint.textContent = e instanceof UserError ? e.message : 'The pages could not be drawn.';
      }
    })();

    return {
      getOptions: () => ({ pages: tiles.map(({ src, rot, deleted }) => ({ src, rot, deleted })) }),
      validate: () => (tiles.some((t) => !t.deleted) ? null : 'Every page is deleted. Keep at least one.'),
      destroy() { gone = true; },
    };
  },
  async run({ files, opts, progress }) {
    const { PDFDocument, degrees } = await PDFLib();
    const src = await loadPdf(await readBytes(files[0]));
    const kept = opts.pages.filter((p) => !p.deleted);
    const needed = kept.filter((p) => p.src != null).map((p) => p.src);
    const out = await PDFDocument.create();
    const copies = new Map();
    (await out.copyPages(src, needed)).forEach((page, i) => copies.set(needed[i], page));
    let last = [595.28, 841.89];
    kept.forEach((p, i) => {
      let page;
      if (p.src == null) page = out.addPage(last);
      else {
        page = copies.get(p.src);
        if (p.rot) page.setRotation(degrees((page.getRotation().angle + p.rot) % 360));
        out.addPage(page);
        const box = page.getSize();
        last = [box.width, box.height];
      }
      progress((i + 1) / kept.length);
    });
    return [{ name: `${baseName(files[0].name)}-organized.pdf`, blob: pdfBlob(await out.save()), note: `${kept.length} page${kept.length === 1 ? '' : 's'}` }];
  },
};
