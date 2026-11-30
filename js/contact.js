// Pulls the admin-editable contact details (heading, subtitle, WhatsApp, email,
// Instagram) from the backend, falling back to the shared data/contact.json file,
// so edits made in the admin dashboard show up for every visitor.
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
    const section = document.getElementById('contact');
    if (!section) return;

    const heading = section.querySelector('.contact-headline');
    if (heading && data.heading) heading.textContent = data.heading;

    const subtitle = section.querySelector('.contact-sub');
    if (subtitle && data.subtitle !== undefined) subtitle.textContent = data.subtitle;

    const whatsapp = section.querySelector('.contact-actions .btn-primary');
    if (whatsapp) {
      if (data.whatsapp) whatsapp.href = 'https://wa.me/' + data.whatsapp;
      if (data.whatsappLabel) whatsapp.textContent = data.whatsappLabel;
    }

    const email = section.querySelector('.contact-actions .btn-outline');
    if (email) {
      if (data.email) email.href = 'mailto:' + data.email;
      if (data.emailLabel) email.textContent = data.emailLabel;
    }

    const label = section.querySelector('.insta-card-label');
    if (label && data.instagramLabel) {
      const icon = label.querySelector('svg');
      label.textContent = data.instagramLabel;
      if (icon) label.insertBefore(icon, label.firstChild);
    }

    const handle = section.querySelector('.insta-card-handle');
    if (handle && data.instagram) {
      handle.textContent = '@' + data.instagram;
      handle.href = 'https://instagram.com/' + data.instagram;
    }

    // QR code shown on the Instagram card (uploaded from the admin dashboard).
    const qr = section.querySelector('.insta-card-qr');
    if (qr && data.qr) {
      qr.src = data.qr;
      qr.alt = 'Scan to follow ' + (data.instagram ? '@' + data.instagram : 'us') + ' on Instagram';
    }
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/contact', 2500)
    .catch(() => fetchJson(new URL('data/contact.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) apply(data); })
    .catch(() => { /* keep the built-in details */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
