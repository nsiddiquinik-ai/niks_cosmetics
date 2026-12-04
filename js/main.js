// NIKS Cosmetics — shared site behaviour

document.addEventListener('DOMContentLoaded', () => {

  /* Show the welcome / first-order offer dialog once per browser session. */
  const welcomeDialog = document.getElementById('welcome-dialog');
  if (welcomeDialog) {
    try {
      if (!sessionStorage.getItem('niks_welcome_seen')) {
        setTimeout(() => {
          welcomeDialog.showModal();
          sessionStorage.setItem('niks_welcome_seen', '1');
        }, 900);
      }
    } catch (e) {
      setTimeout(() => welcomeDialog.showModal(), 900);
    }

    /* Keep the popup's percentage in sync with the real offer: a live
       seasonal offer's own percentage if one is running right now,
       otherwise the first-order discount set in admin (Offer line panel) -
       the same numbers checkout itself actually uses, so this popup can
       never show a stale percentage again. */
    const welcomeApiBase = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
      ? 'http://localhost:5000'
      : 'https://niks-cosmetics.onrender.com';

    function fetchWelcomeJson(url, timeoutMs) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      return fetch(url, { cache: 'no-store', signal: ctrl.signal })
        .then(res => (res.ok ? res.json() : Promise.reject(new Error('bad status'))))
        .finally(() => clearTimeout(timer));
    }

    function todayStr() {
      const now = new Date();
      return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    function applyWelcomeOffer(label, percent) {
      if (!(percent > 0)) return;
      const badge = welcomeDialog.querySelector('.welcome-offer-badge');
      if (badge) badge.innerHTML = percent + '%<br>OFF';
      const sub = welcomeDialog.querySelector('.welcome-sub');
      if (sub) sub.textContent = label + ' - ' + percent + '% off';
    }

    Promise.all([
      fetchWelcomeJson(welcomeApiBase + '/api/seasonal', 2500).catch(() => null),
      fetchWelcomeJson(welcomeApiBase + '/api/settings', 2500).catch(() => ({})),
    ]).then(([seasonal, settings]) => {
      const date = todayStr();
      const seasonalPercent = Number(String((seasonal && seasonal.percentage) || '').replace(/[^0-9.]/g, '')) || 0;
      const seasonalActive = seasonalPercent > 0
        && (!seasonal.from || date >= seasonal.from)
        && (!seasonal.to || date <= seasonal.to);
      if (seasonalActive) {
        applyWelcomeOffer(seasonal.title || 'Seasonal offer', seasonalPercent);
      } else {
        const firstOrderPercent = Number(settings && settings.first_order_percent);
        if (isFinite(firstOrderPercent) && firstOrderPercent >= 0) applyWelcomeOffer('First order', firstOrderPercent);
      }
    }).catch(() => { /* keep the built-in 10% shown in the HTML */ });
  }

  /* Animate the liquid geometry independently of the product. */
  const stage = document.querySelector('.campaign-stage');
  if (stage) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const back = stage.querySelectorAll('.back-wave');
    const front = stage.querySelectorAll('.front-wave');
    let frame;
    let visible = true;
    const draw = time => {
      const t = time / 1000;
      const wave = Math.sin(t * 1.05);
      const flow = Math.cos(t * .8);
      const joint = 535 + wave * 24;
      const backPath = `M 105,${joint} C ${-30 + flow * 24},${420 + wave * 35} ${560 + wave * 22},${380 + flow * 40} ${495 + flow * 18},${230 + wave * 22} C 470,${165 + flow * 28} 405,${170 + wave * 15} 365,190`;
      const frontPath = `M 105,${joint} C ${165 + flow * 30},${600 + wave * 32} 460,${600 - flow * 28} ${505 + flow * 12},${475 + wave * 32} C 530,${420 + flow * 20} 485,${405 + wave * 30} 455,${415 + wave * 16}`;
      back.forEach(path => path.setAttribute('d', backPath));
      front.forEach(path => path.setAttribute('d', frontPath));
      frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!reducedMotion.matches && !document.hidden && visible) frame = requestAnimationFrame(draw);
    };
    reducedMotion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(stage);
    sync();
  }

  /* Mobile nav toggle */
  const menuToggle = document.querySelector('.menu-toggle');
  const mainNav = document.querySelector('.main-nav');
  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      mainNav.classList.toggle('open');
    });
    mainNav.querySelectorAll('a').forEach(a =>
      a.addEventListener('click', () => mainNav.classList.remove('open'))
    );
  }

  /* Toast */
  let toastTimer;
  function showToast(msg) {
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  window.niksToast = showToast;

  /* Product filter bar (scoped to its own section, so Shop filters
     never hide the Home bestsellers grid on the merged single page) */
  document.querySelectorAll('.filter-bar').forEach(bar => {
    const scope = bar.closest('section') || document;
    const btns = bar.querySelectorAll('.filter-btn');
    const cards = scope.querySelectorAll('[data-category]');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const cat = btn.dataset.filter;
        cards.forEach(card => {
          const show = cat === 'all' || card.dataset.category === cat;
          card.style.display = show ? '' : 'none';
        });
      });
    });
  });

  /* Scroll-spy: highlight the nav link for the section in view */
  const navLinks = document.querySelectorAll('.main-nav .nav-link');
  const navSections = ['home', 'shop', 'ingredients', 'about', 'contact']
    .map(id => document.getElementById(id))
    .filter(Boolean);
  if (navLinks.length && navSections.length) {
    const header = document.querySelector('.site-header');
    const updateActiveSection = () => {
      // Use section starts: Home wraps other sections, so intersections overlap.
      const marker = (header ? header.getBoundingClientRect().bottom : 0) + 8;
      let current = navSections[0];
      navSections.forEach(section => {
        if (section.getBoundingClientRect().top <= marker) current = section;
      });
      navLinks.forEach(link => {
        const active = link.getAttribute('href') === `#${current.id}`;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    let pending = false;
    const scheduleUpdate = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        updateActiveSection();
      });
    };
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('hashchange', scheduleUpdate);
    window.addEventListener('load', scheduleUpdate);
    updateActiveSection();
  }

  /* Testimonial slider */
  const slides = document.querySelectorAll('.testi-slide');
  const dotsWrap = document.querySelector('.testi-dots');
  if (slides.length && dotsWrap) {
    let current = 0;
    slides.forEach((s, i) => {
      const dot = document.createElement('button');
      if (i === 0) dot.classList.add('active');
      dot.addEventListener('click', () => goTo(i));
      dotsWrap.appendChild(dot);
    });
    const dots = dotsWrap.querySelectorAll('button');
    function goTo(i) {
      slides[current].classList.remove('active');
      dots[current].classList.remove('active');
      current = i;
      slides[current].classList.add('active');
      dots[current].classList.add('active');
    }
    setInterval(() => goTo((current + 1) % slides.length), 5000);
  }

  /* FAQ accordion */
  document.querySelectorAll('.faq-q').forEach(q => {
    q.addEventListener('click', () => {
      const item = q.closest('.faq-item');
      const wasOpen = item.classList.contains('open');
      item.parentElement.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
      if (!wasOpen) item.classList.add('open');
    });
  });

  /* Newsletter + contact form (static, no backend — demo confirmation only) */
  document.querySelectorAll('.cta-form, .contact-form').forEach(form => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      showToast('Thank you! We’ll be in touch soon.');
      form.reset();
    });
  });

  /* Footer year */
  document.querySelectorAll('.year').forEach(el => el.textContent = new Date().getFullYear());
});
