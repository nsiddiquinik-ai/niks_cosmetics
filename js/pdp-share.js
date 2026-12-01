// NIKS Cosmetics — "Share" button on the product page.
//
// It is injected by this script instead of being written into every product
// page, so a product added later from the admin dashboard (which opens
// products/product.html?slug=...) gets the same button automatically, exactly
// like the star row and the "Inclusive of all taxes" line — which is also
// why it sits right where those do: directly under the price, above the
// tax note / rating / shipping note group.
(function () {
  'use strict';

  var col = document.querySelector('.product-detail .pdp-info-col');
  if (!col || col.querySelector('.pdp-share')) return;

  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2">' +
    '<path d="M9.2 10.6 14.8 6.6M9.2 13.4 14.8 17.4" stroke-linecap="butt"/>' +
    '<circle cx="6.2" cy="12" r="3.3"/>' +
    '<circle cx="17.8" cy="5.4" r="3.3"/>' +
    '<circle cx="17.8" cy="18.6" r="3.3"/>' +
    '</svg>';

  var wrap = document.createElement('div');
  wrap.className = 'pdp-share';
  wrap.innerHTML =
    '<button type="button" class="pdp-share-btn" aria-label="Share this product" title="Share this product">' + ICON + '</button>' +
    '<span class="pdp-share-note" role="status" aria-live="polite"></span>';

  var price = col.querySelector('.shade-price');
  if (price && price.nextSibling) col.insertBefore(wrap, price.nextSibling);
  else if (price) col.appendChild(wrap);
  else col.insertBefore(wrap, col.firstChild);

  var btn = wrap.querySelector('.pdp-share-btn');
  var note = wrap.querySelector('.pdp-share-note');
  var noteTimer;
  note.setAttribute('aria-live', 'polite');

  function say(message) {
    note.textContent = message;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { note.textContent = ''; }, 2600);
  }

  function productName() {
    var h1 = document.querySelector('.pdp-info-col h1');
    var name = h1 ? h1.textContent.trim() : '';
    return name && name.toLowerCase() !== 'our product' ? name : 'NikS Cosmetics';
  }

  function shareUrl() {
    return location.origin + location.pathname + location.search;
  }

  function copyFallback(text) {
    var field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '-1000px';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(field);
    return ok;
  }

  btn.addEventListener('click', function () {
    var name = productName();
    var url = shareUrl();
    var data = {
      title: name + ' — NikS Cosmetics',
      text: 'Take a look at ' + name + ' from NikS Cosmetics.',
      url: url
    };

    if (navigator.share) {
      navigator.share(data).catch(function () { /* the customer dismissed the sheet */ });
      return;
    }

    var done = function (ok) {
      if (ok) {
        say('Link copied!');
        if (window.niksToast) window.niksToast('Product link copied.');
      } else {
        say('Copy this link: ' + url);
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(copyFallback(url)); });
    } else {
      done(copyFallback(url));
    }
  });
})();
