// Pulls the admin-editable "About" section (topic + story cards) from the
// backend, falling back to the shared data/about.json file, so edits made in the
// admin dashboard show up for every visitor. New cards are built with the site's
// own classes, so they keep the same fonts and styling as the originals.
(function () {
  const script = document.currentScript;
  const ROOT = script ? new URL('../', script.src) : new URL('./', location.href);
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://REPLACE-WITH-YOUR-RENDER-URL.onrender.com';

  const ICONS = window.NIKS_ABOUT_ICONS || {};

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

  function iconSvg(key) {
    const icon = ICONS[key] || ICONS.heart;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'
      + (icon ? icon.path : '') + '</svg>';
  }

  function apply(data) {
    if (!data) return;
    const section = document.getElementById('values');
    if (!section) return;

    const topic = String(data.topic || '').replace(/\s+/g, ' ').trim();
    const heading = section.querySelector('.section-head h2');
    if (heading && topic) {
      heading.setAttribute('data-i18n-source', topic);
      const words = topic.split(' ');
      const last = words.pop();
      heading.innerHTML = (words.length ? esc(words.join(' ')) + ' ' : '') + '<em>' + esc(last) + '</em>';
    }

    const items = Array.isArray(data.items) ? data.items : [];
    const grid = section.querySelector('.value-grid');
    if (!grid || !items.length) return;

    grid.classList.toggle('stagger', items.length > 3);
    grid.innerHTML = items.map((item) =>
      '<div class="product-card">'
      + '<div class="feature-icon" style="margin:0 auto 16px;">' + iconSvg(item.icon) + '</div>'
      + '<h3>' + esc(item.title) + '</h3>'
      + '<p>' + esc(item.text) + '</p>'
      + '</div>'
    ).join('');
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/about', 2500)
    .catch(() => fetchJson(new URL('data/about.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in content */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
