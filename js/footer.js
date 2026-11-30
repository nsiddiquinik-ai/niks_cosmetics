// Pulls the admin-editable footer copy (description under the logo and the
// contact lines) from the backend, falling back to the shared data/footer.json.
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

    const description = document.querySelector('footer .footer-desc');
    if (description && data.description) description.textContent = data.description;

    const list = document.querySelector('footer .footer-contact');
    if (list && Array.isArray(data.contacts)) {
      list.innerHTML = '';
      data.contacts.forEach((row) => {
        const label = (row.label || '').trim();
        const text = (row.text || '').trim();
        if (!text) return;
        const node = row.href ? document.createElement('a') : document.createElement('span');
        if (row.href) {
          node.href = row.href;
          if (!/^mailto:|^tel:/i.test(row.href) && row.href.indexOf('#') !== 0) {
            node.target = '_blank';
            node.rel = 'noopener';
          }
        }
        if (label) {
          node.innerHTML = '<span class="footer-contact-label">' + label + '</span> : <span class="footer-contact-val">' + text + '</span>';
        } else {
          node.textContent = text;
        }
        list.appendChild(node);
      });
    }
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/footer', 2500)
    .catch(() => fetchJson(new URL('data/footer.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in footer */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
