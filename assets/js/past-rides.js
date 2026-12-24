/** Public site — past-ride cards: year and distance filters, and the map dialog. */
import { mapEmbedUrl } from './rides-core.js';
import { el, icon } from './rides-ui.js';

// ── Filters (rides.html) ──
const inRange = {
  all: () => true,
  short: km => km > 0 && km < 200,
  mid: km => km >= 200 && km < 300,
  long: km => km >= 300,
};
const archive = document.querySelector('.archive-grid');
const chosen = { year: 'all', dist: 'all' };

function applyFilters() {
  let shown = 0;
  let divider = null;
  let inYear = 0;
  const closeYear = () => { if (divider) divider.hidden = !inYear; };
  for (const node of archive.children) {
    if (node.classList.contains('archive-year-divider')) {
      closeYear();
      divider = node;
      inYear = 0;
    } else if (node.classList.contains('past-ride')) {
      const ok = (chosen.year === 'all' || node.dataset.type === chosen.year) && inRange[chosen.dist](Number(node.dataset.km));
      node.hidden = !ok;
      if (ok) { inYear++; shown++; }
    }
  }
  closeYear();
  document.getElementById('archive-count').textContent = shown ? `${shown} ${shown === 1 ? 'ride' : 'rides'}` : 'No rides match these filters.';
}

if (archive) {
  for (const [attr, key] of [['filter', 'year'], ['dist', 'dist']]) {
    const buttons = document.querySelectorAll(`.rides-filter [data-${attr}]`);
    buttons.forEach(btn => btn.addEventListener('click', () => {
      chosen[key] = btn.dataset[attr];
      buttons.forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      applyFilters();
    }));
  }
  applyFilters();
}

// ── Map dialog. Each link already goes to Google Maps, so it still works without this. ──
const links = document.querySelectorAll('a[data-map]');
if (links.length && window.HTMLDialogElement) {
  const title = el('h2', { id: 'map-dialog-title' });
  const frame = el('div', { class: 'map-dialog-frame' });
  const directions = el('a', { class: 'btn btn-primary btn-sm', target: '_blank', rel: 'noopener' },
    icon('motorbike'), 'Directions from my location', el('span', { class: 'sr-only', text: ' (opens in a new tab)' }));
  const dialog = el('dialog', { class: 'map-dialog', 'aria-labelledby': 'map-dialog-title' },
    el('div', { class: 'map-dialog-head' }, title,
      el('button', { type: 'button', class: 'icon-button', 'aria-label': 'Close map', onclick: () => dialog.close() }, icon('x'))),
    frame, directions);
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => frame.replaceChildren());
  document.body.append(dialog);

  links.forEach(link => link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    title.textContent = link.dataset.title;
    directions.href = link.href;
    frame.replaceChildren(el('iframe', { title: 'Map of ' + link.dataset.map, src: mapEmbedUrl(link.dataset.map + ', Maharashtra, India'), referrerpolicy: 'no-referrer-when-downgrade' }));
    dialog.showModal();
  }));
}
