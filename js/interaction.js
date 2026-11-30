// Pulls the admin-editable "interaction" gallery slides from the backend,
// falling back to the shared data/interaction.json file, so slides added,
// swapped or removed in the admin dashboard show up for every visitor.
// This section has no heading on the site — only the slides themselves.
(function () {
  const script = document.currentScript;
  const ROOT = script ? new URL('../', script.src) : new URL('./', location.href);
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  function fetchJson(url, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { cache: 'no-store', signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('bad status'))))
      .finally(() => clearTimeout(timer));
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function sliderSlide(slide, label) {
    return '<div class="ing-slide ing-before-after" data-kind="slider" role="group" aria-label="' + esc(label) + '">'
      + '<div class="niks-lip-slider" data-niks-slider data-image="' + esc(slide.src) + '" data-initial="50">'
      + '<div class="photo">'
      + '<canvas width="1536" height="760" aria-label="' + esc(slide.alt || 'Draggable comparison of dry lips and glossed lips') + '"></canvas>'
      + '<div class="divider" aria-hidden="true"><span>‹ ›</span></div>'
      + '<input class="reveal" type="range" min="0" max="100" value="50" aria-label="' + esc(slide.alt || 'Reveal the gloss') + '">'
      + '</div>'
      + '<div class="labels"><button type="button" data-value="0">BEFORE</button><button type="button" data-value="100">AFTER</button></div>'
      + '<div class="slogan">Just one swipe</div>'
      + '</div>'
      + '</div>';
  }

  function videoSlide(slide, label) {
    const poster = slide.poster ? ' poster="' + esc(slide.poster) + '"' : '';
    return '<div class="ing-slide" data-kind="video" role="group" aria-label="' + esc(label) + '">'
      + '<div class="ing-video-crop">'
      + '<video playsinline preload="auto" loop muted autoplay' + poster + ' aria-label="' + esc(slide.alt || 'Product video') + '">'
      + '<source src="' + esc(slide.src) + '" type="video/mp4">Your browser does not support video playback.</video>'
      + '</div>'
      + '</div>';
  }

  function imageSlide(slide, label) {
    return '<div class="ing-slide" data-kind="image" role="group" aria-label="' + esc(label) + '">'
      + '<img src="' + esc(slide.src) + '" alt="' + esc(slide.alt || 'NikS Cosmetics product photo') + '" loading="lazy" draggable="false">'
      + '</div>';
  }

  function apply(data) {
    const slides = (data && Array.isArray(data.slides) ? data.slides : [])
      .filter((slide) => slide && slide.src);
    const gallery = document.querySelector('.ing-gallery');
    if (!gallery || !slides.length) return;

    const track = gallery.querySelector('.ing-track');
    const dots = gallery.querySelector('.ing-dots');
    if (!track) return;

    const total = slides.length;
    track.innerHTML = slides.map((slide, i) => {
      const label = (i + 1) + ' of ' + total + ': ' + (slide.kind === 'video' ? 'Video' : slide.kind === 'slider' ? 'Before and after' : 'Photo');
      if (slide.kind === 'slider') return sliderSlide(slide, label);
      if (slide.kind === 'video') return videoSlide(slide, label);
      return imageSlide(slide, label);
    }).join('');

    // More slides than fit in the desktop row: the row scrolls sideways.
    gallery.classList.toggle('ing-many', slides.length > 3);

    // Rebuild the dots to match however many slides the admin has set right
    // now (on mobile only — CSS hides this wrapper at desktop width, where
    // every slide already sits side by side and a dot would be redundant).
    if (dots) {
      dots.innerHTML = slides.map((slide, i) => {
        const label = slide.kind === 'video' ? 'Show video'
          : slide.kind === 'slider' ? 'Show before and after'
          : 'Show photo ' + (i + 1);
        return '<button type="button" aria-label="' + esc(label) + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '"></button>';
      }).join('');

      Array.prototype.forEach.call(dots.querySelectorAll('button'), (btn, i) => {
        btn.addEventListener('click', () => {
          const panel = track.children[i];
          if (panel) panel.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' });
        });
      });

      bindDotSync(gallery);
    }

    // The before/after widget needs (re)binding after the rebuild.
    if (window.NIKSLipSlider && typeof window.NIKSLipSlider.initAll === 'function') window.NIKSLipSlider.initAll(gallery);
  }

  // Keeps the active dot in sync with the swipe itself (no debounce lag),
  // same live-tracking approach used for the mobile product-tab carousel.
  // Bound once per viewport; re-reads the current track/dots each time it
  // fires so it stays correct across rebuilds from reloadContent().
  function bindDotSync(gallery) {
    const viewport = gallery.querySelector('.ing-viewport');
    if (!viewport || viewport.dataset.dotSyncBound) return;
    viewport.dataset.dotSyncBound = '1';

    let ticking = false;
    let lastIndex = 0;
    const sync = () => {
      ticking = false;
      const track = gallery.querySelector('.ing-track');
      const buttons = gallery.querySelectorAll('.ing-dots button');
      if (!track || !buttons.length) return;
      const mid = viewport.scrollLeft + viewport.clientWidth / 2;
      let closestIndex = 0;
      let closestDist = Infinity;
      Array.prototype.forEach.call(track.children, (panel, i) => {
        const dist = Math.abs((panel.offsetLeft + panel.offsetWidth / 2) - mid);
        if (dist < closestDist) { closestDist = dist; closestIndex = i; }
      });
      if (closestIndex !== lastIndex) {
        lastIndex = closestIndex;
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === closestIndex)));
      }
    };
    viewport.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(sync);
    }, { passive: true });
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/interaction', 2500)
    .catch(() => fetchJson(new URL('data/interaction.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in slides */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
