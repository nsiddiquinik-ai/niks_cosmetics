document.querySelectorAll('.pdp-tabs').forEach(tabs => {
  const buttons = [...tabs.querySelectorAll('.pdp-tab')];
  const panels = buttons
    .map(b => document.getElementById(b.getAttribute('aria-controls')))
    .filter(Boolean);

  // Wrap the three panels in their own scroll container. On desktop this
  // wrapper is a plain block (no visual change at all) — mobile CSS alone
  // turns it into a swipeable, one-panel-per-screen carousel. Doing it here
  // in JS means every product page gets this without editing each page's
  // markup individually.
  let carousel = null;
  if (panels.length && panels[0].parentElement) {
    carousel = document.createElement('div');
    carousel.className = 'pdp-tab-carousel';
    panels[0].parentElement.insertBefore(carousel, panels[0]);
    panels.forEach(p => carousel.appendChild(p));
  }

  buttons.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => {
        const selected = b === btn;
        b.setAttribute('aria-selected', String(selected));
        const panel = document.getElementById(b.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
      // On the mobile carousel this scrolls to the matching slide; on
      // desktop there is no horizontal overflow, so this is a no-op there.
      if (panels[i]) panels[i].scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' });
    });
  });

  // Mobile: swiping between slides highlights the matching tab button,
  // same as tapping it would. Harmless on desktop — that container never
  // scrolls horizontally, so this listener simply never fires there.
  if (carousel) {
    // Track the swipe live (one update per animation frame) instead of
    // waiting for the swipe to stop, so the active-tab underline moves in
    // step with the finger rather than lagging behind or jumping late.
    let ticking = false;
    let lastIndex = 0;
    const syncActiveTab = () => {
      ticking = false;
      const mid = carousel.scrollLeft + carousel.clientWidth / 2;
      let closestIndex = 0;
      let closestDist = Infinity;
      panels.forEach((p, i) => {
        const dist = Math.abs((p.offsetLeft + p.offsetWidth / 2) - mid);
        if (dist < closestDist) { closestDist = dist; closestIndex = i; }
      });
      if (closestIndex !== lastIndex) {
        lastIndex = closestIndex;
        buttons.forEach((b, i) => b.setAttribute('aria-selected', String(i === closestIndex)));
      }
    };
    carousel.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(syncActiveTab);
    }, { passive: true });
  }
});

document.querySelectorAll('.pdp-qty-stepper').forEach(stepper => {
  const valueEl = stepper.querySelector('.pdp-qty-value');
  const minus = stepper.querySelector('.pdp-qty-minus');
  const plus = stepper.querySelector('.pdp-qty-plus');
  if (!valueEl || !minus || !plus) return;
  const read = () => parseInt(valueEl.textContent, 10) || 1;
  minus.addEventListener('click', () => { valueEl.textContent = String(Math.max(1, read() - 1)); });
  plus.addEventListener('click', () => { valueEl.textContent = String(read() + 1); });
});

/* Mobile-only accordion for the "Product Details" and "Ratings & Reviews"
   sections: each <h2> inside .pdp-extra becomes a tap-to-expand header for
   the block right after it. The CSS only turns this into a visible
   collapse/expand on narrow screens (see product-page.css) — on desktop the
   content stays fully shown regardless of this class, exactly as before. */
const accordionTitles = new Set(['Product Details', 'Ratings & Reviews']);
document.querySelectorAll('.pdp-extra > h2').forEach(h2 => {
  // Only these two sections become tap-to-expand — "Customers also Viewed"
  // stays a normal, always-visible browsable row.
  if (!accordionTitles.has(h2.textContent.trim())) return;
  const body = h2.nextElementSibling;
  if (!body) return;
  h2.classList.add('pdp-accordion-head');
  body.classList.add('pdp-accordion-body');
  h2.setAttribute('role', 'button');
  h2.setAttribute('tabindex', '0');
  h2.setAttribute('aria-expanded', 'false');
  const toggle = () => {
    const open = h2.classList.toggle('is-open');
    h2.setAttribute('aria-expanded', String(open));
  };
  h2.addEventListener('click', toggle);
  h2.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
    }
  });
});
