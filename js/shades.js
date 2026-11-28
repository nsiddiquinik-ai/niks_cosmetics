// NIKS Shade Edit: scroll reveal + gentle 3D tilt on hover
(function () {
  var section = document.querySelector('.shade-edit');
  if (!section) return;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var targets = section.querySelectorAll('.shade-head, .shade-card');

  if (!reduced && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-shades');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -40px 0px' });
    targets.forEach(function (t) { io.observe(t); });
  }

  if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  section.querySelectorAll('.shade-media').forEach(function (m) {
    m.addEventListener('pointermove', function (ev) {
      var r = m.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width - 0.5;
      var y = (ev.clientY - r.top) / r.height - 0.5;
      m.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
      m.style.setProperty('--rx', (-y * 10).toFixed(2) + 'deg');
    });
    m.addEventListener('pointerleave', function () {
      m.style.setProperty('--ry', '0deg');
      m.style.setProperty('--rx', '0deg');
    });
  });
})();

// NIKS Shade slider: swipe/drag between multiple images on a shade card.
(function () {
  document.querySelectorAll('.shade-media-slider').forEach(function (media) {
    var track = media.querySelector('.shade-slides');
    var slides = media.querySelectorAll('.shade-slide');
    var dots = media.querySelectorAll('.shade-dots i');
    var count = slides.length;
    if (!track || count < 2) return;
    var index = 0, startX = 0, startY = 0, dx = 0, dragging = false, moved = false;

    function go(i) {
      index = Math.max(0, Math.min(count - 1, i));
      track.style.transform = 'translateX(' + (-index * (100 / count)) + '%)';
      dots.forEach(function (d, di) { d.classList.toggle('active', di === index); });
    }

    media.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true; moved = false; startX = e.clientX; startY = e.clientY; dx = 0;
      track.style.transition = 'none';
      try { media.setPointerCapture(e.pointerId); } catch (err) {}
    });
    media.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        var pct = (-index * (100 / count)) + (dx / media.clientWidth * (100 / count));
        track.style.transform = 'translateX(' + pct + '%)';
      }
    });
    function end() {
      if (!dragging) return;
      dragging = false;
      track.style.transition = '';
      if (Math.abs(dx) > media.clientWidth * 0.16) {
        go(dx < 0 ? index + 1 : index - 1);
      } else {
        go(index);
      }
    }
    media.addEventListener('pointerup', end);
    media.addEventListener('pointercancel', end);
    media.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); }
    });
  });
})();

// NIKS Shade cards: the five stars under each price come from the same reviews
// the product page collects (localStorage "niks_reviews_v1", one list per slug),
// so a rating posted on a product page shows up on the front page too. Cards with
// no reviews yet still show the five empty stars, never a made-up score.
(function () {
  var KEY = 'niks_reviews_v1';

  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      return {};
    }
  }

  function slugOf(el) {
    var card = el.closest('.shade-card');
    var holder = card && card.querySelector('[data-product-href]');
    var href = holder ? holder.getAttribute('data-product-href') : '';
    return href.split('/').pop().replace(/\.html?$/i, '');
  }

  function render(el) {
    var list = read()[slugOf(el)];
    var total = Array.isArray(list) ? list.length : 0;
    var sum = total ? list.reduce(function (n, r) { return n + (Number(r.rating) || 0); }, 0) : 0;
    var average = total ? sum / total : 0;
    var filled = Math.round(average);
    var stars = '';
    for (var i = 1; i <= 5; i++) stars += i <= filled ? '★' : '☆';

    el.innerHTML = '<span class="shade-rating-stars" aria-hidden="true">' + stars + '</span>';
    el.hidden = false;
    el.setAttribute('aria-label', total
      ? 'Rated ' + average.toFixed(1) + ' out of 5 from ' + total + (total === 1 ? ' review' : ' reviews')
      : 'No reviews yet');
  }

  function paintAll() { document.querySelectorAll('.shade-rating').forEach(render); }

  paintAll();
  // Keep cards in step when a review is posted on another product page.
  window.addEventListener('storage', function (e) { if (e.key === KEY) paintAll(); });
  document.addEventListener('niks:reviews-change', paintAll);
})();
