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

// NIKS Shade cards: the five stars under each price come from the same
// reviews the product page collects, now stored on the backend (Google
// Sheets "Reviews" tab) so a rating posted on any device shows up here for
// everyone, not just in the poster's own browser. Cards with no reviews
// yet still show the five empty stars, never a made-up score.
(function () {
  var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  function slugOf(el) {
    var card = el.closest('.shade-card');
    var holder = card && card.querySelector('[data-product-href]');
    var href = holder ? holder.getAttribute('data-product-href') : '';
    return href.split('/').pop().replace(/\.html?$/i, '');
  }

  function paint(el, total, average) {
    var filled = Math.round(average);
    var stars = '';
    for (var i = 1; i <= 5; i++) stars += i <= filled ? '★' : '☆';

    el.innerHTML = '<span class="shade-rating-stars" aria-hidden="true">' + stars + '</span>';
    el.hidden = false;
    el.setAttribute('aria-label', total
      ? 'Rated ' + average.toFixed(1) + ' out of 5 from ' + total + (total === 1 ? ' review' : ' reviews')
      : 'No reviews yet');
  }

  function paintAll() {
    var els = Array.prototype.slice.call(document.querySelectorAll('.shade-rating'));
    if (!els.length) return;

    var slugs = els.map(slugOf).filter(Boolean);
    var unique = slugs.filter(function (s, i) { return slugs.indexOf(s) === i; });

    fetch(API_BASE + '/api/reviews/summary?products=' + encodeURIComponent(unique.join(',')))
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var summary = (data && data.summary) || {};
        els.forEach(function (el) {
          var s = summary[slugOf(el)] || { count: 0, average: 0 };
          paint(el, s.count, s.average);
        });
      })
      .catch(function () {
        // Leave cards hidden (their default state) if the request fails,
        // rather than showing a stale or made-up rating.
      });
  }

  paintAll();
  // Keep cards in step when a review is posted on this same page.
  document.addEventListener('niks:reviews-change', paintAll);
})();
