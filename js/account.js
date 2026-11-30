// NIKS Cosmetics — customer accounts. Signup needs a password AND a one-time
// email code; login checks the password against the Customers sheet; a
// forgotten password is reset the same way, with a fresh code.
(function () {
  'use strict';

  var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  var USER_KEY = 'niks_account_user';
  var RESEND_COOLDOWN_MS = 30000;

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

  /* ---------- backend calls ---------- */

  function api(path, payload) {
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      })
      .catch(function () {
        return { ok: false, data: { error: 'We could not reach the server. Please check your connection and try again.' } };
      });
  }

  /* ---------- dialog ---------- */

  var refs = null;

  var VIEWS = ['login', 'signup', 'forgot', 'account'];

  var EYE_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">' +
    '<path d="M1.5 12S5 5 12 5s10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_CLOSED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">' +
    '<path d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.24 4.24M9.17 5.3A10.6 10.6 0 0 1 12 5c7 0 10.5 7 10.5 7a13.5 13.5 0 0 1-3.1 4.1M6.1 6.9A13.3 13.3 0 0 0 1.5 12s3.5 7 10.5 7a10.3 10.3 0 0 0 3.1-.47"/></svg>';

  function fieldHtml(id, label, type, extra) {
    return '<div class="account-field">' +
      '<label for="' + id + '">' + label + '</label>' +
      '<input id="' + id + '" type="' + type + '" ' + (extra || '') + '>' +
      '</div>';
  }

  function passwordFieldHtml(id, label, autocomplete, enforceMinLength) {
    var minAttr = enforceMinLength === false ? '' : 'minlength="8" ';
    return '<div class="account-field account-field-password">' +
      '<label for="' + id + '">' + label + '</label>' +
      '<div class="account-password-wrap">' +
        '<input id="' + id + '" type="password" autocomplete="' + (autocomplete || 'new-password') + '" ' + minAttr + 'required>' +
        '<button type="button" class="account-eye-toggle" data-eye-for="' + id + '" aria-label="Show password" aria-pressed="false">' + EYE_OPEN + '</button>' +
      '</div>' +
    '</div>';
  }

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
      '<button type="button" class="dialog-close" aria-label="Close">×</button>' +

      '<div class="account-view" data-view="login">' +
        '<div class="account-head">' +
          '<h2>Login</h2>' +
          '<p class="account-sub">Enter your email and password.</p>' +
        '</div>' +
        '<form class="account-form" data-form="login" novalidate>' +
          fieldHtml('account-login-email', 'Email', 'email', 'autocomplete="email" required') +
          passwordFieldHtml('account-login-password', 'Password', 'current-password', false) +
          '<p class="account-error" data-error="login" hidden></p>' +
          '<button type="submit" class="account-submit" data-submit="login">Login</button>' +
        '</form>' +
        '<p class="account-switch">' +
          '<button type="button" data-goto="forgot">Forgot password?</button>' +
        '</p>' +
        '<p class="account-switch">Not registered? <button type="button" data-goto="signup">Sign up</button></p>' +
      '</div>' +

      '<div class="account-view" data-view="signup" hidden>' +
        '<div class="account-head">' +
          '<h2>Sign up</h2>' +
          '<p class="account-sub">Choose a password, then we will email you a code to verify it is you.</p>' +
        '</div>' +
        '<div data-step-wrap="signup">' +
          '<form class="account-form" data-form="signup" novalidate>' +
            fieldHtml('account-signup-name', 'Name', 'text', 'autocomplete="name" required') +
            fieldHtml('account-signup-email', 'Email', 'email', 'autocomplete="email" required') +
            passwordFieldHtml('account-signup-password', 'Password') +
            '<p class="account-error" data-error="signup" hidden></p>' +
            '<button type="submit" class="account-submit" data-submit="signup">Send code</button>' +
          '</form>' +
          '<div class="account-otp-step" data-otp-step="signup" hidden>' +
            '<p class="account-sub">Enter the 6-digit code we emailed you.</p>' +
            fieldHtml('signup-otp', 'Verification code', 'text', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"') +
            '<p class="account-error" data-error="signup-otp" hidden></p>' +
            '<button type="button" class="account-submit" data-verify="signup">Verify &amp; continue</button>' +
            '<p class="account-switch">' +
              '<button type="button" data-resend="signup">Resend code</button> &middot; ' +
              '<button type="button" data-back="signup">Change details</button>' +
            '</p>' +
          '</div>' +
        '</div>' +
        '<p class="account-switch">Already registered? <button type="button" data-goto="login">Login</button></p>' +
      '</div>' +

      '<div class="account-view" data-view="forgot" hidden>' +
        '<div class="account-head">' +
          '<h2>Reset password</h2>' +
          '<p class="account-sub">We will email you a code to set a new password.</p>' +
        '</div>' +
        '<div data-step-wrap="forgot">' +
          '<form class="account-form" data-form="forgot" novalidate>' +
            fieldHtml('account-forgot-email', 'Email', 'email', 'autocomplete="email" required') +
            '<p class="account-error" data-error="forgot" hidden></p>' +
            '<button type="submit" class="account-submit" data-submit="forgot">Send code</button>' +
          '</form>' +
          '<div class="account-otp-step" data-otp-step="forgot" hidden>' +
            '<p class="account-sub">Enter the code, then your new password.</p>' +
            fieldHtml('forgot-otp', 'Verification code', 'text', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"') +
            passwordFieldHtml('forgot-new-password', 'New password') +
            '<p class="account-error" data-error="forgot-otp" hidden></p>' +
            '<button type="button" class="account-submit" data-verify="forgot">Reset password</button>' +
            '<p class="account-switch">' +
              '<button type="button" data-resend="forgot">Resend code</button> &middot; ' +
              '<button type="button" data-back="forgot">Change email</button>' +
            '</p>' +
          '</div>' +
        '</div>' +
        '<p class="account-switch"><button type="button" data-goto="login">Back to login</button></p>' +
      '</div>' +

      '<div class="account-view" data-view="account" hidden>' +
        '<div class="account-head">' +
          '<h2>Your account</h2>' +
          '<p class="account-sub">You are signed in.</p>' +
        '</div>' +
        '<p class="account-name" data-name></p>' +
        '<p class="account-email" data-email></p>' +
        '<button type="button" class="account-submit" data-logout>Log out</button>' +
      '</div>';

    document.body.appendChild(dialog);

    refs = {
      icon: icon,
      dialog: dialog,
      close: dialog.querySelector('.dialog-close'),
      views: {},
      login: {
        form: dialog.querySelector('[data-form="login"]'),
        email: dialog.querySelector('#account-login-email'),
        password: dialog.querySelector('#account-login-password'),
        error: dialog.querySelector('[data-error="login"]'),
        submit: dialog.querySelector('[data-submit="login"]')
      },
      signup: {
        stepWrap: dialog.querySelector('[data-step-wrap="signup"]'),
        form: dialog.querySelector('[data-form="signup"]'),
        name: dialog.querySelector('#account-signup-name'),
        email: dialog.querySelector('#account-signup-email'),
        password: dialog.querySelector('#account-signup-password'),
        error: dialog.querySelector('[data-error="signup"]'),
        submit: dialog.querySelector('[data-submit="signup"]'),
        otpStep: dialog.querySelector('[data-otp-step="signup"]'),
        otp: dialog.querySelector('#signup-otp'),
        otpError: dialog.querySelector('[data-error="signup-otp"]'),
        verify: dialog.querySelector('[data-verify="signup"]'),
        resend: dialog.querySelector('[data-resend="signup"]'),
        back: dialog.querySelector('[data-back="signup"]')
      },
      forgot: {
        stepWrap: dialog.querySelector('[data-step-wrap="forgot"]'),
        form: dialog.querySelector('[data-form="forgot"]'),
        email: dialog.querySelector('#account-forgot-email'),
        error: dialog.querySelector('[data-error="forgot"]'),
        submit: dialog.querySelector('[data-submit="forgot"]'),
        otpStep: dialog.querySelector('[data-otp-step="forgot"]'),
        otp: dialog.querySelector('#forgot-otp'),
        newPassword: dialog.querySelector('#forgot-new-password'),
        otpError: dialog.querySelector('[data-error="forgot-otp"]'),
        verify: dialog.querySelector('[data-verify="forgot"]'),
        resend: dialog.querySelector('[data-resend="forgot"]'),
        back: dialog.querySelector('[data-back="forgot"]')
      },
      nameOut: dialog.querySelector('[data-name]'),
      emailOut: dialog.querySelector('[data-email]'),
      logout: dialog.querySelector('[data-logout]')
    };

    VIEWS.forEach(function (name) {
      refs.views[name] = dialog.querySelector('[data-view="' + name + '"]');
    });

    icon.addEventListener('click', function () { open(); });
    refs.close.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });

    // Eye toggle: show/hide the password it's paired with, nothing else.
    Array.prototype.forEach.call(dialog.querySelectorAll('.account-eye-toggle'), function (btn) {
      btn.addEventListener('click', function () {
        var input = document.getElementById(btn.getAttribute('data-eye-for'));
        if (!input) return;
        var showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.setAttribute('aria-pressed', String(!showing));
        btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
        btn.innerHTML = showing ? EYE_OPEN : EYE_CLOSED;
      });
    });

    Array.prototype.forEach.call(dialog.querySelectorAll('[data-goto]'), function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-goto');
        var currentEmail = refs.login.email.value.trim() || refs.signup.email.value.trim() || refs.forgot.email.value.trim();
        if (target === 'signup' && currentEmail) refs.signup.email.value = currentEmail;
        if (target === 'login' && currentEmail) refs.login.email.value = currentEmail;
        if (target === 'forgot' && currentEmail) refs.forgot.email.value = currentEmail;
        show(target);
      });
    });

    refs.login.form.addEventListener('submit', function (e) { e.preventDefault(); submitLogin(); });
    refs.signup.form.addEventListener('submit', function (e) { e.preventDefault(); sendSignupOtp(false); });
    refs.signup.verify.addEventListener('click', function () { verifySignupOtp(); });
    refs.signup.resend.addEventListener('click', function () { sendSignupOtp(true); });
    refs.signup.back.addEventListener('click', function () { showStepOne('signup'); });

    refs.forgot.form.addEventListener('submit', function (e) { e.preventDefault(); sendForgotOtp(false); });
    refs.forgot.verify.addEventListener('click', function () { verifyForgotOtp(); });
    refs.forgot.resend.addEventListener('click', function () { sendForgotOtp(true); });
    refs.forgot.back.addEventListener('click', function () { showStepOne('forgot'); });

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
    if (view === 'login') setError(refs.login.error, '');
    if (view === 'signup') showStepOne('signup');
    if (view === 'forgot') showStepOne('forgot');
    if (view === 'account') {
      var user = readUser();
      refs.nameOut.textContent = (user && user.name) || '';
      refs.emailOut.textContent = (user && user.email) || '';
    }
  }

  // Shared two-step pattern for both signup and forgot-password: a details
  // form (step 1) and an OTP step (step 2) swapped inside the same view.
  function showStepOne(kind) {
    var r = refs[kind];
    r.form.hidden = false;
    r.otpStep.hidden = true;
    setError(r.error, '');
    setError(r.otpError, '');
  }

  function showStepTwo(kind) {
    var r = refs[kind];
    r.form.hidden = true;
    r.otpStep.hidden = false;
    r.otp.value = '';
    setError(r.otpError, '');
    setTimeout(function () { r.otp.focus(); }, 40);
  }

  function setError(el, message) {
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }

  function busy(button, isBusy, label) {
    if (!button) return;
    if (isBusy) {
      button.dataset.label = button.textContent;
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
  var lastSentAt = { signup: 0, forgot: 0 };

  function finish(email, name) {
    writeUser({ email: email, name: name || '', at: new Date().toISOString() });
    show('account');
    var next = pending;
    pending = null;
    if (refs && refs.dialog.open) refs.dialog.close();
    toast('Welcome' + (name ? ', ' + name : '') + '!');
    if (next) next();
  }

  function submitLogin() {
    var r = refs.login;
    var email = emailOf(r.email.value);
    var password = String(r.password.value || '');
    if (!validEmail(email)) {
      setError(r.error, 'Enter a valid email address.');
      return;
    }
    if (!password) {
      setError(r.error, 'Enter your password.');
      return;
    }
    setError(r.error, '');
    busy(r.submit, true, 'Checking…');

    api('/api/customers/login', { email: email, password: password }).then(function (result) {
      busy(r.submit, false);
      if (result.ok && result.data && result.data.success) {
        finish(result.data.email, result.data.name);
        return;
      }
      var err = result.data || {};
      if (err.error === 'not-registered') {
        setError(r.error, err.message);
        refs.signup.email.value = email;
        show('signup');
        return;
      }
      setError(r.error, err.error || 'Something went wrong. Please try again.');
    });
  }

  function sendSignupOtp(isResend) {
    var r = refs.signup;
    var email = emailOf(r.email.value);
    var name = String(r.name.value || '').trim();
    var password = String(r.password.value || '');

    if (!validEmail(email)) { setError(r.error, 'Enter a valid email address.'); showStepOne('signup'); return; }
    if (!name) { setError(r.error, 'Enter your name.'); return; }
    if (password.length < 8) { setError(r.error, 'Choose a password with at least 8 characters.'); return; }

    if (isResend) {
      if (Date.now() - lastSentAt.signup < RESEND_COOLDOWN_MS) {
        setError(r.otpError, 'Please wait a few seconds before requesting another code.');
        return;
      }
      busy(r.resend, true, 'Sending…');
    } else {
      setError(r.error, '');
      busy(r.submit, true, 'Sending…');
    }

    api('/api/customers/send-otp', { email: email, name: name, password: password }).then(function (result) {
      if (isResend) busy(r.resend, false); else busy(r.submit, false);

      if (result.ok) {
        lastSentAt.signup = Date.now();
        showStepTwo('signup');
        if (isResend) toast('A new code has been sent.');
        return;
      }

      var err = result.data || {};
      if (err.error === 'already-registered') {
        setError(r.error, err.message);
        refs.login.email.value = email;
        show('login');
        return;
      }
      var target = isResend ? r.otpError : r.error;
      setError(target, err.error || 'Something went wrong. Please try again.');
    });
  }

  function verifySignupOtp() {
    var r = refs.signup;
    var email = emailOf(r.email.value);
    var otp = String(r.otp.value || '').trim();

    if (otp.length !== 6) {
      setError(r.otpError, 'Enter the 6-digit code.');
      return;
    }

    setError(r.otpError, '');
    busy(r.verify, true, 'Verifying…');

    api('/api/customers/verify-otp', { email: email, otp: otp }).then(function (result) {
      busy(r.verify, false);
      if (result.ok && result.data && result.data.success) {
        finish(result.data.email, result.data.name);
        return;
      }
      setError(r.otpError, (result.data && result.data.error) || 'Something went wrong. Please try again.');
    });
  }

  function sendForgotOtp(isResend) {
    var r = refs.forgot;
    var email = emailOf(r.email.value);

    if (!validEmail(email)) { setError(r.error, 'Enter a valid email address.'); showStepOne('forgot'); return; }

    if (isResend) {
      if (Date.now() - lastSentAt.forgot < RESEND_COOLDOWN_MS) {
        setError(r.otpError, 'Please wait a few seconds before requesting another code.');
        return;
      }
      busy(r.resend, true, 'Sending…');
    } else {
      setError(r.error, '');
      busy(r.submit, true, 'Sending…');
    }

    api('/api/customers/forgot-password', { email: email }).then(function (result) {
      if (isResend) busy(r.resend, false); else busy(r.submit, false);

      if (result.ok) {
        lastSentAt.forgot = Date.now();
        showStepTwo('forgot');
        if (isResend) toast('A new code has been sent.');
        return;
      }

      var err = result.data || {};
      if (err.error === 'not-registered') {
        setError(r.error, err.message);
        refs.signup.email.value = email;
        show('signup');
        return;
      }
      var target = isResend ? r.otpError : r.error;
      setError(target, err.error || 'Something went wrong. Please try again.');
    });
  }

  function verifyForgotOtp() {
    var r = refs.forgot;
    var email = emailOf(r.email.value);
    var otp = String(r.otp.value || '').trim();
    var newPassword = String(r.newPassword.value || '');

    if (otp.length !== 6) {
      setError(r.otpError, 'Enter the 6-digit code.');
      return;
    }
    if (newPassword.length < 8) {
      setError(r.otpError, 'Choose a password with at least 8 characters.');
      return;
    }

    setError(r.otpError, '');
    busy(r.verify, true, 'Resetting…');

    api('/api/customers/reset-password', { email: email, otp: otp, newPassword: newPassword }).then(function (result) {
      busy(r.verify, false);
      if (result.ok && result.data && result.data.success) {
        refs.login.email.value = email;
        refs.login.password.value = '';
        show('login');
        toast('Password reset. Please login with your new password.');
        return;
      }
      setError(r.otpError, (result.data && result.data.error) || 'Something went wrong. Please try again.');
    });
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
      var target = view === 'signup' ? refs.signup.email : refs.login.email;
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
    logout: function () { writeUser(null); }
  };

  function boot() {
    build();
    paintIcon();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
