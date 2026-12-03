// Subtle full-site festive effect (snow for Christmas, cracker sparkles for
// Diwali), switched on/off from the admin panel ("Festive site effect").
// Reads the shared /api/settings store, same source every other admin-edited
// bit of site content uses, so no redeploy is needed to turn it on or off.
(function () {
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000'
    : 'https://niks-cosmetics.onrender.com';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function start(effect) {
    if (!effect || (effect !== 'snow' && effect !== 'crackers')) return;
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

    // ---- Snow: a handful of soft, slow-drifting flakes. ----
    function makeSnow() {
      const count = window.innerWidth < 640 ? 18 : 32;
      const flakes = [];
      for (let i = 0; i < count; i++) {
        flakes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.2 + Math.random() * 2.2,
          speed: 0.25 + Math.random() * 0.5,
          drift: Math.random() * Math.PI * 2,
          driftSpeed: 0.002 + Math.random() * 0.004,
          opacity: 0.25 + Math.random() * 0.35,
        });
      }
      return flakes;
    }
    let snow = makeSnow();
    function drawSnow() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#ffffff';
      snow.forEach((f) => {
        f.y += f.speed;
        f.drift += f.driftSpeed;
        f.x += Math.sin(f.drift) * 0.3;
        if (f.y > height + 5) { f.y = -5; f.x = Math.random() * width; }
        if (f.x > width + 5) f.x = -5;
        if (f.x < -5) f.x = width + 5;
        ctx.globalAlpha = f.opacity;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // ---- Crackers: occasional small, quiet sparkle bursts. ----
    let bursts = [];
    let nextBurstAt = 0;
    const colors = ['#ffd27a', '#ff9f6e', '#ff7ab0', '#ffe08a'];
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
          color: colors[Math.floor(Math.random() * colors.length)],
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

    function loop(t) {
      if (!running) { raf = null; return; }
      if (effect === 'snow') drawSnow();
      else drawCrackers(t);
      raf = requestAnimationFrame(loop);
    }

    if (reducedMotion) {
      // Draw one gentle static frame instead of animating.
      if (effect === 'snow') drawSnow();
      else spawnBurst(0), drawCrackers(0);
    } else {
      nextBurstAt = 400;
      raf = requestAnimationFrame(loop);
    }
  }

  fetch(API_BASE + '/api/settings', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : {}))
    .then((settings) => start(settings && settings.seasonal_effect))
    .catch(() => { /* no effect if the backend isn't reachable */ });
})();
