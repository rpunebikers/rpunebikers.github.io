/** Public site — gallery category filter. */
document.querySelectorAll('.gallery-cat-filter .filter-btn').forEach((btn, _, all) => {
  btn.addEventListener('click', () => {
    all.forEach(b => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    document.querySelectorAll('.full-gallery-item').forEach(item => {
      item.hidden = btn.dataset.filter !== 'all' && item.dataset.category !== btn.dataset.filter;
    });
  });
});
