// Pulls admin-editable product details and photo/video slides from the backend
// (falling back to the shared data/catalog.json file) and applies them to the
// client pages, so any change saved in the admin dashboard shows up for every
// visitor - including new products and deleted ones.
// If neither source answers, the page keeps its built-in content.
(function () {
  const script = document.currentScript;
  const ROOT = script ? new URL('../', script.src) : new URL('./', location.href);
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  const ARROW_PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
  const ARROW_NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';

  // Shipping note shown on each product page ("Free shipping above X | Y
  // shipping below X"). Always generated from the real Shipping settings
  // (admin > Shipping settings), the same numbers that actually apply at
  // checkout, rather than a separate per-product free-text field — so the
  // two can never say different things again.
  let SHIPPING_SETTINGS = { threshold: 999, fee: 80 };
  function applyShippingNote() {
    // Product page strip: "Free shipping above X | Y shipping below X".
    const ship = document.querySelector('.pdp-shipping-note span') || document.querySelector('.pdp-shipping-note');
    if (ship) {
      ship.textContent = 'Free shipping above ' + money(SHIPPING_SETTINGS.threshold)
        + ' | ' + money(SHIPPING_SETTINGS.fee) + ' shipping below ' + money(SHIPPING_SETTINGS.threshold);
    }
    // Shop list bottom note (keeps its mobile line-break, so build it from
    // nodes instead of one textContent string).
    document.querySelectorAll('.shipping-note').forEach((note) => {
      note.textContent = '';
      note.appendChild(document.createTextNode('Free shipping above ' + money(SHIPPING_SETTINGS.threshold)));
      const br = document.createElement('br');
      br.className = 'mobile-shipping-break';
      note.appendChild(br);
      note.appendChild(document.createTextNode(' ' + money(SHIPPING_SETTINGS.fee) + ' shipping below ' + money(SHIPPING_SETTINGS.threshold)));
    });
  }
  fetchJson(API_BASE + '/api/settings', 2500)
    .then((settings) => {
      const threshold = Number(settings && settings.free_shipping_threshold);
      const fee = Number(settings && settings.shipping_fee);
      if (isFinite(threshold) && threshold > 0) SHIPPING_SETTINGS.threshold = threshold;
      if (isFinite(fee) && fee >= 0) SHIPPING_SETTINGS.fee = fee;
      applyShippingNote();
    })
    .catch(() => { /* keep the built-in 999 / 80 defaults */ });

  function fetchJson(url, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { cache: 'no-store', signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('bad status'))))
      .finally(() => clearTimeout(timer));
  }

  function abs(src) {
    const value = String(src || '');
    if (!value) return '';
    if (/^(https?:\/\/|data:|\/)/.test(value)) return value;
    return new URL(value.replace(/^\.\.\//, ''), ROOT).href;
  }

  function withFrame(url) {
    if (!url || url.indexOf('#') > -1) return url;
    return url + '#t=0.1';
  }

  function money(value) {
    const n = Number(value);
    return '₹' + (isFinite(n) ? n : value);
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Shared by the home cards and the product page: disables the cart
  // buttons and swaps their label when the admin has turned this product
  // off, and restores them if it's switched back on.
  function applyStock(root, product) {
    if (!root) return;
    const outOfStock = product.inStock === false;
    root.classList.toggle('is-out-of-stock', outOfStock);
    root.dataset.inStock = outOfStock ? 'false' : 'true';
    // On the product page the gallery is a sibling column, not inside
    // root (.pdp-info-col), so grey it out via the shared section instead.
    const section = root.closest('.product-detail');
    if (section) section.classList.toggle('is-out-of-stock', outOfStock);
    const addBtn = root.querySelector('.shade-add-btn');
    const buyBtn = root.querySelector('.shade-buy-btn');
    if (addBtn) {
      addBtn.disabled = outOfStock;
      addBtn.textContent = outOfStock ? 'Out of Stock' : 'Add to Cart';
    }
    if (buyBtn) buyBtn.hidden = outOfStock;
  }

  function slugFromHref(href) {
    const match = (href || '').match(/([^\/]+)\.html?$/);
    return match ? match[1] : null;
  }

  function pageSlug() {
    const fromQuery = new URLSearchParams(location.search).get('slug');
    if (fromQuery) return fromQuery;
    const reviews = document.querySelector('[data-reviews][data-product]');
    if (reviews && reviews.getAttribute('data-product')) return reviews.getAttribute('data-product');
    return slugFromHref(location.pathname);
  }

  // ---- Gallery: rebuild from the saved slides (any number of photos/videos) ----
  function galleryHtml(product, href, dotsClass, withThumbs) {
    const slides = product.slides || [];
    const name = product.name || '';
    const slideHtml = slides.map((slide, i) => {
      const label = `${i + 1} of ${slides.length}: ${slide.type === 'video' ? 'Video' : 'Photo'}`;
      if (slide.type === 'video') {
        // With no poster, start a fraction into the clip so the first frame shows
        // instead of an empty black box.
        const src = slide.poster ? abs(slide.src) : withFrame(abs(slide.src));
        return `<div class="hue-slide" role="group" aria-label="${esc(label)}"><video playsinline muted preload="metadata"${slide.poster ? ` poster="${esc(abs(slide.poster))}"` : ''}><source src="${esc(src)}" type="video/mp4"></video></div>`;
      }
      return `<div class="hue-slide" role="group" aria-label="${esc(label)}"><img src="${esc(abs(slide.src))}" alt="${esc(slide.alt || ('NIKS ' + name))}" loading="lazy" draggable="false"></div>`;
    }).join('');

    const dotsHtml = slides.map((slide, i) => {
      let thumb = '';
      if (withThumbs) {
        if (slide.type === 'video' && !slide.poster) {
          // No poster saved: let the video itself draw its first frame as the thumb.
          thumb = `<video src="${esc(withFrame(abs(slide.src)))}" muted preload="metadata" aria-hidden="true"></video>`;
        } else {
          const source = slide.type === 'video' ? slide.poster : slide.src;
          thumb = `<img src="${esc(abs(source))}" alt="" loading="lazy" draggable="false">`;
        }
      }
      return `<button type="button" aria-label="Show ${slide.type === 'video' ? 'video' : 'photo ' + (i + 1)}" aria-pressed="${i === 0}">${thumb}</button>`;
    }).join('');

    return `<div class="hue-gallery" role="region" aria-roledescription="carousel" aria-label="${esc(name)} product gallery"${href ? ` data-product-href="${esc(href)}"` : ''}>` +
      `<button type="button" class="hue-nav hue-nav-prev" aria-label="Previous photo">${ARROW_PREV}</button>` +
      `<button type="button" class="hue-nav hue-nav-next" aria-label="Next photo">${ARROW_NEXT}</button>` +
      `<div class="hue-viewport" tabindex="0" aria-label="${esc(name)} photos and video. Swipe or use left and right arrow keys.">` +
        `<div class="hue-track">${slideHtml}</div>` +
      `</div>` +
      `<div class="${esc(dotsClass)}" role="group" aria-label="Choose ${esc(name)} media">${dotsHtml}</div>` +
    `</div>`;
  }

  function rebuildGallery(gallery, product) {
    if (!gallery || !(product.slides || []).length) return;
    const dots = gallery.querySelector('.hue-dots');
    const dotsClass = dots ? dots.className : 'hue-dots';
    const withThumbs = /pdp-thumbs/.test(dotsClass);
    const href = gallery.getAttribute('data-product-href') || '';
    const holder = document.createElement('div');
    holder.innerHTML = galleryHtml(product, href, dotsClass, withThumbs);
    const fresh = holder.firstElementChild;
    gallery.replaceWith(fresh);
    if (typeof window.initHueGallery === 'function') window.initHueGallery(fresh);
  }

  function applyProductPage(product) {
    const info = document.querySelector('.pdp-info-col');
    if (!info) return;

    const typeEl = info.querySelector('.shade-type');
    const nameEl = info.querySelector('h1');
    const descEl = info.querySelector('.pdp-shade-desc');
    const sizeEl = info.querySelector('.pdp-size strong');
    const priceEl = info.querySelector('.shade-price');

    if (typeEl && product.type) typeEl.textContent = product.type;
    if (nameEl && product.name) nameEl.textContent = product.name;
    if (descEl) descEl.textContent = product.description || '';
    if (sizeEl && product.size) sizeEl.textContent = product.size;
    if (priceEl && product.price !== undefined && product.price !== '') priceEl.textContent = money(product.price);
    applyStock(info, product);

    const crumb = document.querySelector('.pdp-crumb [aria-current="page"]');
    if (crumb && product.name) crumb.textContent = product.name;
    if (product.name) document.title = product.name + ' — NikS Cosmetics';

    const reviews = document.querySelector('[data-reviews][data-product]');
    if (reviews && product.name) reviews.setAttribute('data-product-name', product.name);

    applyNotesAndDetails(product);
    rebuildGallery(document.querySelector('.hue-gallery'), product);
  }

  function applyNotesAndDetails(product) {
    const tax = document.querySelector('.pdp-tax-note');
    if (tax && product.taxNote) tax.textContent = product.taxNote;

    applyShippingNote();

    const benefitsList = document.querySelector('[id^="pdp-panel-benefits-"] ul');
    if (benefitsList && Array.isArray(product.benefits)) {
      benefitsList.innerHTML = product.benefits.map((item) => '<li>' + esc(item) + '</li>').join('');
    }

    const howTo = document.querySelector('[id^="pdp-panel-howto-"] p');
    if (howTo && product.howToUse !== undefined) howTo.textContent = product.howToUse;

    const cautions = document.querySelector('[id^="pdp-panel-cautions-"] p');
    if (cautions && product.cautions !== undefined) cautions.textContent = product.cautions;

    const row = document.querySelector('.pdp-related-row');
    if (row && Array.isArray(product.alsoViewed)) {
      row.innerHTML = product.alsoViewed.map((item) => {
        const href = item.href ? abs(item.href) : '#shop';
        return `<a class="pdp-related-card" href="${esc(href)}"><img src="${esc(abs(item.image))}" alt="${esc(item.name)}" loading="lazy"><span class="pdp-related-name">${esc(item.name)}</span><span class="pdp-related-price">${money(item.price)}</span></a>`;
      }).join('');
    }
  }

  function applyHomeCard(card, product) {
    const info = card.querySelector('.shade-info');
    if (info) {
      const typeEl = info.querySelector('.shade-type');
      const nameEl = info.querySelector('h3');
      const priceEl = info.querySelector('.shade-price');
      if (typeEl && product.type) typeEl.textContent = product.type;
      if (nameEl && product.name) nameEl.textContent = product.name;
      if (priceEl && product.price !== undefined && product.price !== '') priceEl.textContent = money(product.price);
      if (product.name) info.dataset.name = product.name;
      if (product.price !== undefined && product.price !== '') info.dataset.price = String(product.price);
      applyStock(info, product);
    }
    rebuildGallery(card.querySelector('.hue-gallery'), product);
  }

  function productHref(product) {
    if (product.page) return product.page;
    return 'products/' + product.slug + '.html';
  }

  function addNewCards(list, known) {
    const grid = document.querySelector('.shade-grid');
    const template = grid && grid.querySelector('.shade-card');
    if (!grid || !template) return;

    list.filter((p) => !known[p.slug]).forEach((product, i) => {
      const card = template.cloneNode(true);
      card.style.setProperty('--swatch', '#d9789f');
      card.style.setProperty('--i', String(10 + i));
      const gallery = card.querySelector('.hue-gallery');
      if (gallery) gallery.setAttribute('data-product-href', productHref(product));
      const info = card.querySelector('.shade-info');
      if (info) {
        const links = info.querySelector('.shade-actions');
        if (links) links.dataset.slug = product.slug;
      }
      // Cards added after load are never seen by the scroll-reveal observer, so
      // mark this one visible straight away (otherwise it stays transparent).
      card.classList.add('is-visible');
      grid.appendChild(card);
      applyHomeCard(card, product);
    });
  }

  function removeDeletedCards(slugs) {
    document.querySelectorAll('.shade-card').forEach((card) => {
      const gallery = card.querySelector('[data-product-href]');
      if (!gallery) return;
      const slug = slugFromHref(gallery.getAttribute('data-product-href'));
      if (slug && !slugs[slug]) card.remove();
    });
  }

  function markUnavailable() {
    const section = document.querySelector('.product-detail');
    if (section) {
      section.innerHTML = '<p style="grid-column:1/-1;font-family:Jost,Arial,sans-serif;color:#7a6460;padding:40px 0">This product is no longer available. <a href="../index.html#shop" style="color:#d94f70">Browse the collection</a>.</p>';
    }
    const extra = document.querySelector('.pdp-extra');
    if (extra) extra.remove();
    const crumb = document.querySelector('.pdp-crumb');
    if (crumb) crumb.remove();
  }

  // The shop section's topic + subtitle as saved from the admin dashboard.
  // The last word keeps the italic accent the design uses.
  function applyHeading(heading) {
    if (!heading || typeof heading !== 'object') return;
    const topic = String(heading.topic || '').replace(/\s+/g, ' ').trim();
    const title = document.getElementById('shade-edit-title');
    if (title && topic) {
      title.setAttribute('data-i18n-source', topic);
      const words = topic.split(' ');
      const last = words.pop();
      title.innerHTML = (words.length ? esc(words.join(' ')) + ' ' : '') + '<em>' + esc(last) + '</em>';
    }
    const subtitle = String(heading.subtitle || '').replace(/\s+/g, ' ').trim();
    const sub = document.querySelector('#shop .shade-head p');
    if (sub && subtitle) sub.textContent = subtitle;
  }

  // The shop list's bottom shipping note is now always generated from the
  // real Shipping settings (admin > Shipping settings) - see applyShippingNote()
  // above - rather than the old free-typed "Shipping line" field, so it can
  // never drift out of sync with what checkout actually charges.
  function applyCatalog(list) {
    const meta = (list && !Array.isArray(list)) ? list : {};
    if (meta.heading) applyHeading(meta.heading);
    applyShippingNote();
    if (Array.isArray(meta.products)) list = meta.products;
    if (!Array.isArray(list)) return;

    if (window.niksI18n && typeof window.niksI18n.preserveName === 'function') {
      list.forEach((p) => { if (p && p.name) window.niksI18n.preserveName(p.name); });
    }

    const bySlug = {};
    list.forEach((p) => { if (p && p.slug) bySlug[p.slug] = p; });

    if (document.querySelector('.pdp-info-col')) {
      const slug = pageSlug();
      if (slug && bySlug[slug]) applyProductPage(bySlug[slug]);
      else if (slug) markUnavailable();
      return;
    }

    const known = {};
    document.querySelectorAll('.shade-card [data-product-href]').forEach((gallery) => {
      const slug = slugFromHref(gallery.getAttribute('data-product-href'));
      if (slug) known[slug] = true;
    });

    document.querySelectorAll('.shade-card').forEach((card) => {
      const gallery = card.querySelector('[data-product-href]');
      if (!gallery) return;
      const slug = slugFromHref(gallery.getAttribute('data-product-href'));
      if (slug && bySlug[slug]) applyHomeCard(card, bySlug[slug]);
    });

    addNewCards(list, known);
    removeDeletedCards(bySlug);
  }

  let loadId = 0;
  function reloadContent() {
    const request = ++loadId;
  fetchJson(API_BASE + '/api/catalog', 2500)
    .catch(() => fetchJson(new URL('data/catalog.json', ROOT).href, 4000))
    .then(data => { if (request === loadId) applyCatalog(data); })
    .catch(() => { /* keep the built-in content */ });
  }
  document.addEventListener('niks:content-change', reloadContent);
  reloadContent();
})();
