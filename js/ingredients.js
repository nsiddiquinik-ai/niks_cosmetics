// Pulls the admin-editable ingredients section (topic + ingredients) from the
// backend, falling back to the shared data/ingredients.json file, so edits made
// in the admin dashboard show up for every visitor.
(function () {
  const script = document.currentScript;
  const ROOT = script ? new URL('../', script.src) : new URL('./', location.href);
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://REPLACE-WITH-YOUR-RENDER-URL.onrender.com';

  const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.4 6.5L21 10l-5 4.2L17.5 21 12 17.3 6.5 21 8 14.2 3 10l6.6-1.5z"/></svg>';
  const DROP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2c-3 4-5 7-5 10a5 5 0 0 0 10 0c0-3-2-6-5-10z"/></svg>';

  function fetchJson(url, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { cache: 'no-store', signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('bad status'))))
      .finally(() => clearTimeout(timer));
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function apply(data) {
    if (!data) return;
    const section = document.getElementById('ingredients');
    if (!section) return;

    // One topic line; the last word keeps the italic accent the design uses.
    let topic = data.topic;
    if (topic && typeof topic === 'object') topic = [topic.lead, topic.accent].filter(Boolean).join(' ');
    topic = String(topic || '').replace(/\s+/g, ' ').trim();
    const heading = section.querySelector('.section-head h2');
    if (heading && topic) {
      heading.setAttribute('data-i18n-source', topic);
      const words = topic.split(' ');
      const last = words.pop();
      heading.innerHTML = (words.length ? esc(words.join(' ')) + ' ' : '') + '<em>' + esc(last) + '</em>';
    }

    const items = Array.isArray(data.items) ? data.items : [];
    const row = section.querySelector('.ingredient-row');
    if (row && items.length) {
      row.innerHTML = items.map((item) =>
        `<div class="ingredient-chip${item.featured ? ' featured' : ''}">${item.featured ? STAR : DROP} ${esc(item.name)}</div>`
      ).join('');
    }
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/ingredients', 2500)
    .catch(() => fetchJson(new URL('data/ingredients.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in content */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
