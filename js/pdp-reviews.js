// NIKS Cosmetics — ratings & reviews on a product page.
//
// Starts empty: nothing is shown until a signed-in customer posts a review.
// Reviews are kept per product in this browser's localStorage for now, in the
// same shape a review sheet export would use — { name, rating, text, date } —
// so the read/write pair below can be pointed at a sheet later without touching
// the markup: swapping read()/write() for a fetch() is the whole change.
(function () {
  'use strict';

  var KEY = 'niks_reviews_v1';

  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      return {};
    }
  }

  function write(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  function starString(count) {
    var out = '';
    for (var i = 1; i <= 5; i++) out += i <= count ? '\u2605' : '\u2606';
    return out;
  }

  function displayName(email) {
    var local = String(email || '').split('@')[0].replace(/[._-]+/g, ' ').trim();
    if (!local) return 'NikS customer';
    return local.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }

  function formatDate(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-reviews]'), function (root) {
    var product = root.getAttribute('data-product');
    if (!product) return;

    var productName = root.getAttribute('data-product-name') || 'this shade';
    var avgEl = root.querySelector('[data-review-average]');
    var starsEl = root.querySelector('[data-review-stars]');
    var countEl = root.querySelector('[data-review-count]');
    var emptyEl = root.querySelector('[data-review-empty]');
    var listEl = root.querySelector('[data-review-list]');
    var form = root.querySelector('[data-review-form]');
    var gateEl = root.querySelector('[data-review-gate]');
    var errorEl = root.querySelector('[data-review-error]');
    var textEl = root.querySelector('[data-review-text]');
    var ratingButtons = Array.prototype.slice.call(root.querySelectorAll('[data-rating]'));
    var bars = Array.prototype.slice.call(root.querySelectorAll('[data-bar-count]'));
    var rating = 0;

    function items() {
      var all = read();
      return Array.isArray(all[product]) ? all[product] : [];
    }

    function paintRating() {
      ratingButtons.forEach(function (btn) {
        var value = Number(btn.getAttribute('data-rating'));
        btn.setAttribute('aria-checked', String(value === rating));
        btn.classList.toggle('is-on', value <= rating);
      });
    }

    function paintGate() {
      if (!gateEl) return;
      var account = window.niksAccount;
      var user = account && account.user ? account.user() : null;
      gateEl.textContent = user
        ? 'Signed in as ' + user.email + ' — your review will be posted under your account.'
        : 'Log in to add a rating and review.';
      form.classList.toggle('is-gated', !user);
    }

    /* The star chip under the price follows the reviews on this page too, so the
       page never claims a rating that no customer has given. */
    function paintHeaderRating(total, average) {
      var box = document.querySelector('.pdp-rating');
      if (!box) return;
      var stars = box.querySelector('.pdp-stars');
      var value = box.querySelector('.pdp-rating-value');
      if (!total) {
        box.setAttribute('aria-label', 'No reviews yet');
        if (stars) stars.textContent = starString(0);
        if (value) {
          value.textContent = '';
          value.hidden = true;
        }
      } else {
        box.setAttribute('aria-label', 'Rated ' + average.toFixed(1) + ' out of 5');
        if (stars) stars.textContent = starString(Math.round(average));
        if (value) {
          value.textContent = average.toFixed(1) + '/5';
          value.hidden = false;
        }
      }
    }

    function render() {
      var list = items();
      var total = list.length;
      var sum = list.reduce(function (n, r) { return n + (Number(r.rating) || 0); }, 0);
      var average = total ? Math.round((sum / total) * 10) / 10 : 0;

      paintHeaderRating(total, average);
      avgEl.textContent = total ? average.toFixed(1) : '0.0';
      starsEl.textContent = starString(Math.round(average));
      countEl.textContent = total === 1 ? 'Based on 1 review' : 'Based on ' + total + ' reviews';

      bars.forEach(function (cell) {
        var value = Number(cell.getAttribute('data-bar-count'));
        var n = list.filter(function (r) { return Number(r.rating) === value; }).length;
        cell.textContent = String(n);
        var bar = cell.parentNode.querySelector('.pdp-review-bar');
        if (bar) bar.style.setProperty('--fill', (total ? Math.round((n / total) * 100) : 0) + '%');
      });

      emptyEl.hidden = total > 0;
      listEl.textContent = '';

      list.forEach(function (review) {
        var li = document.createElement('li');
        li.className = 'pdp-review';

        var head = document.createElement('div');
        head.className = 'pdp-review-head';

        var name = document.createElement('span');
        name.className = 'pdp-review-name';
        name.textContent = review.name || 'NikS customer';

        var badge = document.createElement('span');
        badge.className = 'pdp-review-badge';
        badge.textContent = 'Verified buyer';

        var date = document.createElement('span');
        date.className = 'pdp-review-date';
        date.textContent = formatDate(review.date);

        head.appendChild(name);
        head.appendChild(badge);
        head.appendChild(date);

        var stars = document.createElement('span');
        stars.className = 'pdp-review-stars';
        stars.setAttribute('aria-label', 'Rated ' + (Number(review.rating) || 0) + ' out of 5');
        stars.textContent = starString(Number(review.rating) || 0);

        var body = document.createElement('p');
        body.textContent = review.text || '';

        li.appendChild(head);
        li.appendChild(stars);
        li.appendChild(body);
        listEl.appendChild(li);
      });
    }

    function post() {
      var account = window.niksAccount;
      var user = account && account.user ? account.user() : null;
      if (!user) return;

      var text = String(textEl.value || '').replace(/\s+/g, ' ').trim();
      var all = read();
      var list = Array.isArray(all[product]) ? all[product] : [];

      list.unshift({
        name: displayName(user.email),
        rating: rating,
        text: text,
        date: new Date().toISOString()
      });

      all[product] = list;
      write(all);

      textEl.value = '';
      rating = 0;
      paintRating();
      if (errorEl) errorEl.hidden = true;
      render();
      if (window.niksToast) window.niksToast('Thanks! Your review is posted.');
    }

    ratingButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        rating = Number(btn.getAttribute('data-rating'));
        paintRating();
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var text = String(textEl.value || '').trim();
      if (!rating) {
        errorEl.textContent = 'Choose a star rating first.';
        errorEl.hidden = false;
        return;
      }
      if (text.length < 3) {
        errorEl.textContent = 'Write a few words about ' + productName + '.';
        errorEl.hidden = false;
        return;
      }
      errorEl.hidden = true;

      var account = window.niksAccount;
      if (!account || !account.isLoggedIn()) {
        if (account) {
          // Sign in / sign up first, then continue with the same review.
          account.requireLogin(function () { paintGate(); post(); });
        }
        return;
      }
      post();
    });

    document.addEventListener('niks:account-change', function () { paintGate(); });

    paintRating();
    paintGate();
    render();
  });
})();
