// Shared code: loading libraries, reading files, and the workspace every tool page uses.
// Everything happens in the visitor's browser. No file is ever sent anywhere.

const root = document.documentElement.dataset.root || './';
export const asset = (path) => new URL(`${root}assets/${path}`, location.href).href;

/** An error whose message is safe and useful to show to the visitor. */
export class UserError extends Error {}

// ---------- tiny DOM helper ----------
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'for') el.htmlFor = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'style' || key === 'list' || key.startsWith('aria-') || key.startsWith('data-')) {
      el.setAttribute(key, value === true ? '' : value);
    } else if (key in el) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  return el;
}

// ---------- libraries, loaded only when a tool needs them ----------
const scripts = {};
function loadScript(src) {
  return (scripts[src] ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new UserError('A part of the page failed to load. Check your connection and reload.'));
    document.head.append(s);
  }));
}
export async function PDFLib() {
  await loadScript(asset('vendor/pdf-lib.min.js'));
  return window.PDFLib;
}
export async function JSZip() {
  await loadScript(asset('vendor/jszip.min.js'));
  return window.JSZip;
}
let pdfjsPromise;
export function pdfjs() {
  return (pdfjsPromise ??= import(asset('vendor/pdfjs/pdf.min.mjs')).then((m) => {
    m.GlobalWorkerOptions.workerSrc = asset('vendor/pdfjs/pdf.worker.min.mjs');
    return m;
  }));
}

// ---------- files ----------
export const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
export const isImage = (f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
export const baseName = (name) => name.replace(/\.[^.]+$/, '');
export const pdfBlob = (bytes) => new Blob([bytes], { type: 'application/pdf' });
export const readBytes = async (file) => new Uint8Array(await file.arrayBuffer());

export function fmtBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10485760 ? 2 : 1)} MB`;
}

export function save(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 4000);
}

export async function zip(outputs) {
  const Z = await JSZip();
  const z = new Z();
  outputs.forEach((o) => z.file(o.name, o.blob));
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/** Opens a PDF with pdf-lib, with a clear message when it cannot be used. */
export async function loadPdf(bytes) {
  const { PDFDocument } = await PDFLib();
  try {
    return await PDFDocument.load(bytes);
  } catch (e) {
    if (/encrypt/i.test(`${e.name} ${e.message}`)) {
      throw new UserError('This PDF is password-protected, so it cannot be changed here. Remove the password in the app that made it, then try again.');
    }
    throw new UserError('This file could not be read as a PDF. It may be damaged.');
  }
}

/** Opens a PDF with pdf.js for drawing pictures and reading text. */
export async function openForRender(bytes) {
  const lib = await pdfjs();
  try {
    const task = lib.getDocument({
      data: bytes.slice(),
      standardFontDataUrl: asset('vendor/pdfjs/standard_fonts/'),
      cMapUrl: asset('vendor/pdfjs/cmaps/'),
      cMapPacked: true,
    });
    const doc = await task.promise;
    // Newer pdf.js frees memory through the loading task, not the document.
    if (typeof doc.destroy !== 'function') doc.destroy = () => task.destroy();
    return doc;
  } catch (e) {
    if (e?.name === 'PasswordException') {
      throw new UserError('This PDF is password-protected, so it cannot be used here. Remove the password in the app that made it, then try again.');
    }
    throw new UserError('This file could not be read as a PDF. It may be damaged.');
  }
}

/** Draws page [number] (1-based) onto a new canvas. Give `width` or `scale`. */
export async function renderPage(doc, number, { width, scale } = {}) {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const s = scale ?? (width ? width / base.width : 1);
  const viewport = page.getViewport({ scale: s });
  const canvas = h('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, canvas, viewport }).promise;
  page.cleanup();
  return canvas;
}

// ---------- page ranges ----------
/**
 * "1-3, 5, 8-" -> groups of zero-based page numbers, one group per comma part.
 * Throws a UserError that says what is wrong.
 */
export function parseGroups(text, total) {
  const clean = String(text ?? '').trim().toLowerCase();
  if (!clean) throw new UserError('Type which pages you mean, for example 1-3, 5.');
  if (clean === 'all') return [Array.from({ length: total }, (_, i) => i)];
  const num = (s) => (s === 'last' ? total : Number(s));
  return clean.split(/[,;]+/).map((part) => {
    const p = part.trim();
    if (!p) throw new UserError('There is an extra comma in the page list.');
    const m = p.match(/^(\d+|last)?\s*(-)?\s*(\d+|last)?$/);
    if (!m || (!m[1] && !m[3])) throw new UserError(`"${p}" is not a page or a range. Use numbers like 3 or 2-5.`);
    let from;
    let to;
    if (m[2]) {
      from = m[1] ? num(m[1]) : 1;
      to = m[3] ? num(m[3]) : total;
    } else {
      from = to = num(m[1] ?? m[3]);
    }
    if (from < 1 || to < 1 || from > total || to > total) {
      throw new UserError(`"${p}" is outside this file. It has ${total} page${total === 1 ? '' : 's'}.`);
    }
    if (from > to) throw new UserError(`"${p}" goes backwards. Write it as ${to}-${from}.`);
    return Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
  });
}

/** Like parseGroups, but one list in the order typed, with repeats dropped. */
export function parsePages(text, total) {
  const seen = new Set();
  return parseGroups(text, total).flat().filter((p) => !seen.has(p) && seen.add(p));
}

// ---------- hand a dropped file from the home page to a tool page ----------
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('pagefold', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('handoff');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function stash(files) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('handoff', 'readwrite');
      const store = tx.objectStore('handoff');
      store.clear();
      files.forEach((f, i) => store.put(f, i));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}
export async function unstash() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('handoff', 'readwrite');
      const store = tx.objectStore('handoff');
      const all = store.getAll();
      store.clear();
      tx.oncomplete = () => resolve(all.result || []);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return [];
  }
}

// ---------- the workspace ----------
let nextId = 1;

/**
 * Builds the drop area, file list, options, button and results for one tool.
 * `tool` is the object exported by src/assets/tools/<id>.js.
 */
export function mountWorkspace(el, tool, meta, related = []) {
  const max = tool.max ?? (tool.multiple ? Infinity : 1);
  const min = tool.min ?? 1;
  let items = [];
  let busy = false;
  let optionsView = null;
  let optionInputs = {};

  const status = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
  const input = h('input', {
    type: 'file', hidden: true, multiple: max > 1,
    accept: tool.accept, ...(tool.capture ? { capture: tool.capture } : {}),
    onchange: () => {
      addFiles([...input.files]);
      input.value = '';
    },
  });
  const pick = () => input.click();
  const drop = h('div', {
    class: 'drop', tabIndex: 0, role: 'button',
    'aria-label': tool.dropLabel || 'Choose files',
    onclick: pick,
    onkeydown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick()),
  },
  h('span', { class: 'drop-title', text: tool.dropLabel || 'Drop a file here' }),
  h('span', { class: 'drop-or', text: 'or' }),
  h('span', { class: 'button primary', text: tool.pickLabel || 'Choose a file' }),
  h('span', { class: 'drop-note', text: 'It stays on your device.' }));
  ['dragenter', 'dragover'].forEach((t) => el.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => el.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  el.addEventListener('drop', (e) => addFiles([...(e.dataTransfer?.files || [])]));

  const list = h('ol', { class: 'files', hidden: true });
  const addMore = h('button', { class: 'button quiet', type: 'button', onclick: pick, hidden: true, text: max > 1 ? 'Add more files' : 'Choose another file' });
  const optionsBox = h('div', { class: 'options', hidden: true });
  const go = h('button', { class: 'button primary big', type: 'button', disabled: true, onclick: run, text: tool.button || meta.name });
  const bar = h('progress', { max: 1, value: 0, hidden: true });
  const actions = h('div', { class: 'actions', hidden: true }, go, bar, status);
  const results = h('div', { class: 'results', hidden: true });
  el.append(input, drop, list, addMore, optionsBox, actions, results);

  const accepted = (f) => (tool.takes.includes('pdf') && isPdf(f)) || (tool.takes.includes('image') && isImage(f));

  async function addFiles(incoming) {
    if (busy || !incoming.length) return;
    const good = incoming.filter(accepted);
    const skipped = incoming.length - good.length;
    if (skipped) {
      const what = tool.takes.join(' or ').replace('pdf', 'PDF');
      setStatus(`${skipped} file${skipped === 1 ? ' was' : 's were'} skipped. This tool needs ${what} files.`, true);
    } else setStatus('');
    if (!good.length) return;
    if (max === 1) items = [];
    for (const file of good.slice(0, Math.max(0, max - items.length) || 1)) {
      items.push({ id: nextId++, file, pages: null, problem: null, thumb: null });
    }
    results.hidden = true;
    results.replaceChildren();
    await refresh();
  }

  function setStatus(text, warn = false) {
    status.textContent = text;
    status.classList.toggle('warn', warn);
  }

  function move(index, by) {
    const to = index + by;
    if (to < 0 || to >= items.length) return;
    [items[index], items[to]] = [items[to], items[index]];
    renderList();
    renderOptions();
  }

  function renderList() {
    list.replaceChildren(...items.map((item, i) => {
      const thumb = h('span', { class: 'thumb' });
      if (item.thumb) thumb.append(item.thumb);
      const meta2 = [fmtBytes(item.file.size), item.pages ? `${item.pages} page${item.pages === 1 ? '' : 's'}` : null].filter(Boolean).join(', ');
      const li = h('li', { class: 'file', draggable: max > 1, 'data-id': item.id },
        thumb,
        h('span', { class: 'file-text' },
          h('span', { class: 'file-name', text: item.file.name }),
          h('span', { class: 'file-meta', text: item.problem || meta2 })),
        h('span', { class: 'file-tools' },
          max > 1 && tool.ordered !== false && h('button', { class: 'icon', type: 'button', title: 'Move up', 'aria-label': `Move ${item.file.name} up`, disabled: i === 0, onclick: () => move(i, -1), text: '↑' }),
          max > 1 && tool.ordered !== false && h('button', { class: 'icon', type: 'button', title: 'Move down', 'aria-label': `Move ${item.file.name} down`, disabled: i === items.length - 1, onclick: () => move(i, 1), text: '↓' }),
          h('button', {
            class: 'icon', type: 'button', title: 'Remove', 'aria-label': `Remove ${item.file.name}`, text: '✕',
            onclick: async () => {
              items = items.filter((x) => x !== item);
              results.hidden = true;
              await refresh();
            },
          })));
      if (item.problem) li.classList.add('bad');
      li.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', String(item.id)));
      li.addEventListener('dragover', (e) => e.preventDefault());
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const from = items.findIndex((x) => String(x.id) === e.dataTransfer.getData('text/plain'));
        if (from < 0 || from === i || tool.ordered === false) return;
        items.splice(i, 0, items.splice(from, 1)[0]);
        renderList();
        renderOptions();
      });
      return li;
    }));
  }

  async function describe(item) {
    if (item.described) return;
    item.described = true;
    try {
      if (isPdf(item.file)) {
        const doc = await openForRender(await readBytes(item.file));
        item.pages = doc.numPages;
        item.thumb = await renderPage(doc, 1, { width: 80 });
        doc.destroy();
      } else {
        const bmp = await createImageBitmap(item.file, { imageOrientation: 'from-image' });
        const c = h('canvas');
        c.width = 80;
        c.height = Math.max(1, Math.round((80 * bmp.height) / bmp.width));
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        item.thumb = c;
      }
    } catch (e) {
      console.error(e);
      item.problem = e instanceof UserError ? e.message : 'This file could not be opened.';
    }
  }

  function readOptions() {
    const opts = {};
    for (const [id, spec] of Object.entries(optionInputs)) {
      const node = spec.node;
      opts[id] = spec.type === 'checkbox' ? node.checked
        : spec.type === 'number' || spec.type === 'range' ? Number(node.value) : node.value;
    }
    return opts;
  }

  function renderOptions() {
    optionsBox.replaceChildren();
    optionInputs = {};
    optionsView?.destroy?.();
    optionsView = null;
    const usable = items.length >= min && items.every((i) => !i.problem);
    optionsBox.hidden = !items.length || !usable;
    if (!items.length || !usable) return;

    if (tool.optionsView) {
      optionsView = tool.optionsView(optionsBox, { items, files: items.map((i) => i.file) }) || null;
      return;
    }
    const rows = [];
    for (const spec of tool.options || []) {
      let node;
      if (spec.type === 'select') {
        node = h('select', { id: `o-${spec.id}`, onchange: reshow }, (spec.choices).map(([v, l]) => h('option', { value: v, text: l, selected: String(v) === String(spec.default) })));
      } else if (spec.type === 'checkbox') {
        node = h('input', { id: `o-${spec.id}`, type: 'checkbox', checked: !!spec.default, onchange: reshow });
      } else {
        node = h('input', {
          id: `o-${spec.id}`, type: spec.type, value: spec.default ?? '', placeholder: spec.placeholder,
          min: spec.min, max: spec.max, step: spec.step, autocomplete: 'off', spellcheck: false, oninput: reshow,
        });
      }
      optionInputs[spec.id] = { node, type: spec.type, spec };
      const row = h('div', { class: `field ${spec.type}`, 'data-for': spec.id },
        h('label', { for: `o-${spec.id}`, text: spec.label }), node, spec.hint && h('small', { text: spec.hint }));
      rows.push(row);
    }
    optionsBox.append(...rows);
    reshow();
  }

  function reshow() {
    const opts = readOptions();
    for (const row of optionsBox.querySelectorAll('.field')) {
      const spec = optionInputs[row.dataset.for].spec;
      row.hidden = spec.showIf ? !spec.showIf(opts) : false;
    }
  }

  async function refresh() {
    list.hidden = !items.length;
    addMore.hidden = !items.length || items.length >= max;
    drop.hidden = !!items.length;
    actions.hidden = !items.length;
    renderList();
    await Promise.all(items.map(describe));
    renderList();
    renderOptions();
    const usable = items.length >= min && items.every((i) => !i.problem);
    go.disabled = !usable || busy;
    if (items.length && items.length < min) setStatus(`Add ${min - items.length} more file${min - items.length === 1 ? '' : 's'} to continue.`);
    else if (!status.classList.contains('warn')) setStatus('');
    if (!items.length) setStatus('');
  }

  async function run() {
    if (busy) return;
    busy = true;
    go.disabled = true;
    bar.hidden = false;
    bar.value = 0;
    setStatus('Working…');
    results.hidden = true;
    try {
      const opts = optionsView ? optionsView.getOptions() : readOptions();
      if (optionsView?.validate) {
        const problem = optionsView.validate();
        if (problem) throw new UserError(problem);
      }
      const ctx = {
        files: items.map((i) => i.file),
        items,
        opts,
        progress: (f, text) => {
          bar.value = Math.min(1, Math.max(0, f));
          if (text) setStatus(text);
        },
      };
      const outputs = await tool.run(ctx);
      await showResults(outputs, ctx);
      setStatus('');
    } catch (e) {
      if (e instanceof UserError) setStatus(e.message, true);
      else {
        console.error(e);
        setStatus('Something went wrong while processing this file. Try again, or try a smaller file.', true);
      }
    } finally {
      busy = false;
      bar.hidden = true;
      go.disabled = !(items.length >= min && items.every((i) => !i.problem));
    }
  }

  async function showResults(outputs, ctx) {
    const files = outputs.filter((o) => o.blob);
    const rows = files.map((o) => h('li', { class: 'result' },
      h('span', { class: 'file-text' },
        h('span', { class: 'file-name', text: o.name }),
        h('span', { class: 'file-meta', text: [fmtBytes(o.blob.size), o.note].filter(Boolean).join(' · ') })),
      h('button', { class: `button ${files.length > 1 ? 'quiet' : 'primary'}`, type: 'button', onclick: () => save(o.blob, o.name), text: 'Download' })));
    const parts = [];
    if (ctx.summary) parts.push(h('p', { class: 'summary', text: ctx.summary }));
    outputs.filter((o) => o.node).forEach((o) => parts.push(o.node));
    if (files.length) parts.push(h('h2', { class: 'done', text: files.length === 1 ? 'Your file is ready' : `${files.length} files are ready` }), h('ul', { class: 'result-list' }, rows));
    if (files.length > 1) {
      const zipBtn = h('button', { class: 'button primary', type: 'button', text: 'Download all as ZIP' });
      zipBtn.onclick = async () => {
        zipBtn.disabled = true;
        save(await zip(files), `${baseName(items[0]?.file.name || 'files')}-pagefold.zip`);
        zipBtn.disabled = false;
      };
      parts.push(zipBtn);
    }
    parts.push(h('div', { class: 'next' },
      h('button', {
        class: 'button quiet', type: 'button', text: 'Start over',
        onclick: () => { items = []; results.hidden = true; results.replaceChildren(); refresh(); },
      }),
      related.length > 0 && h('span', { class: 'next-label', text: files.length ? 'Continue with this file:' : 'Next:' }),
      ...related.map((r) => h('a', {
        class: 'chip', href: r.href, text: r.name,
        // Carry the result into the next tool so nothing needs to be downloaded and chosen again.
        onclick: async (e) => {
          if (!files.length || files.length > 200) return;
          e.preventDefault();
          await stash(files.map((o) => new File([o.blob], o.name, { type: o.blob.type })));
          location.href = r.href;
        },
      }))));
    results.replaceChildren(...parts);
    results.hidden = false;
    results.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  }

  return { addFiles };
}
