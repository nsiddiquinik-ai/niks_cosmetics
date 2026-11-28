// NIKS Cosmetics — shared cart.
// Stores real line items (name, price, size, image) in localStorage so the
// shade cards on the home page and the buttons on product pages feed the same
// cart, and the cart page can show prices.
(function () {
  'use strict';

  var KEY = 'niks_cart_items';
  var ADDRESS_KEY = 'niks_checkout_address';
  var FREE_SHIPPING_AT = 999;
  var SHIPPING_FEE = 80;
  var FIRST_ORDER_PERCENT = 10;

  /* Seasonal promo switch. While a seasonal offer is running, the first-order
     10% offer is switched off and this one is applied instead. Set it back to
     null (or percent: 0) when the season ends. */
  var SEASONAL_OFFER = null; // e.g. { label: 'Festive Glow', percent: 15 }

  /* ---------- storage ---------- */

  function readItems() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter(function (item) { return item && item.id && item.name && isFinite(item.price); })
        .map(function (item) {
          item.qty = Math.max(1, Math.min(99, parseInt(item.qty, 10) || 1));
          return item;
        });
    } catch (e) {
      return [];
    }
  }

  function saveItems(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
    paintCount(items);
    document.dispatchEvent(new CustomEvent('niks:cart-change', { detail: items }));
  }

  function readAddress() {
    try {
      var raw = JSON.parse(localStorage.getItem(ADDRESS_KEY) || 'null');
      if (!raw || typeof raw !== 'object' || !raw.name) return null;
      return raw;
    } catch (e) {
      return null;
    }
  }

  function saveAddress(address) {
    try { localStorage.setItem(ADDRESS_KEY, JSON.stringify(address || {})); } catch (e) {}
    return address;
  }

  function totalQty(items) {
    return (items || readItems()).reduce(function (n, item) { return n + item.qty; }, 0);
  }

  function subtotalOf(items) {
    return (items || readItems()).reduce(function (n, item) { return n + item.price * item.qty; }, 0);
  }

  function shippingFor(subtotal) {
    return subtotal > 0 && subtotal < FREE_SHIPPING_AT ? SHIPPING_FEE : 0;
  }

  /* Only one discount runs at a time: a live seasonal offer replaces the
     first-order 10%. */
  function activeOffer() {
    if (SEASONAL_OFFER && SEASONAL_OFFER.percent > 0) {
      return {
        label: SEASONAL_OFFER.label || 'Seasonal offer',
        percent: SEASONAL_OFFER.percent,
        seasonal: true
      };
    }
    return { label: 'First order', percent: FIRST_ORDER_PERCENT, seasonal: false };
  }

  function discountFor(subtotal) {
    if (!(subtotal > 0)) return 0;
    return Math.round(subtotal * activeOffer().percent / 100);
  }

  function totalFor(subtotal) {
    return Math.max(0, subtotal - discountFor(subtotal)) + shippingFor(subtotal);
  }

  function money(value) {
    return '\u20B9' + Number(value || 0).toLocaleString('en-IN');
  }

  function paintCount(items) {
    var n = String(totalQty(items));
    Array.prototype.forEach.call(document.querySelectorAll('.cart-count'), function (el) {
      el.textContent = n;
    });
  }

  /* ---------- adding products ---------- */

  function num(text) {
    var n = parseFloat(String(text == null ? '' : text).replace(/[^\d.]/g, ''));
    return isFinite(n) ? n : 0;
  }

  function absolute(src) {
    if (!src) return '';
    try { return new URL(src, location.href).href; } catch (e) { return src; }
  }

  function slugFrom(path) {
    if (!path) return '';
    var clean = String(path).split('?')[0].split('#')[0];
    var match = clean.match(/products\/([^/]+?)\.html?$/i);
    if (match) return match[1].toLowerCase();
    return clean.replace(/^.*\//, '').replace(/\.html?$/i, '').toLowerCase();
  }

  function cardProduct(info) {
    var card = info.closest('.shade-card');
    var link = card ? card.querySelector('[data-product-href]') : null;
    var href = (link && link.getAttribute('data-product-href')) || '';
    var img = card ? card.querySelector('.hue-slide img, .shade-media img, img') : null;
    var nameEl = info.querySelector('h3');
    var priceEl = info.querySelector('.shade-price');
    var typeEl = info.querySelector('.shade-type');
    var name = (info.dataset.name || (nameEl && nameEl.textContent) || 'Shade').trim();
    var price = info.dataset.price ? num(info.dataset.price) : num(priceEl && priceEl.textContent);
    return {
      id: slugFrom(href) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: name,
      price: price,
      meta: (typeEl && typeEl.textContent.trim()) || '',
      image: absolute(img && (img.currentSrc || img.getAttribute('src'))),
      href: absolute(href)
    };
  }

  function pdpProduct(col) {
    var nameEl = col.querySelector('h1');
    var priceEl = col.querySelector('.shade-price');
    var typeEl = col.querySelector('.shade-type');
    var img = document.querySelector('.pdp-gallery-col .hue-slide img') ||
              document.querySelector('.pdp-gallery-col img');
    var name = ((nameEl && nameEl.textContent) || 'Product').trim();
    var meta = [];
    if (typeEl) meta.push(typeEl.textContent.trim());
    var file = location.pathname.split('/').pop() || 'product.html';
    return {
      id: slugFrom(location.pathname) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: name,
      price: num(priceEl && priceEl.textContent),
      meta: meta.join(' \u00B7 '),
      image: absolute(img && (img.currentSrc || img.getAttribute('src'))),
      href: absolute(file)
    };
  }

  function addToCart(product, qty) {
    qty = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    var items = readItems();
    var found = null;
    items.forEach(function (item) {
      if (item.id === product.id) found = item;
    });
    if (found) found.qty = Math.min(99, found.qty + qty);
    else items.push({
      id: product.id,
      name: product.name,
      price: product.price,
      meta: product.meta || '',
      image: product.image || '',
      href: product.href || '',
      qty: qty
    });
    saveItems(items);
    toast(product.name + ' added to cart');
    return items;
  }

  function setQty(id, qty) {
    var items = readItems();
    items.forEach(function (item) {
      if (item.id === id) item.qty = Math.max(1, Math.min(99, qty));
    });
    saveItems(items);
    return items;
  }

  function removeItem(id) {
    var items = readItems().filter(function (item) { return item.id !== id; });
    saveItems(items);
    return items;
  }

  function toast(message) {
    if (window.niksToast) { window.niksToast(message); return; }
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'cart-toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function cartUrl() {
    return /\/products\//.test(location.pathname) ? '../cart.html' : 'cart.html';
  }

  /* ---------- wire the shop buttons ---------- */

  function bindButtons() {
    Array.prototype.forEach.call(document.querySelectorAll('.shade-add-btn, .shade-buy-btn'), function (btn) {
      if (btn.dataset.cartReady === '1') return;
      btn.dataset.cartReady = '1';
      btn.addEventListener('click', function (event) {
        var pdpCol = btn.closest('.pdp-info-col');
        var info = btn.closest('.shade-info');
        var product = pdpCol ? pdpProduct(pdpCol) : (info ? cardProduct(info) : null);
        if (!product) return;
        var qty = 1;
        if (pdpCol) {
          var qtyEl = pdpCol.querySelector('.pdp-qty-value');
          qty = parseInt(qtyEl && qtyEl.textContent, 10) || 1;
        }
        addToCart(product, qty);
        if (btn.classList.contains('shade-buy-btn')) {
          event.preventDefault();
          location.href = cartUrl();
        }
      });
    });
  }

  /* ---------- cart page ---------- */

  /* Cart lines show the product type only — the "Size: 4.2 g" suffix is
     stripped here so older stored items do not show it either. */
  function displayMeta(meta) {
    return String(meta == null ? '' : meta)
      .replace(/\s*(?:\u00B7|\u2022)\s*Size\s*:[^\u00B7\u2022]*$/i, '')
      .replace(/^\s*Size\s*:[^\u00B7\u2022]*$/i, '')
      .trim();
  }

  function itemNode(item) {
    var row = document.createElement('article');
    row.className = 'cart-item';

    var media = document.createElement(item.href ? 'a' : 'div');
    media.className = 'cart-item-media';
    if (item.href) media.href = item.href;
    if (item.image) {
      var img = document.createElement('img');
      img.src = item.image;
      img.alt = item.name;
      img.loading = 'lazy';
      media.appendChild(img);
    } else {
      media.textContent = item.name.charAt(0).toUpperCase();
    }

    var body = document.createElement('div');
    body.className = 'cart-item-body';

    var name = document.createElement(item.href ? 'a' : 'span');
    name.className = 'cart-item-name';
    name.textContent = item.name;
    if (item.href) name.href = item.href;
    body.appendChild(name);

    var metaText = displayMeta(item.meta);
    if (metaText) {
      var meta = document.createElement('span');
      meta.className = 'cart-item-meta';
      meta.textContent = metaText;
      body.appendChild(meta);
    }

    var controls = document.createElement('div');
    controls.className = 'cart-item-controls';

    var qty = document.createElement('div');
    qty.className = 'cart-qty';
    var minus = document.createElement('button');
    minus.type = 'button';
    minus.setAttribute('aria-label', 'Decrease quantity of ' + item.name);
    minus.textContent = '\u2212';
    minus.addEventListener('click', function () {
      setQty(item.id, item.qty - 1);
      renderPage();
    });
    var value = document.createElement('span');
    value.textContent = String(item.qty);
    value.setAttribute('aria-live', 'polite');
    var plus = document.createElement('button');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Increase quantity of ' + item.name);
    plus.textContent = '+';
    plus.addEventListener('click', function () {
      setQty(item.id, item.qty + 1);
      renderPage();
    });
    qty.appendChild(minus);
    qty.appendChild(value);
    qty.appendChild(plus);
    controls.appendChild(qty);

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'cart-remove';
    remove.textContent = 'Remove';
    remove.addEventListener('click', function () {
      removeItem(item.id);
      renderPage();
    });
    controls.appendChild(remove);
    body.appendChild(controls);

    var price = document.createElement('div');
    price.className = 'cart-item-price';
    var line = document.createElement('span');
    line.className = 'cart-line-total';
    line.textContent = money(item.price * item.qty);
    var unit = document.createElement('span');
    unit.className = 'cart-unit';
    unit.textContent = money(item.price) + ' each';
    price.appendChild(line);
    price.appendChild(unit);

    row.appendChild(media);
    row.appendChild(body);
    row.appendChild(price);
    return row;
  }

  function renderPage() {
    var root = document.querySelector('[data-cart-page]');
    if (!root) return;
    var list = root.querySelector('#cart-items');
    if (!list) return;

    var items = readItems();
    var subtotal = subtotalOf(items);
    var shipping = shippingFor(subtotal);
    var qty = totalQty(items);
    var offer = activeOffer();
    var discount = discountFor(subtotal);

    list.innerHTML = '';
    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'cart-empty';
      var emptyText = document.createElement('p');
      emptyText.textContent = 'Your cart is empty.';
      var emptyLink = document.createElement('a');
      emptyLink.className = 'btn btn-primary';
      emptyLink.href = 'index.html#shop';
      emptyLink.textContent = 'Shop the collection';
      empty.appendChild(emptyText);
      empty.appendChild(emptyLink);
      list.appendChild(empty);
    } else {
      items.forEach(function (item) { list.appendChild(itemNode(item)); });
    }

    var countLine = root.querySelector('#cart-count-line');
    if (countLine) {
      countLine.textContent = items.length
        ? qty + (qty === 1 ? ' item in your cart' : ' items in your cart')
        : 'Nothing here yet';
    }

    var subtotalEl = root.querySelector('#cart-subtotal');
    var shippingEl = root.querySelector('#cart-shipping');
    var totalEl = root.querySelector('#cart-total');
    var hintEl = root.querySelector('#cart-shipping-hint');
    var discountRow = root.querySelector('#cart-discount-row');
    var discountLabel = root.querySelector('#cart-discount-label');
    var discountEl = root.querySelector('#cart-discount');
    var offerLabelEl = root.querySelector('#cart-offer-label');
    var offerValueEl = root.querySelector('#cart-offer-value');
    if (subtotalEl) subtotalEl.textContent = money(subtotal);
    if (shippingEl) shippingEl.textContent = subtotal === 0 ? '\u2014' : (shipping ? money(shipping) : 'Free');
    if (totalEl) totalEl.textContent = money(totalFor(subtotal));
    if (discountRow) discountRow.hidden = !discount;
    if (discountLabel) discountLabel.textContent = offer.label + ' (' + offer.percent + '% off)';
    if (discountEl) discountEl.textContent = '\u2212' + money(discount);
    if (offerLabelEl) offerLabelEl.textContent = offer.label;
    if (offerValueEl) offerValueEl.textContent = offer.percent + '% OFF';
    if (hintEl) {
      if (subtotal === 0) hintEl.textContent = 'Free shipping on orders above ' + money(FREE_SHIPPING_AT) + '.';
      else if (shipping) hintEl.textContent = 'Add ' + money(FREE_SHIPPING_AT - subtotal) + ' more for free shipping.';
      else hintEl.textContent = 'You\u2019ve unlocked free shipping.';
    }

    var checkout = root.querySelector('.cart-checkout');
    if (checkout) {
      checkout.disabled = !items.length;
      checkout.setAttribute('aria-disabled', String(!items.length));
    }
  }

  function bindPage() {
    var root = document.querySelector('[data-cart-page]');
    if (!root) return;
    var checkout = root.querySelector('.cart-checkout');
    if (checkout) {
      checkout.addEventListener('click', function () {
        if (checkout.disabled) return;
        /* Not signed in yet: ask for the account first, then continue. */
        if (window.niksAccount && !window.niksAccount.isLoggedIn()) {
          window.niksAccount.requireLogin(function () { location.href = 'checkout.html'; });
          return;
        }
        location.href = 'checkout.html';
      });
    }
  }

  /* ---------- checkout page ---------- */

  function renderCheckout() {
    var root = document.querySelector('[data-checkout-page]');
    if (!root) return;

    var items = readItems();
    var subtotal = subtotalOf(items);
    var shipping = shippingFor(subtotal);
    var discount = discountFor(subtotal);
    var offer = activeOffer();

    function setText(sel, text) {
      var el = root.querySelector(sel);
      if (el) el.textContent = text;
    }

    setText('#checkout-subtotal', money(subtotal));
    setText('#checkout-discount-label', offer.label + ' (' + offer.percent + '% off)');
    setText('#checkout-discount', '\u2212' + money(discount));
    setText('#checkout-shipping', subtotal === 0 ? '\u2014' : (shipping ? money(shipping) : 'Free'));
    setText('#checkout-total', money(totalFor(subtotal)));
    setText('#checkout-count', items.length
      ? totalQty(items) + (totalQty(items) === 1 ? ' item in your cart' : ' items in your cart')
      : 'Your cart is empty');

    var discountRow = root.querySelector('#checkout-discount-row');
    if (discountRow) discountRow.hidden = !discount;

    /* The payment page also has a .cart-checkout button (the Razorpay
       coming-soon placeholder) — only the real form submit is wired here. */
    var submit = root.querySelector('#checkout-form .cart-checkout');
    if (submit) {
      submit.disabled = !items.length;
      submit.setAttribute('aria-disabled', String(!items.length));
    }
  }

  function addressFromForm(form) {
    function val(name) {
      var el = form.querySelector('[name="' + name + '"]');
      return el ? String(el.value || '').trim() : '';
    }
    return {
      name: val('name'),
      mobile: val('mobile'),
      house: val('house'),
      street: val('street'),
      locality: val('locality'),
      pin: val('pin'),
      city: val('city'),
      state: val('state')
    };
  }

  function fillForm(form, address) {
    if (!address) return;
    Object.keys(address).forEach(function (name) {
      var el = form.querySelector('[name="' + name + '"]');
      if (el && !el.value) el.value = address[name] || '';
    });
  }

  function bindCheckout() {
    var form = document.querySelector('#checkout-form');
    if (!form) return;
    fillForm(form, readAddress());
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!readItems().length) {
        toast('Your cart is empty. Add a shade before checking out.');
        return;
      }
      if (!form.reportValidity()) return;
      saveAddress(addressFromForm(form));
      location.href = 'payment.html';
    });
  }

  /* ---------- payment page ---------- */

  function renderPayment() {
    var root = document.querySelector('[data-payment-page]');
    if (!root) return;
    if (!readItems().length) { location.replace('cart.html'); return; }

    var address = readAddress();
    if (!address) { location.replace('checkout.html'); return; }

    var nameEl = root.querySelector('#payment-name');
    if (nameEl) nameEl.textContent = address.name || '';

    var addressEl = root.querySelector('#payment-address');
    if (addressEl) {
      var localityCity = [address.locality, address.city].filter(Boolean).join(', ');
      var pinState = [address.pin, address.state].filter(Boolean).join(' \u00B7 ');
      addressEl.textContent = [address.house, address.street, localityCity, pinState]
        .filter(Boolean).join('\n');
    }

    var mobileEl = root.querySelector('#payment-mobile');
    if (mobileEl) mobileEl.textContent = address.mobile ? 'Mobile: ' + address.mobile : '';
  }

  function boot() {
    paintCount();
    bindButtons();
    bindPage();
    bindCheckout();
    renderPage();
    renderCheckout();
    renderPayment();

    var icon = document.querySelector('.cart-icon');
    if (icon) {
      icon.addEventListener('click', function (event) {
        if (document.querySelector('[data-cart-page]')) return;
        event.preventDefault();
        event.stopPropagation();
        location.href = cartUrl();
      });
    }
  }

  window.niksCart = {
    get: readItems,
    add: addToCart,
    setQty: setQty,
    remove: removeItem,
    count: function () { return totalQty(); },
    subtotal: function () { return subtotalOf(); },
    discount: function () { return discountFor(subtotalOf()); },
    total: function () { return totalFor(subtotalOf()); },
    offer: activeOffer,
    address: readAddress,
    setSeasonalOffer: function (offer) { return window.niksSetSeasonalOffer(offer); },
    money: money,
    render: renderPage
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* Switch the promo on/off from anywhere (e.g. a seasonal campaign banner):
     nikSsetSeasonalOffer({ label: 'Festive Glow', percent: 15 });
     nikSsetSeasonalOffer(null); */
  window.niksSetSeasonalOffer = function (offer) {
    SEASONAL_OFFER = (offer && Number(offer.percent) > 0)
      ? { label: offer.label || 'Seasonal offer', percent: Number(offer.percent) }
      : null;
    renderPage();
    renderCheckout();
    return activeOffer();
  };

  window.addEventListener('storage', function (event) {
    if (event.key !== KEY) return;
    paintCount();
    renderPage();
    renderCheckout();
  });
})();
