// Pulls the admin-editable home hero (kicker, two heading lines, button label
// and photo) from the backend, falling back to the shared data/hero.json.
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

    const kicker = document.querySelector('.campaign-kicker-text');
    if (kicker && data.kicker) kicker.textContent = data.kicker;

    const title = document.getElementById('campaign-title');
    if (title && data.titleTop) {
      title.innerHTML = '';
      title.appendChild(document.createTextNode(data.titleTop));
      if (data.titleBottom) {
        const em = document.createElement('em');
        em.textContent = data.titleBottom;
        title.appendChild(document.createElement('br'));
        title.appendChild(em);
      }
    }

    const cta = document.querySelector('.campaign-shop-text');
    if (cta && data.cta) cta.textContent = data.cta;

    const image = document.querySelector('.campaign-collection-image');
    if (image && data.image) {
      image.src = data.image;
      image.alt = data.imageAlt || data.titleTop || 'NikS Cosmetics collection';
    }
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/hero', 2500)
    .catch(() => fetchJson(new URL('data/hero.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in hero */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
