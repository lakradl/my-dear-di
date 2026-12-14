import { photos, byId, wrap } from './album.js';

export function mountViewer() {
  const dialog = byId('lightbox');
  const stage = byId('viewer-stage');
  const print = byId('viewer-print');
  const image = byId('viewer-image');
  const zoomButton = byId('viewer-zoom');
  let index = 0,
    zoomed = false,
    opener = null,
    swipe = null,
    previousOverflow = '';

  function sizePrint() {
    if (!dialog.open) return;
    const photo = photos[index];
    const style = getComputedStyle(stage);
    const w = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const h = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const scale = Math.min(w / photo.width, h / photo.height) * (zoomed ? 2.2 : 1);
    print.style.width = `${Math.max(1, photo.width * scale)}px`;
    print.style.height = `${Math.max(1, photo.height * scale)}px`;
  }
  function setZoom(next) {
    zoomed = next;
    stage.classList.toggle('is-zoomed', zoomed);
    const label = zoomed ? 'Zoom out' : 'Zoom in';
    zoomButton.setAttribute('aria-label', label);
    zoomButton.setAttribute('aria-pressed', String(zoomed));
    zoomButton.title = label;
    zoomButton.querySelector('use').setAttribute('href', zoomed ? '#i-minus' : '#i-zoom');
    print.setAttribute('aria-label', `${label} on photograph`);
    sizePrint();
    stage.scrollTo({
      left: (stage.scrollWidth - stage.clientWidth) / 2,
      top: (stage.scrollHeight - stage.clientHeight) / 2,
      behavior: 'instant',
    });
  }
  function show(next) {
    index = wrap(next, photos.length);
    const photo = photos[index];
    image.src = photo.src;
    image.alt = photo.alt;
    image.width = photo.width;
    image.height = photo.height;
    byId('viewer-title').textContent = photo.title;
    byId('viewer-count').textContent = `Memory ${photo.number} / ${photos.length}`;
    setZoom(false);
  }
  byId('viewer-close').addEventListener('click', () => dialog.close());
  byId('viewer-prev').addEventListener('click', () => show(index - 1));
  byId('viewer-next').addEventListener('click', () => show(index + 1));
  zoomButton.addEventListener('click', () => setZoom(!zoomed));
  let suppressClickUntil = 0;
  print.addEventListener('click', () => {
    if (performance.now() >= suppressClickUntil) setZoom(!zoomed);
  });
  stage.addEventListener('click', (event) => {
    if (event.target === stage && performance.now() >= suppressClickUntil) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  stage.addEventListener('pointerdown', (event) => {
    if (!zoomed && event.isPrimary) swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  stage.addEventListener('pointercancel', () => {
    swipe = null;
  });
  stage.addEventListener('pointerup', (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x,
      dy = event.clientY - swipe.y;
    if (!zoomed && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClickUntil = performance.now() + 350;
      show(index + (dx < 0 ? 1 : -1));
    }
    swipe = null;
  });
  dialog.addEventListener('close', () => {
    document.documentElement.style.overflow = previousOverflow;
    swipe = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  new ResizeObserver(sizePrint).observe(stage);
  return (next, trigger) => {
    if (dialog.open) return;
    opener = trigger || document.activeElement;
    previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    show(next);
    byId('viewer-close').focus({ preventScroll: true });
  };
}
