document.querySelectorAll('.ing-gallery').forEach(gallery => {
  const viewport = gallery.querySelector('.ing-viewport');
  const track = gallery.querySelector('.ing-track');
  const slides = [...gallery.querySelectorAll('.ing-slide')];
  const dots = [...gallery.querySelectorAll('.ing-dots button')];
  let index = 0;
  let gesture = null;
  let suppressClick = false;

  // "Lap mode": on a laptop/desktop-width screen, show all three side by
  // side instead of one at a time — no swipe needed there.
  const desktopQuery = window.matchMedia('(min-width:1024px)');
  function isDesktop() { return desktopQuery.matches; }

  function show(next) {
    index = Math.max(0, Math.min(slides.length - 1, next));
    const desktop = isDesktop();
    track.style.transform = desktop ? '' : `translateX(${-index * 100}%)`;
    slides.forEach((slide, i) => {
      // The video has its own muted/autoplay/loop attributes and just keeps
      // playing on its own — no controls, no play/pause tied to the slide.
      const active = desktop || i === index;
      slide.inert = !active;
      slide.setAttribute('aria-hidden', String(!active));
    });
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
  }

  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));

  viewport.addEventListener('keydown', event => {
    if (isDesktop()) return;
    if (event.target !== viewport) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  viewport.addEventListener('dragstart', event => {
    if (isDesktop()) return;
    // Let the Rosé before/after widget's own drag-to-reveal handle run natively.
    if (!event.target.closest('.niks-lip-slider')) event.preventDefault();
  });

  viewport.addEventListener('pointerdown', event => {
    if (isDesktop()) return;
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    // Only the before/after photo keeps its own horizontal drag (reveal).
    // The labels/slogan strip below it swipes the carousel like any other
    // slide, so the 3-slide gallery stays swipeable from slide 1 on mobile.
    if (event.target.closest('.niks-lip-slider .photo')) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener('pointermove', event => {
    if (isDesktop()) return;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      suppressClick = true;
      viewport.classList.add('is-dragging');
      track.style.transition = 'none';
      const offset = (index === 0 && dx > 0) || (index === slides.length - 1 && dx < 0) ? dx * .2 : dx;
      track.style.transform = `translateX(calc(${-index * 100}% + ${offset}px))`;
    }
  });

  viewport.addEventListener('pointerup', event => {
    if (isDesktop()) return;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    track.style.transition = '';
    if (Math.abs(dx) > 25 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
    else show(index);
    gesture = null;
    viewport.classList.remove('is-dragging');
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  });

  viewport.addEventListener('click', event => {
    if (suppressClick) { event.preventDefault(); event.stopPropagation(); suppressClick = false; }
  }, true);

  const cancel = () => {
    if (isDesktop()) return;
    gesture = null; viewport.classList.remove('is-dragging'); track.style.transition = ''; show(index);
  };
  viewport.addEventListener('pointercancel', cancel);
  viewport.addEventListener('lostpointercapture', cancel);
  viewport.addEventListener('pointerleave', event => { if (!viewport.hasPointerCapture(event.pointerId)) cancel(); });

  // Re-run when crossing the lap-mode breakpoint (e.g. resizing the window).
  if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', () => show(index));
  else if (desktopQuery.addListener) desktopQuery.addListener(() => show(index));

  show(0);
});
