// Pulls the admin-editable running line words from the backend, falling back to
// the shared data/marquee.json file, so edits made in the admin dashboard show
// up for every visitor. The words are repeated twice to keep the scroll seamless.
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

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function apply(data) {
    const words = (data && Array.isArray(data.words) ? data.words : [])
      .map((word) => String(word || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const track = document.querySelector('.marquee-track');
    if (!track || !words.length) return;

    const span = (word) => '<span><i class="tag-sparkle" aria-hidden="true">✦</i> ' + esc(word) + '</span>';
    track.innerHTML = words.map(span).join('') + words.map(span).join('');
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/marquee', 2500)
    .catch(() => fetchJson(new URL('data/marquee.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in words */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
