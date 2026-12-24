/** Public site — 404 page: counts down, then goes home. */
(() => {
  const el = document.getElementById('countdown');
  let n = Number(el.textContent);
  const timer = setInterval(() => {
    el.textContent = --n;
    if (n <= 0) { clearInterval(timer); location.href = 'index.html'; }
  }, 1000);
})();
