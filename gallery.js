import { photos, byId, icon, makeImage, motionPreference } from './album.js';
import { mountExhibition } from './exhibition.js';
import { mountViewer } from './viewer.js';

const openPhoto = mountViewer();
mountExhibition(openPhoto);

function mountCollection() {
  const wall = byId('photo-wall');
  const tiles = photos.map((photo, i) => {
    const tile = document.createElement('article');
    tile.className = 'wall-tile';
    const button = document.createElement('button');
    button.className = 'wall-button';
    button.type = 'button';
    button.setAttribute('aria-label', `Open memory ${photo.number}: ${photo.title}`);
    const media = document.createElement('span');
    media.className = 'wall-image';
    media.style.aspectRatio = `${photo.width} / ${photo.height}`;
    media.append(makeImage(photo));
    const footer = document.createElement('span');
    footer.className = 'wall-meta';
    footer.innerHTML = `<span class="wall-number">${photo.number}</span><span class="wall-title">${photo.title}</span>${icon('out')}`;
    button.append(media, footer);
    button.addEventListener('click', () => openPhoto(i, button));
    tile.append(button);
    return tile;
  });
  let columns = 0;
  function layOut() {
    const next = window.innerWidth <= 680 ? 2 : window.innerWidth <= 900 ? 3 : 4;
    if (columns === next) return;
    columns = next;
    const containers = Array.from({ length: columns }, () => {
      const column = document.createElement('div');
      column.className = 'wall-column';
      return column;
    });
    tiles.forEach((tile, i) => containers[i % columns].append(tile));
    wall.replaceChildren(...containers);
  }
  layOut();
  window.addEventListener('resize', layOut, { passive: true });
  const reveal = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) =>
        target.classList.toggle('motion-pending', !isIntersecting && !motionPreference.matches),
      );
    },
    { rootMargin: '30px 0px', threshold: 0 },
  );
  tiles.forEach((tile) => reveal.observe(tile));
}

function mountDedication() {
  const heart = byId('heart-stage');
  photos.forEach((photo, i) => {
    const t = (Math.PI * 2 * i) / photos.length;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'heart-thumb';
    button.style.left = `${50 + (x / 17) * 45}%`;
    button.style.top = `${50 - ((y + 2) / 17) * 44}%`;
    button.style.setProperty('--tilt', `${Math.sin(t * 2) * 11}deg`);
    button.setAttribute('aria-label', `Open dedication memory ${photo.number}: ${photo.title}`);
    button.append(makeImage(photo, 'lazy', true));
    button.addEventListener('click', () => openPhoto(i, button));
    heart.append(button);
  });
}

function mountNavigation() {
  const nav = byId('site-nav');
  const menu = byId('menu-button');
  const links = [...nav.querySelectorAll('a')];
  const gallery = byId('gallery'),
    finale = byId('finale');
  let pending = 0;
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    menu.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  links.forEach((link) => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('focusin', (event) => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      menu.focus();
    }
  });
  function update() {
    pending = 0;
    const mark = window.innerHeight * 0.5;
    const active =
      finale.getBoundingClientRect().top < mark
        ? '#finale'
        : gallery.getBoundingClientRect().top < mark
          ? '#gallery'
          : '#showcase';
    links.forEach((link) => {
      if (link.hash === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener(
    'scroll',
    () => {
      if (!pending) pending = requestAnimationFrame(update);
    },
    { passive: true },
  );
  window.addEventListener(
    'resize',
    () => {
      if (window.innerWidth > 680) setMenu(false);
      update();
    },
    { passive: true },
  );
  update();
}

/* ---------- Gentle Web Audio Piano ---------- */
function mountPiano() {
  const button = byId('musicBtn');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio,
    master,
    timer,
    note = 0,
    playing = false,
    starting = false;
  const chords = [
    [220, 261.63, 329.63, 440, 523.25],
    [174.61, 220, 261.63, 349.23, 440],
    [196, 261.63, 329.63, 392, 523.25],
    [196, 246.94, 293.66, 392, 493.88],
  ];
  const pattern = [0, 1, 2, 3, 4, 3, 2, 3];
  function refresh() {
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? 'Pause piano music' : 'Play piano music');
    byId('sound-label').textContent = playing ? 'Sound on' : 'Sound off';
  }
  function stop() {
    clearInterval(timer);
    playing = false;
    if (audio && master) master.gain.setTargetAtTime(0, audio.currentTime, 0.06);
    refresh();
  }
  function playNote(frequency, strength) {
    const now = audio.currentTime;
    const envelope = audio.createGain();
    const tone = audio.createOscillator();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(strength, now + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    tone.connect(envelope).connect(master);
    tone.start(now);
    tone.stop(now + 2.25);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
    };
  }
  function step() {
    const chord = chords[Math.floor(note / pattern.length) % chords.length];
    playNote(chord[pattern[note % pattern.length]], 0.19);
    if (note % pattern.length === 0) playNote(chord[0] / 2, 0.105);
    note++;
  }
  if (!AudioEngine) {
    button.disabled = true;
    button.title = 'Audio is unavailable in this browser';
    return;
  }
  button.addEventListener('click', async () => {
    if (playing) {
      stop();
      return;
    }
    if (starting) return;
    starting = true;
    try {
      if (!audio) {
        audio = new AudioEngine();
        master = audio.createGain();
        master.gain.value = 0;
        master.connect(audio.destination);
      }
      await audio.resume();
      if (audio.state !== 'running' || document.hidden) return;
      master.gain.setTargetAtTime(0.31, audio.currentTime, 0.04);
      playing = true;
      step();
      timer = setInterval(step, 540);
      refresh();
    } catch {
      stop();
    } finally {
      starting = false;
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) stop();
  });
  window.addEventListener('pagehide', stop);
}

mountCollection();
mountDedication();
mountNavigation();
mountPiano();
