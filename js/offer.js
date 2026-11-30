// Pulls the admin-editable offer strip copy (badges, text, button) from the
// backend, falling back to the shared data/offer.json file, so edits made in the
// admin dashboard show up for every visitor.
(function () {
  const script = document.currentScript;
  const ROOT = script ? new URL('../', script.src) : new URL('./', location.href);
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://REPLACE-WITH-YOUR-RENDER-URL.onrender.com';

  function fetchJson(url, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { cache: 'no-store', signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('bad status'))))
      .finally(() => clearTimeout(timer));
  }

  function apply(data) {
    if (!data) return;
    const bar = document.querySelector('.announce');
    if (!bar) return;

    const set = (selector, value) => {
      const el = bar.querySelector(selector);
      if (!el) return;
      const text = String(value || '').replace(/\s+/g, ' ').trim();
      if (text) {
        el.hidden = false;
        el.textContent = text;
      } else {
        el.hidden = true;
      }
    };

    set('.announce-pill-light', data.badgeLeft);
    set('.announce-text', data.text);
    set('.announce-pill-accent', data.badgeRight);
    set('.announce-cta', data.cta);
    // The button keeps its arrow, which is decorative.
    const cta = bar.querySelector('.announce-cta');
    if (cta && !cta.hidden) cta.innerHTML = cta.textContent + ' &rarr;';
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/offer', 2500)
    .catch(() => fetchJson(new URL('data/offer.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in copy */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
