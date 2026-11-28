document.querySelectorAll('.pdp-tabs').forEach(tabs => {
  const buttons = [...tabs.querySelectorAll('.pdp-tab')];
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => {
        const selected = b === btn;
        b.setAttribute('aria-selected', String(selected));
        const panel = document.getElementById(b.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
    });
  });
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
