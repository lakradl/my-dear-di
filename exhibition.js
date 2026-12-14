import { photos, pad, clamp, wrap, icon, byId, makeImage, motionPreference } from './album.js';

const scenes = { glide: 'lakeside', orbit: 'moonrise', stack: 'woodland' };
const sceneNames = { lakeside: 'Lakeside', moonrise: 'Moonrise', woodland: 'Woodland' };
const count = photos.length;
const nearestOffset = (value) => wrap(value + count / 2, count) - count / 2;

function pose(mode, d, width, printHeight) {
  const a = Math.abs(d);
  const narrow = width < 680;
  const spread = narrow ? width * 0.368 : Math.min(width * 0.205, 266);
  if (mode === 'orbit') {
    const angle = (d * Math.PI) / 3.85;
    const radius = Math.min(width * (narrow ? 0.43 : 0.385), 495);
    const depth = printHeight * 0.83;
    return {
      x: Math.sin(angle) * radius,
      y: (Math.cos(angle) - 1) * printHeight * 0.16 + Math.sin(angle) * printHeight * 0.105,
      z: (Math.cos(angle) - 1) * depth,
      ry: -Math.sin(angle) * 46,
      rx: (1 - Math.cos(angle)) * 7,
      rz: Math.sin(angle) * 5,
      scale: 0.91 + Math.cos(angle) * 0.09,
      opacity: clamp((3.85 - a) * 1.5, 0, 1),
      shade: clamp((1 - Math.cos(angle)) * 0.2, 0, 0.42),
    };
  }
  if (mode === 'stack') {
    if (d < 0) {
      const peel = -d;
      return {
        x: -peel * spread * 1.62,
        y: peel * printHeight * 0.22,
        z: peel * 80,
        ry: -peel * 46,
        rx: peel * 11,
        rz: -4 - peel * 23,
        scale: 1 + peel * 0.06,
        opacity: clamp(1 - peel * 1.02, 0, 1),
        shade: 0,
      };
    }
    return {
      x: Math.min(d, 4) * printHeight * 0.135,
      y: -Math.min(d, 4) * printHeight * 0.044,
      z: -d * printHeight * 0.24,
      ry: -d * 3.2,
      rx: d * 1.1,
      rz: -4 + d * 5.3,
      scale: Math.max(0.76, 1 - d * 0.034),
      opacity: clamp(4.4 - d, 0, 1),
      shade: Math.min(0.32, d * 0.065),
    };
  }
  return {
    x: d * spread,
    y: -Math.min(a, 3.2) * printHeight * 0.048,
    z: -a * (narrow ? 70 : 92),
    ry: -Math.sign(d) * Math.min(a * 12, 31),
    rx: Math.min(a * 2, 6),
    rz: -2.4 + Math.sign(d) * Math.min(a * 5.5, 15),
    scale: Math.max(0.6, 1 - a * 0.096),
    opacity: clamp((2.8 - a) * 1.65, 0, 1),
    shade: Math.min(a * 0.085, 0.26),
  };
}

export function mountExhibition(openPhoto) {
  const section = byId('showcase');
  const room = byId('room');
  const stage = byId('photo-stage');
  const camera = byId('stage-camera');
  const timeline = byId('photo-timeline');
  const announcement = byId('exhibition-announcement');
  const sceneToggle = byId('scene-toggle');
  const sceneOptions = byId('scene-options');
  const modes = [...document.querySelectorAll('.motion-selector button')];
  let width = 1,
    height = 1,
    printHeight = 1,
    start = 0,
    step = 190;
  let mode = 'glide',
    target = 0,
    position = 0,
    active = -1,
    frame = 0,
    lastTime = 0;
  let modeFrom = null,
    modeStart = 0,
    pointerX = 0,
    pointerY = 0,
    tiltX = 0,
    tiltY = 0;
  let destination = null,
    settleTimer = 0,
    speechTimer = 0;
  let inView = true,
    ready = false,
    sceneRequest = 0;
  const poses = new Array(count);
  const cards = photos.map((photo, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'photo-print';
    card.tabIndex = -1;
    card.setAttribute('aria-label', `Memory ${photo.number}: ${photo.title}`);
    const image = makeImage(photo, Math.abs(nearestOffset(index)) < 3 ? 'eager' : 'lazy', true);
    if (index === 0) image.fetchPriority = 'high';
    const caption = document.createElement('span');
    caption.className = 'print-caption';
    caption.innerHTML = `<span class="print-name">${photo.title}</span><span class="print-index">${photo.number}</span>`;
    const hint = document.createElement('span');
    hint.className = 'expand-hint';
    hint.innerHTML = icon('expand');
    card.append(image, caption, hint);
    card.addEventListener('click', () => {
      if (performance.now() < suppressClickUntil) return;
      if (index === active) openPhoto(index, card);
      else goTo(index);
    });
    return card;
  });
  const cover = camera.querySelector('.initial-print');
  const developing = new Map();
  camera.append(...cards);

  function develop(index) {
    if (developing.has(index)) return developing.get(index);
    const image = cards[index].querySelector('img');
    image.loading = 'eager';
    const job = image
      .decode()
      .catch(async () => {
        image.src = photos[index].src;
        await image.decode();
      })
      .then(() => {
        cards[index].classList.add('is-developed');
      });
    developing.set(index, job);
    return job;
  }

  function updateCounter(index) {
    if (index === active) return;
    if (active >= 0) {
      cards[active].removeAttribute('aria-current');
      cards[active].tabIndex = -1;
    }
    active = index;
    const photo = photos[index];
    for (let offset = -4; offset <= 5; offset++) develop(wrap(index + offset, count)).catch(() => {});
    byId('counter-now').textContent = photo.number;
    timeline.value = String(index);
    timeline.setAttribute('aria-valuetext', `Memory ${photo.number} of ${count}: ${photo.title}`);
    cards[index].tabIndex = 0;
    cards[index].setAttribute('aria-current', 'true');
    if (ready && inView) {
      clearTimeout(speechTimer);
      speechTimer = setTimeout(() => {
        announcement.textContent = `Memory ${photo.number} of ${count}: ${photo.title}.`;
      }, 190);
    }
  }

  function render(now) {
    const reduced = motionPreference.matches;
    const visiblePosition = reduced ? Math.round(position) : position;
    const selected = wrap(Math.round(visiblePosition), count);
    const mix = modeFrom && !reduced ? 1 - (1 - clamp((now - modeStart) / 680, 0, 1)) ** 3 : 1;
    updateCounter(selected);
    for (let i = 0; i < count; i++) {
      const d = nearestOffset(i - visiblePosition);
      const card = cards[i];
      if (Math.abs(d) > 5.2) {
        if (!card.hidden) card.hidden = true;
        poses[i] = null;
        continue;
      }
      const p = pose(mode, d, width, printHeight);
      if (mix < 1 && modeFrom?.[i]) {
        for (const key in p) p[key] = modeFrom[i][key] + (p[key] - modeFrom[i][key]) * mix;
      }
      if (p.opacity < 0.006) {
        card.hidden = true;
        poses[i] = p;
        continue;
      }
      card.hidden = false;
      card.style.visibility = 'visible';
      const weight = reduced ? 0 : Math.max(0, 1 - Math.abs(d));
      card.style.transform = `translate(-50%,-50%) translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,${p.z.toFixed(2)}px) rotateY(${(p.ry + tiltX * weight).toFixed(2)}deg) rotateX(${(p.rx + tiltY * weight).toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg) scale(${p.scale.toFixed(4)})`;
      card.style.opacity = String(p.opacity);
      card.style.setProperty('--shade', p.shade.toFixed(3));
      card.style.zIndex = String(1000 + Math.round(p.z));
      card.style.pointerEvents = p.opacity > 0.35 ? 'auto' : 'none';
      card.inert = p.opacity <= 0.35 && i !== selected;
      poses[i] = p;
    }
    if (mix >= 0.9999) modeFrom = null;
  }

  // No perpetual animation loop: a settled exhibition costs no more frames.
  function tick(now) {
    frame = 0;
    const delta = lastTime ? Math.min(now - lastTime, 48) : 16.7;
    lastTime = now;
    const blend = motionPreference.matches ? 1 : 1 - Math.exp(-delta / 66);
    position += (target - position) * blend;
    tiltX += (pointerX - tiltX) * blend;
    tiltY += (pointerY - tiltY) * blend;
    if (Math.abs(target - position) < 0.0007) position = target;
    if (Math.abs(tiltX - pointerX) < 0.012) tiltX = pointerX;
    if (Math.abs(tiltY - pointerY) < 0.012) tiltY = pointerY;
    render(now);
    if (position !== target || tiltX !== pointerX || tiltY !== pointerY || modeFrom) wake();
    else lastTime = 0;
  }
  function wake() {
    if (!frame && inView && !document.hidden && !byId('lightbox').open)
      frame = requestAnimationFrame(tick);
  }
  function measure() {
    width = camera.clientWidth;
    height = stage.clientHeight;
    const narrow = width < 680;
    printHeight = Math.max(
      74,
      Math.min(height * 0.83, narrow ? 270 : 306, width * (narrow ? 0.66 : 0.32)),
    );
    const mat = narrow ? 6 : clamp(window.innerWidth * 0.0065, 6, 10);
    const cap = clamp(printHeight * 0.128, 23, 38);
    const imageHeight = printHeight - mat - cap;
    camera.style.setProperty('--caption-height', `${cap}px`);
    cards.forEach((card, i) => {
      card.style.height = `${printHeight}px`;
      card.style.width = `${(imageHeight * photos[i].width) / photos[i].height + 2 * mat}px`;
    });
    step = clamp(window.innerHeight * 0.28, 128, 240);
    section.style.setProperty('--travel', `${(count - 1) * step}px`);
    start = section.offsetTop - byId('topbar').offsetHeight;
    onScroll();
    render(performance.now());
  }
  function onScroll() {
    target = clamp((window.scrollY - start) / step, 0, count - 1);
    if (destination !== null && Math.abs(destination - target) < 0.012) destination = null;
    wake();
  }
  function goTo(index, instant = false) {
    const next = wrap(Math.round(index), count);
    clearTimeout(settleTimer);
    const shortWay = Math.abs(next - target) > count / 2;
    destination = next;
    if (shortWay && !motionPreference.matches) position = next - nearestOffset(next - position);
    window.scrollTo({
      top: start + next * step,
      behavior: instant || shortWay || motionPreference.matches ? 'instant' : 'smooth',
    });
    if (instant || shortWay || motionPreference.matches) {
      target = next;
      wake();
    }
    settleTimer = setTimeout(() => {
      destination = null;
    }, 1000);
  }
  function advance(direction) {
    goTo((destination ?? active) + direction);
  }
  byId('stage-prev').addEventListener('click', () => advance(-1));
  byId('stage-next').addEventListener('click', () => advance(1));
  timeline.addEventListener('input', () => goTo(Number(timeline.value), true));
  stage.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      stage.focus({ preventScroll: true });
      if (event.key === 'Home') goTo(0);
      else if (event.key === 'End') goTo(count - 1);
      else advance(event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key === 'Enter' && event.target === stage) {
      openPhoto(active, stage);
    }
  });
  let gesture = null,
    suppressClickUntil = 0;
  stage.addEventListener('pointerdown', (event) => {
    if (event.isPrimary) gesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  stage.addEventListener('pointercancel', () => {
    gesture = null;
  });
  stage.addEventListener('pointerup', (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x,
      dy = event.clientY - gesture.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      suppressClickUntil = performance.now() + 350;
      advance(dx < 0 ? 1 : -1);
    }
    gesture = null;
  });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    stage.addEventListener(
      'pointermove',
      (event) => {
        if (motionPreference.matches || gesture) return;
        const rect = stage.getBoundingClientRect();
        pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 5;
        pointerY = -((event.clientY - rect.top) / rect.height - 0.5) * 3;
        wake();
      },
      { passive: true },
    );
    stage.addEventListener('pointerleave', () => {
      pointerX = 0;
      pointerY = 0;
      gesture = null;
      wake();
    });
  }
  function closeScenes(restore = false) {
    sceneOptions.hidden = true;
    sceneToggle.setAttribute('aria-expanded', 'false');
    if (restore) sceneToggle.focus({ preventScroll: true });
  }
  async function changeScene(name) {
    const request = ++sceneRequest;
    const image = room.querySelector(`[data-landscape="${name}"]`);
    if (!image.getAttribute('src')) image.src = image.dataset.src;
    try {
      await image.decode();
    } catch {
      return;
    }
    if (request !== sceneRequest) return;
    room.dataset.scene = name;
    room
      .querySelectorAll('[data-landscape]')
      .forEach((layer) => layer.classList.toggle('is-current', layer === image));
    byId('scene-name').textContent = sceneNames[name];
    sceneToggle.setAttribute('aria-label', `Choose scenery, current scenery: ${sceneNames[name]}`);
    sceneOptions
      .querySelectorAll('button')
      .forEach((button) =>
        button.setAttribute('aria-pressed', String(button.dataset.sceneChoice === name)),
      );
  }
  modes.forEach((button) =>
    button.addEventListener('click', () => {
      const next = button.dataset.mode;
      if (next === mode) return;
      modeFrom = poses.map((p) => (p ? { ...p } : null));
      modeStart = performance.now();
      mode = next;
      room.dataset.mode = mode;
      modes.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      closeScenes();
      changeScene(scenes[mode]);
      announcement.textContent = `${button.textContent.trim()} view, ${sceneNames[scenes[mode]]} scenery.`;
      wake();
    }),
  );
  sceneToggle.addEventListener('click', () => {
    if (!sceneOptions.hidden) {
      closeScenes(true);
      return;
    }
    sceneOptions.hidden = false;
    sceneToggle.setAttribute('aria-expanded', 'true');
    sceneOptions.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  });
  sceneOptions.querySelectorAll('button').forEach((button) =>
    button.addEventListener('click', () => {
      changeScene(button.dataset.sceneChoice);
      closeScenes(true);
    }),
  );
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.scene-picker')) closeScenes();
  });
  document.addEventListener('focusin', (event) => {
    if (!event.target.closest('.scene-picker')) closeScenes();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sceneOptions.hidden) closeScenes(true);
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener(
    'scrollend',
    () => {
      const page = (window.scrollY - start) / step;
      if (
        !inView ||
        gesture ||
        destination !== null ||
        byId('lightbox').open ||
        page <= 0 ||
        page >= count - 1
      )
        return;
      const nearest = Math.round(page);
      if (Math.abs(page - nearest) > 0.015) goTo(nearest);
    },
    { passive: true },
  );
  window.addEventListener(
    'wheel',
    () => {
      destination = null;
    },
    { passive: true },
  );
  window.addEventListener(
    'touchstart',
    () => {
      destination = null;
    },
    { passive: true },
  );
  new ResizeObserver(measure).observe(stage);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      position = target;
      wake();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      closeScenes();
    }
  }).observe(room);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    } else {
      onScroll();
    }
  });
  byId('lightbox').addEventListener('close', wake);
  motionPreference.addEventListener('change', () => {
    pointerX = 0;
    pointerY = 0;
    wake();
  });
  measure();
  position = target;
  render(performance.now());
  Promise.allSettled(cards.flatMap((card, i) => (card.hidden ? [] : [develop(i)]))).then(() => {
    cover.remove();
    ready = true;
    room.dataset.ready = 'true';
    wake();
  });
}
