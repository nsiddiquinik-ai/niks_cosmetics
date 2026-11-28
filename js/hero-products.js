// NIKS hero family: soft mouse parallax (depth per product)
(function () {
  var hero = document.querySelector('.campaign-hero');
  var items = document.querySelectorAll('.hero-family .hp');
  if (!hero || !items.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var raf = 0, tx = 0, ty = 0;
  function apply() {
    raf = 0;
    items.forEach(function (el) {
      var d = parseFloat(getComputedStyle(el).getPropertyValue('--depth')) || 1;
      el.style.setProperty('--px', (tx * 18 * d).toFixed(1) + 'px');
      el.style.setProperty('--py', (ty * 12 * d).toFixed(1) + 'px');
    });
  }
  hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
    if (!raf) raf = requestAnimationFrame(apply);
  });
  hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(apply); });
})();
