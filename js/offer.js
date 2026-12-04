// Pulls the admin-editable offer strip copy (wording + button) from the
// backend, falling back to the shared data/offer.json file, so edits made in
// the admin dashboard show up for every visitor. The percentage shown in the
// two badges is then kept in sync with the real active offer - a live
// seasonal offer's own percentage if one is running right now, otherwise the
// first-order discount set in admin (Offer line panel) - the same number
// checkout itself actually charges, so this bar can never show a stale
// percentage again.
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

  function bar() {
    return document.querySelector('.announce');
  }

  function set(selector, value) {
    const el = bar() && bar().querySelector(selector);
    if (!el) return;
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    if (text) {
      el.hidden = false;
      el.textContent = text;
    } else {
      el.hidden = true;
    }
  }

  function apply(data) {
    if (!data || !bar()) return;
    set('.announce-pill-light', data.badgeLeft);
    set('.announce-text', data.text);
    set('.announce-pill-accent', data.badgeRight);
    set('.announce-cta', data.cta);
    // The button keeps its arrow, which is decorative.
    const cta = bar().querySelector('.announce-cta');
    if (cta && !cta.hidden) cta.innerHTML = cta.textContent + ' &rarr;';
  }

  // Overrides just the percentage + label with the real active offer, once
  // it's known, leaving the button wording from apply(data) alone.
  function applyLivePercent(label, percent) {
    if (!(percent > 0) || !bar()) return;
    set('.announce-pill-light', percent + '% OFF');
    set('.announce-text', label);
    set('.announce-pill-accent', percent + '% OFF');
  }

  function todayStr() {
    const now = new Date();
    return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  }

  function syncLivePercent() {
    Promise.all([
      fetchJson(API_BASE + '/api/seasonal', 2500).catch(() => null),
      fetchJson(API_BASE + '/api/settings', 2500).catch(() => ({})),
    ]).then(([seasonal, settings]) => {
      const date = todayStr();
      const seasonalPercent = Number(String((seasonal && seasonal.percentage) || '').replace(/[^0-9.]/g, '')) || 0;
      const seasonalActive = seasonalPercent > 0
        && (!seasonal.from || date >= seasonal.from)
        && (!seasonal.to || date <= seasonal.to);
      if (seasonalActive) {
        applyLivePercent(seasonal.title || 'Seasonal offer', seasonalPercent);
      } else {
        const firstOrderPercent = Number(settings && settings.first_order_percent);
        if (isFinite(firstOrderPercent) && firstOrderPercent >= 0) applyLivePercent('First order', firstOrderPercent);
      }
    }).catch(() => { /* keep whatever apply(data) already set */ });
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
    fetchJson(API_BASE + '/api/offer', 2500)
      .catch(() => fetchJson(new URL('data/offer.json', ROOT).href, 4000))
      .then(data => { if (request === loadId) apply(data); })
      .catch(() => { /* keep the built-in copy */ })
      .then(() => { if (request === loadId) syncLivePercent(); });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
