// NIKS site search: one search box in the header of every page.
// The product list is read from the site itself (the shade cards in index.html),
// so any product added to the grid is searchable with no code change here.
(function () {
  var inProductsFolder = /\/products\//.test(location.pathname);
  var root = inProductsFolder ? '../' : '';

  // Page sections that are not products.
  var PAGES = [
    { name: 'Shop all shades', type: 'Collection', price: '', url: root + 'index.html#shop', keys: 'shop order collection all shades products lip tint gloss balm' },
    { name: 'Ingredients', type: 'Page section', price: '', url: root + 'index.html#ingredients', keys: 'ingredients shea butter vitamin e hyaluronic niacinamide natural' },
    { name: 'About NikS Cosmetics', type: 'Page section', price: '', url: root + 'index.html#about', keys: 'about brand story handmade story' },
    { name: 'Contact & orders', type: 'Page section', price: '', url: root + 'index.html#contact', keys: 'contact email whatsapp support help order enquiry' },
    { name: 'Free shipping above ₹999', type: 'Shipping', price: '', url: root + 'products/frose.html', keys: 'shipping delivery free shipping charges 999' }
  ];

  // Used only if the shade cards can't be read (e.g. the page is opened as a
  // local file, where fetch is blocked).
  var FALLBACK_PRODUCTS = [
    ['Hello Pink', 'Lip, cheek & eye tint', '₹249', 'products/hello-pink.html', 'pink tint lip cheek eye balm berry'],
    ['Bride-to-be', 'Lip, cheek & eye tint', '₹249', 'products/bride-to-be.html', 'red tint lip cheek eye balm bridal maroon'],
    ['Sunsettt', 'Lip, cheek & eye tint', '₹249', 'products/sunsettt.html', 'orange tint lip cheek eye balm peach coral'],
    ['Candid Bliss', 'Lip, cheek & eye tint', '₹249', 'products/candid-bliss.html', 'brown tint lip cheek eye balm nude earthy'],
    ['Hot Girl', 'Lip, cheek & eye tint', '₹249', 'products/hot-girl.html', 'red tint lip cheek eye balm bold'],
    ['Orchids', 'Lip, cheek & eye tint', '₹249', 'products/orchids.html', 'purple tint lip cheek eye balm mauve berry'],
    ['Miss Bride', 'Lip, cheek & eye tint', '₹249', 'products/miss-bride.html', 'red tint lip cheek eye balm bridal deep'],
    ['Rosé', 'Lip gloss', '₹149', 'products/rose.html', 'gloss lip rose pink shine glossy'],
    ['Frosé', 'Lip gloss', '₹149', 'products/frose.html', 'gloss lip pink shine glossy'],
    ['Hué', 'Lip gloss', '₹149', 'products/hue.html', 'gloss lip tint shine glossy'],
    ['Café', 'Lip gloss', '₹149', 'products/cafe.html', 'gloss lip nude brown shine glossy'],
    ['Créamicle', 'Lip gloss', '₹149', 'products/creamicle.html', 'gloss lip nude cream shine glossy'],
    ['Glush', 'Lip gloss', '₹149', 'products/glush.html', 'gloss lip red berry shine glossy']
  ].map(function (p) {
    return { name: p[0], type: p[1], price: p[2], url: root + p[3], keys: p[4] };
  });

  var products = FALLBACK_PRODUCTS.slice();

  function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }

  // Turn one <article class="shade-card"> into a search entry.
  function entryFromCard(card) {
    var link = card.querySelector('[data-product-href]');
    var href = link ? link.getAttribute('data-product-href') : '';
    if (!href) {
      var anchor = card.querySelector('a[href*="products/"]');
      href = anchor ? anchor.getAttribute('href') : '';
    }
    if (!href) return null;
    var nameEl = card.querySelector('h3');
    var typeEl = card.querySelector('.shade-type');
    var name = (window.niksI18n && nameEl ? window.niksI18n.sourceText(nameEl) : '') || text(nameEl);
    if (!name) return null;
    var type = (window.niksI18n && typeEl ? window.niksI18n.sourceText(typeEl) : '') || text(typeEl);
    var price = text(card.querySelector('.shade-price'));
    var alts = [];
    card.querySelectorAll('img[alt]').forEach(function (img) { alts.push(img.alt); });
    return {
      name: name,
      type: type || 'Lip product',
      price: price,
      url: root + href.replace(/^\.?\//, ''),
      keys: (name + ' ' + type + ' ' + price + ' ' + alts.join(' ') + ' lip tint gloss balm shade').toLowerCase()
    };
  }

  function readCards(doc) {
    return Array.prototype.slice.call(doc.querySelectorAll('.shade-card'))
      .map(entryFromCard).filter(Boolean);
  }

  function useProductsFrom(doc) {
    var found = readCards(doc);
    if (found.length) {
      products = found;
      if (input.value) filter();
    }
  }

  var navActions = document.querySelector('.nav-actions');
  if (!navActions) return;

  var wrap = document.createElement('div');
  wrap.className = 'search-wrap';
  wrap.innerHTML =
    '<button type="button" class="icon-btn search-toggle" aria-label="Search products" aria-expanded="false" aria-controls="site-search-panel">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.3" y1="16.3" x2="21" y2="21"/></svg>' +
    '</button>' +
    '<div class="search-panel" id="site-search-panel" hidden>' +
      '<div class="search-field">' +
        '<svg class="search-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.3" y1="16.3" x2="21" y2="21"/></svg>' +
        '<input class="search-input" type="search" placeholder="Search shades, lip tints, glosses…" aria-label="Search products and pages" autocomplete="off">' +
      '</div>' +
      '<div class="search-results" role="listbox" aria-label="Search results" hidden></div>' +
    '</div>';

  var picker = navActions.querySelector('.language-picker');
  navActions.insertBefore(wrap, picker || navActions.firstChild);

  var toggle = wrap.querySelector('.search-toggle');
  var panel = wrap.querySelector('.search-panel');
  var input = wrap.querySelector('.search-input');
  var results = wrap.querySelector('.search-results');

  function open() {
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    input.focus();
    if (input.value) filter();
  }
  function close() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  function matches(query) {
    var q = query.trim().toLowerCase();
    if (!q) return [];
    var terms = q.split(/\s+/);
    var all = products.concat(PAGES);
    return all.map(function (item) {
      var haystack = (item.name + ' ' + item.type + ' ' + item.keys).toLowerCase();
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var term = terms[i];
        if (item.name.toLowerCase().indexOf(term) === 0) score += 6;
        else if (item.name.toLowerCase().indexOf(term) !== -1) score += 4;
        else if (item.type.toLowerCase().indexOf(term) !== -1) score += 2;
        else if (haystack.indexOf(term) !== -1) score += 1;
        else return null;
      }
      return { item: item, score: score };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).map(function (r) { return r.item; });
  }

  function filter() {
    var found = matches(input.value);
    results.innerHTML = '';
    if (!input.value.trim()) {
      results.hidden = true;
      return;
    }
    if (!found.length) {
      results.hidden = false;
      results.innerHTML = '<p class="search-empty">No matches for “' + input.value.trim().replace(/[<>&]/g, '') + '”. Try “tint”, “gloss” or a shade name.</p>';
      return;
    }
    results.hidden = false;
    found.slice(0, 8).forEach(function (item) {
      var a = document.createElement('a');
      a.className = 'search-result';
      a.href = item.url;
      a.setAttribute('role', 'option');
      a.innerHTML = '<span class="search-result-name">' + item.name + '</span>' +
                    '<span class="search-result-meta">' +
                    '<span class="search-result-type">' + item.type + '</span>' +
                    (item.price ? ' <span class="search-result-sep">·</span> <span class="search-result-price">' + item.price + '</span>' : '') +
                    '</span>';
      results.appendChild(a);
    });
  }

  toggle.addEventListener('click', function () {
    if (panel.hidden) open(); else close();
  });
  input.addEventListener('input', filter);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var first = results.querySelector('.search-result');
      if (first) location.href = first.href;
    }
  });
  document.addEventListener('click', function (e) {
    if (!wrap.contains(e.target)) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) { close(); toggle.focus(); }
  });

  // Keep the index in sync with whatever is actually in the shade grid.
  if (document.querySelector('.shade-card')) {
    useProductsFrom(document);
  } else {
    fetch(root + 'index.html')
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html) return;
        useProductsFrom(new DOMParser().parseFromString(html, 'text/html'));
      })
      .catch(function () {});
  }
})();
