// NIKS Cosmetics — customer accounts (login / sign up).
//
// The account list lives in a Google Sheet that the shop owner sets up on their
// own Google account. Paste that sheet's web app / API URL into ENDPOINT below.
// It must accept POST JSON { action, email, password } and answer with JSON:
//   { action: 'login',  email }           -> { exists: true | false }
//   { action: 'signup', email, password } -> { ok: true } | { ok: false, error: 'exists' }
//
// Until ENDPOINT is set, the same login / sign-up flow runs against this
// browser's localStorage so the screens can be used and tested; the dialog
// shows a note saying the Google Sheet is not connected yet.
(function () {
  'use strict';

  var ENDPOINT = ''; // e.g. 'https://script.google.com/macros/s/AKfy…/exec'

  var USER_KEY = 'niks_account_user';
  var DEMO_KEY = 'niks_account_demo_users';

  function endpoint() {
    return window.NIKS_ACCOUNT_ENDPOINT || ENDPOINT;
  }

  /* ---------- signed-in state ---------- */

  function readUser() {
    try {
      var user = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      return user && user.email ? user : null;
    } catch (e) {
      return null;
    }
  }

  function writeUser(user) {
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch (e) {}
    paintIcon();
    document.dispatchEvent(new CustomEvent('niks:account-change', { detail: user }));
  }

  function isLoggedIn() {
    return !!readUser();
  }

  /* ---------- Google Sheet (or local demo) backend ---------- */

  function demoUsers() {
    try {
      var data = JSON.parse(localStorage.getItem(DEMO_KEY) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      return {};
    }
  }

  function demoRequest(payload) {
    var users = demoUsers();
    if (payload.action === 'login') {
      return { exists: Object.prototype.hasOwnProperty.call(users, payload.email) };
    }
    if (payload.action === 'signup') {
      if (Object.prototype.hasOwnProperty.call(users, payload.email)) return { ok: false, error: 'exists' };
      users[payload.email] = { createdAt: new Date().toISOString() };
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(users)); } catch (e) {}
      return { ok: true };
    }
    return { ok: false, error: 'unknown-action' };
  }

  function request(payload) {
    if (!endpoint()) return Promise.resolve(demoRequest(payload));
    return fetch(endpoint(), {
      method: 'POST',
      /* text/plain keeps this a simple request (no CORS preflight); Apps Script
         accepts it and answers with JSON. */
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) { return res.json(); });
  }

  /* ---------- dialog ---------- */

  var refs = null;

  var VIEWS = ['login', 'signup', 'account'];

  function build() {
    if (refs) return refs;

    var icon = document.createElement('button');
    icon.type = 'button';
    icon.className = 'icon-btn account-icon';
    icon.id = 'account-icon';
    icon.setAttribute('aria-label', 'Account');
    icon.setAttribute('aria-haspopup', 'dialog');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"' +
      ' stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.6 20.4a7.4 7.4 0 0 1 14.8 0"/></svg>';

    var nav = document.querySelector('.nav-actions');
    var cart = nav && nav.querySelector('.cart-icon');
    if (nav) nav.insertBefore(icon, cart || null);

    var dialog = document.createElement('dialog');
    dialog.id = 'account-dialog';
    dialog.className = 'account-dialog';
    dialog.setAttribute('aria-label', 'Account');
    dialog.innerHTML =
      '<button type="button" class="dialog-close" aria-label="Close">\u00D7</button>' +
      '<div class="account-view" data-view="login">' +
        '<div class="account-head">' +
          '<h2>Login</h2>' +
          '<p class="account-sub">Enter your email address to continue.</p>' +
        '</div>' +
        '<form class="account-form" data-form="login" novalidate>' +
          '<div class="account-field">' +
            '<label for="account-login-email">Email</label>' +
            '<input id="account-login-email" name="email" type="email" autocomplete="email" required>' +
          '</div>' +
          '<p class="account-error" data-error="login" hidden></p>' +
          '<button type="submit" class="account-submit" data-submit="login">Login</button>' +
        '</form>' +
        '<p class="account-switch">Not registered? <button type="button" data-goto="signup">Sign up</button></p>' +
      '</div>' +
      '<div class="account-view" data-view="signup" hidden>' +
        '<div class="account-head">' +
          '<h2>Sign up</h2>' +
          '<p class="account-sub">Create your account with an email and a password.</p>' +
        '</div>' +
        '<form class="account-form" data-form="signup" novalidate>' +
          '<div class="account-field">' +
            '<label for="account-signup-email">Email</label>' +
            '<input id="account-signup-email" name="email" type="email" autocomplete="email" required>' +
          '</div>' +
          '<div class="account-field">' +
            '<label for="account-signup-password">Password</label>' +
            '<input id="account-signup-password" name="password" type="password" autocomplete="new-password" minlength="6" required>' +
          '</div>' +
          '<p class="account-error" data-error="signup" hidden></p>' +
          '<button type="submit" class="account-submit" data-submit="signup">Create account</button>' +
        '</form>' +
        '<p class="account-switch">Already registered? <button type="button" data-goto="login">Login</button></p>' +
      '</div>' +
      '<div class="account-view" data-view="account" hidden>' +
        '<div class="account-head">' +
          '<h2>Your account</h2>' +
          '<p class="account-sub">You are signed in.</p>' +
        '</div>' +
        '<p class="account-email" data-email></p>' +
        '<button type="button" class="account-submit" data-logout>Log out</button>' +
      '</div>' +
      '<p class="account-note" data-note hidden>Google Sheet is not connected yet &mdash; accounts are saved in this browser only.</p>';

    document.body.appendChild(dialog);

    refs = {
      icon: icon,
      dialog: dialog,
      close: dialog.querySelector('.dialog-close'),
      note: dialog.querySelector('[data-note]'),
      views: {},
      loginForm: dialog.querySelector('[data-form="login"]'),
      loginEmail: dialog.querySelector('#account-login-email'),
      loginError: dialog.querySelector('[data-error="login"]'),
      loginSubmit: dialog.querySelector('[data-submit="login"]'),
      signupForm: dialog.querySelector('[data-form="signup"]'),
      signupEmail: dialog.querySelector('#account-signup-email'),
      signupPassword: dialog.querySelector('#account-signup-password'),
      signupError: dialog.querySelector('[data-error="signup"]'),
      signupSubmit: dialog.querySelector('[data-submit="signup"]'),
      emailOut: dialog.querySelector('[data-email]'),
      logout: dialog.querySelector('[data-logout]')
    };

    VIEWS.forEach(function (name) {
      refs.views[name] = dialog.querySelector('[data-view="' + name + '"]');
    });
    refs.note.hidden = !!endpoint();

    icon.addEventListener('click', function () { open(); });

    refs.close.addEventListener('click', function () { dialog.close(); });

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });

    Array.prototype.forEach.call(dialog.querySelectorAll('[data-goto]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-goto');
        if (target === 'signup' && refs.loginEmail.value.trim()) {
          refs.signupEmail.value = refs.loginEmail.value.trim();
        }
        if (target === 'login' && refs.signupEmail.value.trim()) {
          refs.loginEmail.value = refs.signupEmail.value.trim();
        }
        show(target);
      });
    });

    refs.loginForm.addEventListener('submit', submitLogin);
    refs.signupForm.addEventListener('submit', submitSignup);
    refs.logout.addEventListener('click', function () {
      writeUser(null);
      show('login');
      toast('You have been logged out.');
    });

    return refs;
  }

  function show(view) {
    build();
    VIEWS.forEach(function (name) { refs.views[name].hidden = name !== view; });
    setError(refs.loginError, '');
    setError(refs.signupError, '');
    if (view === 'account') {
      var user = readUser();
      refs.emailOut.textContent = (user && user.email) || '';
    }
  }

  function setError(el, message) {
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }

  function busy(button, isBusy, label) {
    if (!button) return;
    if (isBusy) {
      button.dataset.label = window.niksI18n ? window.niksI18n.sourceText(button) : button.textContent;
      button.textContent = label;
      button.disabled = true;
    } else {
      button.textContent = button.dataset.label || button.textContent;
      button.disabled = false;
    }
  }

  function emailOf(value) {
    return String(value || '').trim().toLowerCase();
  }

  function validEmail(email) {
    return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email);
  }

  var pending = null;

  function finish(email) {
    writeUser({ email: email, at: new Date().toISOString() });
    show('account');
    var next = pending;
    pending = null;
    if (refs && refs.dialog.open) refs.dialog.close();
    if (next) next();
  }

  function submitLogin(event) {
    event.preventDefault();
    var email = emailOf(refs.loginEmail.value);
    if (!validEmail(email)) {
      setError(refs.loginError, 'Enter a valid email address.');
      return;
    }
    setError(refs.loginError, '');
    busy(refs.loginSubmit, true, 'Checking\u2026');

    request({ action: 'login', email: email })
      .then(function (result) {
        if (result && result.exists) {
          finish(email);
          return;
        }
        /* Not in the sheet: say so and point at the sign-up link below. */
        setError(refs.loginError, 'This email is not registered. Please sign up.');
        refs.signupEmail.value = email;
      })
      .catch(function () {
        setError(refs.loginError, 'We could not reach the account service. Please try again.');
      })
      .then(function () { busy(refs.loginSubmit, false); });
  }

  function submitSignup(event) {
    event.preventDefault();
    var email = emailOf(refs.signupEmail.value);
    var password = String(refs.signupPassword.value || '');
    if (!validEmail(email)) {
      setError(refs.signupError, 'Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError(refs.signupError, 'Choose a password with at least 6 characters.');
      return;
    }
    setError(refs.signupError, '');
    busy(refs.signupSubmit, true, 'Creating\u2026');

    request({ action: 'signup', email: email, password: password })
      .then(function (result) {
        if (result && result.ok) {
          finish(email);
          return;
        }
        setError(refs.signupError, result && result.error === 'exists'
          ? 'This email is already registered. Please log in.'
          : 'We could not create the account. Please try again.');
      })
      .catch(function () {
        setError(refs.signupError, 'We could not reach the account service. Please try again.');
      })
      .then(function () { busy(refs.signupSubmit, false); });
  }

  /* ---------- public API ---------- */

  function open(view, onDone) {
    pending = typeof onDone === 'function' ? onDone : null;
    build();
    var user = readUser();
    if (user) show('account');
    else if (view === 'signup') show('signup');
    else show('login');

    if (!refs.dialog.open) refs.dialog.showModal();
    if (!readUser()) {
      var target = view === 'signup' ? refs.signupEmail : refs.loginEmail;
      setTimeout(function () { if (target) target.focus(); }, 40);
    }
  }

  function requireLogin(done) {
    if (isLoggedIn()) {
      if (typeof done === 'function') done();
      return true;
    }
    open('signup', done);
    return false;
  }

  function paintIcon() {
    if (!refs || !refs.icon) return;
    refs.icon.classList.toggle('is-logged-in', isLoggedIn());
    var user = readUser();
    refs.icon.setAttribute('aria-label', user ? 'Account: ' + user.email : 'Account');
  }

  function toast(message) {
    if (window.niksToast) { window.niksToast(message); return; }
  }

  window.niksAccount = {
    isLoggedIn: isLoggedIn,
    user: readUser,
    open: function (view) { open(view); },
    requireLogin: requireLogin,
    logout: function () { writeUser(null); },
    demo: function () { return !endpoint(); }
  };

  function boot() {
    build();
    paintIcon();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
