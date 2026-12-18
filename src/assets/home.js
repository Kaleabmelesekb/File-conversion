import { stash, isPdf, isImage, h } from './core.js';

const tools = JSON.parse(document.getElementById('tools-data').textContent);
const frame = document.getElementById('home-drop');
const zone = frame.querySelector('.drop');
const input = document.getElementById('home-input');
const chooser = document.getElementById('chooser');

const pick = () => input.click();
zone.addEventListener('click', pick);
zone.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick()));
input.addEventListener('change', () => { offer([...input.files]); input.value = ''; });
['dragenter', 'dragover'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add('over'); }));
['dragleave', 'drop'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); zone.classList.remove('over'); }));
document.addEventListener('drop', (e) => offer([...(e.dataTransfer?.files || [])]));

/** After a drop, list only the tools that can take what was dropped. */
function offer(files) {
  const usable = files.filter((f) => isPdf(f) || isImage(f));
  if (!usable.length) {
    chooser.replaceChildren(h('p', { class: 'status warn', text: 'Those files are not PDFs or images. Choose PDF, JPG, PNG or WebP files.' }));
    chooser.hidden = false;
    return;
  }
  const allPdf = usable.every(isPdf);
  const allImage = usable.every(isImage);
  const fits = tools.filter((t) => {
    if (usable.length < t.min || usable.length > t.max) return false;
    return (allPdf && t.takes.includes('pdf')) || (allImage && t.takes.includes('image'));
  });
  const word = `${usable.length} file${usable.length === 1 ? '' : 's'}`;
  chooser.replaceChildren(
    h('h2', { text: `${word} ready. What do you want to do?` }),
    fits.length
      ? h('ul', { class: 'rows' }, fits.map((t) => h('li', { class: 'row' }, h('a', {
        href: `${t.slug}/`,
        onclick: async (e) => { e.preventDefault(); await stash(usable); location.href = `${t.slug}/`; },
      }, h('span', { class: 'row-name', text: t.name }), h('span', { class: 'row-desc', text: t.short })))))
      : h('p', { class: 'status warn', text: 'No tool takes that mix of files. Try PDFs on their own, or images on their own.' }));
  chooser.hidden = false;
  zone.hidden = true;
  chooser.append(h('button', { class: 'button quiet', type: 'button', text: 'Choose different files', onclick: () => { chooser.hidden = true; zone.hidden = false; } }));
}

// Show ads only when the site has been set up with an ad account.
if (document.documentElement.dataset.ads) document.querySelectorAll('.ad').forEach((a) => { a.hidden = false; });
