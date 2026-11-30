// Pulls the admin-editable seasonal offer (kicker, title, subtitle, message,
// dates and image) from the backend, falling back to the shared
// data/seasonal.json file, so edits made in the admin dashboard show up for
// every visitor. Outside the saved date range the offer body is hidden.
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

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // "2026-11-11" -> "11 Nov 2026" (left as-is if it is not a plain date).
  function formatDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
    if (!match) return '';
    const month = MONTHS[Number(match[2]) - 1];
    if (!month) return '';
    return Number(match[3]) + ' ' + month + ' ' + match[1];
  }

  function today() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  function apply(data) {
    if (!data) return;
    const section = document.getElementById('offers');
    if (!section) return;

    const kicker = section.querySelector('.offers-kicker-text');
    if (kicker && data.kicker) kicker.textContent = data.kicker;

    const title = section.querySelector('#offers-title');
    if (title && data.title) title.textContent = data.title;

    const subtitle = section.querySelector('.offers-sub');
    if (subtitle) subtitle.textContent = data.subtitle || '';

    const body = section.querySelector('.offers-empty');
    if (!body) return;

    // The saved message wins; older records stored it as the image description.
    const text = String(data.message || data.imageAlt || '').trim();
    const message = section.querySelector('.offers-message');
    if (message) {
      message.textContent = text;
      message.hidden = !text;
    }

    // Discount percentage badge, e.g. "20% OFF" (admin types just the number).
    const percentage = section.querySelector('.offers-percentage');
    if (percentage) {
      const raw = String(data.percentage || '').trim();
      const number = raw.replace(/[^0-9.]/g, '');
      if (number) {
        percentage.textContent = number + '% OFF';
        percentage.hidden = false;
      } else {
        percentage.hidden = true;
      }
    }

    // Optional longer description, separate from the short fallback message.
    const description = section.querySelector('.offers-description');
    if (description) {
      const desc = String(data.description || '').trim();
      description.textContent = desc;
      description.hidden = !desc;
    }

    // Show the offer's own date range, e.g. "11 Nov 2026 — 5 Dec 2026".
    const dates = section.querySelector('.offers-dates');
    if (dates) {
      const from = formatDate(data.from);
      const to = formatDate(data.to);
      let label = '';
      if (from && to) label = from + ' \u2014 ' + to;
      else if (from) label = 'From ' + from;
      else if (to) label = 'Until ' + to;
      dates.textContent = label;
      dates.hidden = !label;
    }

    const image = section.querySelector('.offers-image');
    if (image) {
      if (data.image) {
        image.src = data.image;
        image.alt = data.imageAlt || data.title || 'Seasonal offer';
        image.hidden = false;
      } else {
        image.removeAttribute('src');
        image.hidden = true;
      }
    }

    // Only show the offer while it is inside its date range (blank = always).
    const date = today();
    const active = (!data.from || date >= data.from) && (!data.to || date <= data.to);
    body.hidden = !active;
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/seasonal', 2500)
    .catch(() => fetchJson(new URL('data/seasonal.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in copy */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
