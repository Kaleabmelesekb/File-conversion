import { mountWorkspace, unstash } from './core.js';

const meta = JSON.parse(document.getElementById('tool-meta').textContent);
const el = document.getElementById('workspace');
try {
  const mod = await import(`./tools/${meta.id}.js`);
  const ws = mountWorkspace(el, { ...mod.default, takes: meta.takes }, meta, meta.related);
  const handed = await unstash();
  if (handed.length) ws.addFiles(handed);
} catch (e) {
  console.error(e);
  el.append(Object.assign(document.createElement('p'), { className: 'status warn', textContent: 'This tool could not start. Reload the page and try again.' }));
}
