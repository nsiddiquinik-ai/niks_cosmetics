// NIKS Cosmetics — ratings & reviews on a product page.
//
// Reviews are stored on the backend (Google Sheets "Reviews" tab), so every
// visitor sees the same list, not just whoever posted from their own browser.
(function () {
  'use strict';

  var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  function starString(count) {
    var out = '';
    for (var i = 1; i <= 5; i++) out += i <= count ? '★' : '☆';
    return out;
  }

  function formatDate(value) {
    if (!value) return '';
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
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
    var cachedItems = [];
    var submitBtn = form ? form.querySelector('button[type="submit"]') : null;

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
      var list = cachedItems;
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

    function loadReviews() {
      fetch(API_BASE + '/api/reviews?product=' + encodeURIComponent(product))
        .then(function (res) { return res.json(); })
        .then(function (data) {
          cachedItems = (data && Array.isArray(data.reviews)) ? data.reviews : [];
          render();
        })
        .catch(function () {
          // Leave whatever was already rendered (empty state) if the
          // network request fails; don't block the rest of the page.
        });
    }

    function setBusy(isBusy) {
      if (!submitBtn) return;
      submitBtn.disabled = isBusy;
      submitBtn.textContent = isBusy ? 'Posting…' : (submitBtn.dataset.label || submitBtn.textContent);
      if (!submitBtn.dataset.label && !isBusy) submitBtn.dataset.label = submitBtn.textContent;
    }

    function post() {
      var account = window.niksAccount;
      var user = account && account.user ? account.user() : null;
      if (!user) return;

      var text = String(textEl.value || '').replace(/\s+/g, ' ').trim();

      setBusy(true);
      fetch(API_BASE + '/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: product, email: user.email, name: user.name, rating: rating, text: text })
      })
        .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
        .then(function (result) {
          setBusy(false);
          if (!result.ok) {
            if (errorEl) {
              errorEl.textContent = (result.data && result.data.error) || 'Could not post your review. Please try again.';
              errorEl.hidden = false;
            }
            return;
          }

          textEl.value = '';
          rating = 0;
          paintRating();
          if (errorEl) errorEl.hidden = true;
          cachedItems.unshift(result.data.review);
          render();
          if (window.niksToast) window.niksToast('Thanks! Your review is posted.');
        })
        .catch(function () {
          setBusy(false);
          if (errorEl) {
            errorEl.textContent = 'We could not reach the server. Please check your connection and try again.';
            errorEl.hidden = false;
          }
        });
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
    loadReviews();
  });
})();
