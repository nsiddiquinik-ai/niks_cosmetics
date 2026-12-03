// Subtle full-site festive effect, switched on/off from the admin panel
// ("Festive site effect"). Reads the shared /api/settings store — the same
// source every other admin-edited bit of site content uses — so no
// redeploy is needed to turn it on, change it, or turn it off.
(function () {
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  const EFFECTS = ['snow', 'crackers', 'confetti', 'hearts', 'colors', 'stars', 'petals'];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function start(effect) {
    if (!EFFECTS.includes(effect)) return;
    if (document.getElementById('niks-seasonal-fx')) return; // already running

    const canvas = document.createElement('canvas');
    canvas.id = 'niks-seasonal-fx';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let width, height, dpr;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    let raf = null;
    let running = true;
    document.addEventListener('visibilitychange', () => {
      running = document.visibilityState === 'visible';
      if (running && !raf) raf = requestAnimationFrame(loop);
    });

    const isSmall = () => window.innerWidth < 640;

    // ---------------------------------------------------------------
    // Falling-particle effects share one engine: snow, confetti, petals.
    // Each only differs in shape, colour and a little bit of motion.
    // ---------------------------------------------------------------
    function makeFalling(count, build) {
      const items = [];
      for (let i = 0; i < count; i++) items.push(build());
      return items;
    }

    function drawFalling(items, draw) {
      ctx.clearRect(0, 0, width, height);
      items.forEach((p) => {
        p.y += p.speed;
        p.drift += p.driftSpeed;
        p.x += Math.sin(p.drift) * p.sway;
        p.rotation = (p.rotation || 0) + (p.spin || 0);
        if (p.y > height + 8) { p.y = -8; p.x = Math.random() * width; }
        if (p.x > width + 8) p.x = -8;
        if (p.x < -8) p.x = width + 8;
        draw(p);
      });
      ctx.globalAlpha = 1;
    }

    // ---- Snow (Christmas): soft white drifting circles. ----
    function snowParticles() {
      return makeFalling(isSmall() ? 18 : 32, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.2 + Math.random() * 2.2,
        speed: 0.25 + Math.random() * 0.5,
        drift: Math.random() * Math.PI * 2,
        driftSpeed: 0.002 + Math.random() * 0.004,
        sway: 0.3,
        opacity: 0.25 + Math.random() * 0.35,
      }));
    }
    function drawSnow(items) {
      drawFalling(items, (p) => {
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // ---- Confetti (New Year): small colourful spinning rectangles. ----
    const CONFETTI_COLORS = ['#ffd27a', '#ff9f6e', '#ff7ab0', '#8fd3ff', '#c3f7a0'];
    function confettiParticles() {
      return makeFalling(isSmall() ? 16 : 26, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 2.5 + Math.random() * 2.5,
        speed: 0.4 + Math.random() * 0.6,
        drift: Math.random() * Math.PI * 2,
        driftSpeed: 0.003 + Math.random() * 0.004,
        sway: 0.5,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.04,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        opacity: 0.3 + Math.random() * 0.3,
      }));
    }
    function drawConfetti(items) {
      drawFalling(items, (p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });
    }

    // ---- Petals (Onam / Pongal / Spring): soft pink drifting ellipses. ----
    const PETAL_COLORS = ['#f7b6cf', '#f8d6e3', '#ffffff', '#f2a7c3'];
    function petalParticles() {
      return makeFalling(isSmall() ? 14 : 22, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 3 + Math.random() * 3,
        speed: 0.2 + Math.random() * 0.35,
        drift: Math.random() * Math.PI * 2,
        driftSpeed: 0.002 + Math.random() * 0.003,
        sway: 0.6,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.015,
        color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
        opacity: 0.25 + Math.random() * 0.3,
      }));
    }
    function drawPetals(items) {
      drawFalling(items, (p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // ---- Hearts (Valentine's Day): a few hearts rising slowly, fading out. ----
    function heartPath(size) {
      const p = new Path2D();
      p.moveTo(0, size * 0.3);
      p.bezierCurveTo(-size, -size * 0.6, -size * 1.6, size * 0.5, 0, size * 1.4);
      p.bezierCurveTo(size * 1.6, size * 0.5, size, -size * 0.6, 0, size * 0.3);
      return p;
    }
    function makeHearts() {
      const count = isSmall() ? 5 : 8;
      const hearts = [];
      for (let i = 0; i < count; i++) hearts.push(newHeart());
      return hearts;
    }
    function newHeart() {
      return {
        x: Math.random() * width,
        y: height + Math.random() * height * 0.5,
        size: 5 + Math.random() * 5,
        speed: 0.15 + Math.random() * 0.25,
        drift: Math.random() * Math.PI * 2,
        driftSpeed: 0.004 + Math.random() * 0.004,
        opacity: 0.18 + Math.random() * 0.22,
      };
    }
    function drawHearts(items) {
      ctx.clearRect(0, 0, width, height);
      items.forEach((h, i) => {
        h.y -= h.speed;
        h.drift += h.driftSpeed;
        h.x += Math.sin(h.drift) * 0.3;
        if (h.y < -12) items[i] = newHeart();
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.globalAlpha = h.opacity;
        ctx.fillStyle = '#ff6f91';
        ctx.fill(heartPath(h.size));
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }

    // ---- Stars & crescent (Eid): gentle twinkling points + a quiet corner crescent. ----
    function makeStars() {
      const count = isSmall() ? 20 : 36;
      const stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height * 0.7,
          r: 0.8 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.02 + Math.random() * 0.03,
        });
      }
      return stars;
    }
    function drawStars(items, t) {
      ctx.clearRect(0, 0, width, height);
      // Soft crescent, tucked in a top corner, barely-there.
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(width - 48, 56, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(width - 38, 50, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      items.forEach((s) => {
        const twinkle = 0.3 + 0.3 * Math.sin(s.phase + t * s.speed);
        ctx.globalAlpha = Math.max(0, twinkle);
        ctx.fillStyle = '#fff4cf';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // ---- Colour glow (Holi): soft blurred colour patches that fade in and out in place. ----
    const HOLI_COLORS = ['#ff6fa5', '#7fd1ff', '#ffd25c', '#8ef0a3', '#c49bff'];
    function newGlow() {
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 30 + Math.random() * 50,
        color: HOLI_COLORS[Math.floor(Math.random() * HOLI_COLORS.length)],
        born: null,
        life: 4000 + Math.random() * 3000,
      };
    }
    function makeGlows() {
      const count = isSmall() ? 5 : 8;
      const glows = [];
      for (let i = 0; i < count; i++) {
        const g = newGlow();
        g.born = -Math.random() * g.life; // stagger starting phases
        glows.push(g);
      }
      return glows;
    }
    function drawGlows(items, t) {
      ctx.clearRect(0, 0, width, height);
      items.forEach((g, i) => {
        if (g.born === null) g.born = t;
        const age = t - g.born;
        const progress = age / g.life;
        if (progress >= 1) { items[i] = newGlow(); items[i].born = t; return; }
        const fade = Math.sin(progress * Math.PI); // fades in, then out
        const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
        grad.addColorStop(0, g.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = fade * 0.18;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // ---- Crackers (Diwali): occasional small, quiet sparkle bursts. ----
    let bursts = [];
    let nextBurstAt = 0;
    const CRACKER_COLORS = ['#ffd27a', '#ff9f6e', '#ff7ab0', '#ffe08a'];
    function spawnBurst(t) {
      const x = width * (0.08 + Math.random() * 0.84);
      const y = height * (0.08 + Math.random() * 0.5);
      const particles = [];
      const n = 8 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + Math.random() * 0.3;
        const speed = 0.4 + Math.random() * 0.6;
        particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: CRACKER_COLORS[Math.floor(Math.random() * CRACKER_COLORS.length)],
        });
      }
      bursts.push({ particles, born: t, life: 900 });
      nextBurstAt = t + 2600 + Math.random() * 3200;
    }
    function drawCrackers(t) {
      ctx.clearRect(0, 0, width, height);
      if (t > nextBurstAt) spawnBurst(t);
      bursts = bursts.filter((b) => t - b.born < b.life);
      bursts.forEach((b) => {
        const age = t - b.born;
        const progress = age / b.life;
        const fade = Math.max(0, 1 - progress);
        b.particles.forEach((p) => {
          const x = p.x + p.vx * age * 0.12;
          const y = p.y + p.vy * age * 0.12 + progress * progress * 14; // gentle gravity
          ctx.globalAlpha = fade * 0.5;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x, y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        });
      });
      ctx.globalAlpha = 1;
    }

    // ---- Wire up the chosen effect. ----
    let state = null;
    let draw = null;
    if (effect === 'snow') { state = snowParticles(); draw = () => drawSnow(state); }
    else if (effect === 'confetti') { state = confettiParticles(); draw = () => drawConfetti(state); }
    else if (effect === 'petals') { state = petalParticles(); draw = () => drawPetals(state); }
    else if (effect === 'hearts') { state = makeHearts(); draw = () => drawHearts(state); }
    else if (effect === 'stars') { state = makeStars(); draw = (t) => drawStars(state, t); }
    else if (effect === 'colors') { state = makeGlows(); draw = (t) => drawGlows(state, t); }
    else if (effect === 'crackers') { draw = (t) => drawCrackers(t); nextBurstAt = 400; }

    function loop(t) {
      if (!running) { raf = null; return; }
      draw(t);
      raf = requestAnimationFrame(loop);
    }

    if (reducedMotion) {
      // Draw one gentle static frame instead of animating.
      if (effect === 'crackers') { spawnBurst(0); draw(0); }
      else draw(0);
    } else {
      raf = requestAnimationFrame(loop);
    }
  }

  fetch(API_BASE + '/api/settings', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : {}))
    .then((settings) => start(settings && settings.seasonal_effect))
    .catch(() => { /* no effect if the backend isn't reachable */ });
})();
