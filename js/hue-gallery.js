function initHueGallery(gallery) {
  if (!gallery || gallery.dataset.galleryBound) return;
  gallery.dataset.galleryBound = '1';

  const viewport = gallery.querySelector('.hue-viewport');
  const track = gallery.querySelector('.hue-track');
  const slides = [...gallery.querySelectorAll('.hue-slide')];
  const dots = [...gallery.querySelectorAll('.hue-dots button')];
  let index = 0;
  let gesture = null;
  let suppressClick = false;
  const video = gallery.querySelector('video');
  const navPrev = gallery.querySelector('.hue-nav-prev');
  const navNext = gallery.querySelector('.hue-nav-next');
  function show(next) {
    if (!slides.length) return;
    index = Math.max(0, Math.min(slides.length - 1, next));
    track.style.transform = `translateX(${-index * 100}%)`;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      slide.setAttribute('aria-hidden', String(i !== index));
      if (i !== index) slide.querySelector('video')?.pause();
    });
    // Landing on the video's own slide (by swipe, dot, arrow, or keyboard)
    // starts it playing right away, from the beginning.
    const activeVideo = slides[index].querySelector('video');
    if (activeVideo) {
      activeVideo.currentTime = 0;
      activeVideo.play().catch(() => {});
    }
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
    // No "previous" arrow on the first photo, no "next" arrow on the last.
    if (navPrev) navPrev.hidden = index === 0;
    if (navNext) navNext.hidden = index === slides.length - 1;
  }
  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));
  navPrev?.addEventListener('click', () => show(index - 1));
  navNext?.addEventListener('click', () => show(index + 1));
  viewport.addEventListener('keydown', event => {
    if (event.target !== viewport) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  viewport.addEventListener('dragstart', event => event.preventDefault());
  // Every slide, video included, swipes and taps exactly the same way.
  viewport.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', event => {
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
    if (suppressClick) { event.preventDefault(); event.stopPropagation(); suppressClick = false; return; }
    // A plain tap/click (not a drag) opens this product's own page.
    if (event.target.closest('button')) return;
    if (gallery.dataset.productHref) window.location.href = gallery.dataset.productHref;
  }, true);
  const cancel = () => { gesture = null; viewport.classList.remove('is-dragging'); track.style.transition = ''; show(index); };
  viewport.addEventListener('pointercancel', cancel);
  viewport.addEventListener('lostpointercapture', cancel);
  viewport.addEventListener('pointerleave', event => { if (!viewport.hasPointerCapture(event.pointerId)) cancel(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) return;
      const v = gallery.querySelector('video');
      if (v) v.pause();
    }).observe(viewport);
  }
  show(0);
}

document.querySelectorAll('.hue-gallery').forEach(initHueGallery);
// Pages that rebuild their gallery from the saved catalog call this again on
// the freshly built element.
window.initHueGallery = initHueGallery;
