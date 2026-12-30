// Pinned story stage: CSS 3D speaker choreography, load assembly, drag, mouse tilt, light, dot field, chapters, rail
import { createSpeaker } from '../speaker/speaker.js';
import { createDotField } from '../gl/dot-field.js';
import { createSpring } from '../core/spring.js';
import { isReducedMotion, subscribeReducedMotion } from '../core/reduced-motion.js';

const STOPS = [0, 0.14, 0.28, 0.42, 0.56, 1];
const POSES = [
  { rx: 0, ry: 0, explode: 0, scale: 1.0,  x: 0,     y: 0 },     // hero
  { rx: 0, ry: 0, explode: 0, scale: 1.16, x: 0.2,   y: -0.04 }, // section 2: Installer
  { rx: 0, ry: 0, explode: 0, scale: 1.92, x: -0.23, y: 0.01 },  // section 3: Arsip (giant planet ~half screen)
  { rx: 0, ry: 0, explode: 0, scale: 0.96, x: 0.19,  y: -0.04 }, // section 4: Katalog (zoom out)
  { rx: 0, ry: 0, explode: 1, scale: 0.88, x: 0.16,  y: 0.02 },  // section 5: Lapisan (6-node fan-out)
  { rx: 0, ry: 0, explode: 1, scale: 0.88, x: 0.16,  y: 0.02 },  // held while stepping 01 -> 06
];

const CHAPTER_BG = ['#E8E5DF', '#EBDFCC', '#DCE3E4', '#E3E6D6', '#E8E5DF', '#E8E5DF'];
const CHAPTER_STOPS = [0.14, 0.28, 0.42, 0.56];
const LAYER_START = 0.54;
const LAYER_END = 0.96;
const LAYER_COUNT = 6;

function sampleKeyframes(p, arr) {
  if (p <= STOPS[0]) return arr[0];
  if (p >= STOPS[STOPS.length - 1]) return arr[arr.length - 1];
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = STOPS[i];
    const b = STOPS[i + 1];
    if (p >= a && p <= b) {
      const linearT = (p - a) / (b - a);
      // Smoothstep easing so zoom-in / zoom-out & parallax have zero sharp corners
      const t = linearT * linearT * (3 - 2 * linearT);
      return arr[i] + (arr[i + 1] - arr[i]) * t;
    }
  }
  return arr[0];
}

export function initStory(root, deps) {
  const { store, sound, scroll } = deps;
  if (!root) return;

  const stage = root.querySelector('.story__stage');
  const canvas = root.querySelector('.story__canvas');
  const speakerWrap = root.querySelector('[data-story-speaker-wrap]');
  const speakerMount = root.querySelector('[data-story-speaker]');
  const heroUi = root.querySelector('[data-hero-ui]');
  const heroLines = Array.from(root.querySelectorAll('.hero-ui__line > span'));
  const heroAside = root.querySelector('[data-hero-aside]');
  const heroPlayer = root.querySelector('[data-hero-player]');
  const heroPlayerTitle = root.querySelector('[data-hero-player-title]');
  const heroPlayerSub = root.querySelector('[data-hero-player-sub]');
  const watermark = root.querySelector('.story__watermark');
  const chapters = Array.from(root.querySelectorAll('.chapter'));
  const railBtns = Array.from(root.querySelectorAll('[data-rail-btn]'));
  const railFills = railBtns.map((b) => b.querySelector('.story-rail__fill'));
  const apartLinks = Array.from(root.querySelectorAll('[data-scroll-story]'));
  const layerItems = Array.from(root.querySelectorAll('[data-layer-item]'));

  function getCabinetSize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 900) {
      return Math.round(Math.min(vw * 0.64, 300));
    }
    return Math.round(Math.min(vw * 0.34, vh * 0.62, 520));
  }

  const speaker = createSpeaker(speakerMount, {
    size: getCabinetSize(),
    finish: store.get('finish'),
  });

  store.subscribe((s, changed) => {
    if ('finish' in changed) {
      speaker.setFinish(s.finish);
    }
  });

  // Hero player text sync
  sound.subscribe((s) => {
    if (heroPlayer) heroPlayer.classList.toggle('is-playing', s.playing);
    if (heroPlayerTitle) {
      heroPlayerTitle.textContent = s.playing ? 'Core Live — HanzzWiki' : 'Aktifkan inti resonansi';
    }
    if (heroPlayerSub) {
      heroPlayerSub.textContent = s.playing ? 'Putar dial di bawah untuk atur volume' : 'Putar audio ambient dari browser';
    }
  });

  // Independent additive state components
  const progressSpring = createSpring({ stiffness: 110, damping: 28, initial: 0 });
  const tiltXSpring = createSpring({ stiffness: 120, damping: 20, initial: 0 });
  const tiltYSpring = createSpring({ stiffness: 120, damping: 20, initial: 0 });
  const dragXSpring = createSpring({ stiffness: 180, damping: 24, initial: 0 });
  const dragYSpring = createSpring({ stiffness: 180, damping: 24, initial: 0 });

  const loadState = { explode: 0, rotY: 0, rotX: 0, thud: 1 };
  const floatState = { y: 0 };
  const lightTarget = [-0.42, -0.62, 0.66];
  const colorInterpolator = gsap.utils.interpolate(CHAPTER_BG);

  // Speaker center getter for WebGL dot field (reads layout before writing)
  let stageRect = stage.getBoundingClientRect();
  let lastSpeakerCenter = { x: stageRect.width * 0.5, y: stageRect.height * 0.47 };

  const dotField = createDotField(canvas, {
    sound,
    getCenter: () => lastSpeakerCenter,
  });

  // Load assembly sequence (no 3D spin)
  if (!isReducedMotion()) {
    loadState.explode = 1.15;
    loadState.rotY = 0;
    loadState.rotX = 0;

    gsap.to(loadState, { explode: 0, duration: 1.6, delay: 0.15, ease: 'halde' });

    gsap.delayedCall(0.95, () => {
      dotField.triggerBurst();
      gsap.timeline()
        .to(loadState, { thud: 1.035, duration: 0.18, ease: 'power2.out' })
        .to(loadState, { thud: 1.0, duration: 0.32, ease: 'halde' });
    });

    gsap.to(floatState, {
      y: -9,
      duration: 2.8,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });

    gsap.fromTo(
      heroLines,
      { yPercent: 112 },
      {
        yPercent: 0,
        duration: 1.1,
        stagger: 0.1,
        delay: 0.25,
        ease: 'halde',
      }
    );

    gsap.to(heroAside, {
      opacity: 1,
      duration: 0.85,
      delay: 0.6,
      ease: 'halde',
    });
  } else {
    gsap.set(heroLines, { yPercent: 0 });
    gsap.set(heroAside, { opacity: 1 });
  }

  // ScrollTrigger (no scrub, no pin; progress feeds spring 140/32)
  if (typeof ScrollTrigger !== 'undefined') {
    ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate(self) {
        if (isReducedMotion()) {
          progressSpring.jump(self.progress);
        } else {
          progressSpring.set(self.progress);
        }
      },
    });
  }

  // Scroll to specific chapter stop
  function scrollToChapter(idx) {
    const stop = CHAPTER_STOPS[idx];
    if (stop === undefined) return;
    const totalScrollable = root.offsetHeight - window.innerHeight;
    const targetY = root.offsetTop + totalScrollable * stop;
    scroll.scrollTo(targetY, {
      hash: chapters[idx] ? `#${chapters[idx].id}` : null,
      focusTarget: chapters[idx] || null,
    });
  }

  railBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      scrollToChapter(Number(btn.getAttribute('data-rail-btn')));
    });
  });

  apartLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      scrollToChapter(Number(link.getAttribute('data-scroll-story')));
    });
  });

  // Clicking a HanzzWiki menu layer item scrolls straight to its step
  layerItems.forEach((item, idx) => {
    item.addEventListener('click', () => {
      const totalScrollable = root.offsetHeight - window.innerHeight;
      const frac = LAYER_START + ((idx + 0.5) / LAYER_COUNT) * (LAYER_END - LAYER_START);
      scroll.scrollTo(root.offsetTop + totalScrollable * frac);
    });
  });

  // Mouse tilt & key light follow cursor
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const rect = stageRect;
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const nx = lx / Math.max(1, rect.width) - 0.5;
    const ny = ly / Math.max(1, rect.height) - 0.5;

    dotField.setMouse(lx, ly, true);

    lightTarget[0] = -0.42 + nx * 0.9;
    lightTarget[1] = -0.62 + ny * 0.7;
    lightTarget[2] = 0.66;
  });

  stage.addEventListener('pointerleave', () => {
    dotField.setMouse(-999, -999, false);
    tiltXSpring.set(0);
    tiltYSpring.set(0);
    lightTarget[0] = -0.42;
    lightTarget[1] = -0.62;
    lightTarget[2] = 0.66;
  });

  // Pointer drag with capture (springs back on release; touch-action: pan-y keeps mobile scrolling)
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBaseX = 0;
  let dragBaseY = 0;

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, [role="button"]')) return;
    if (e.pointerType === 'touch') return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragBaseX = dragXSpring.get();
    dragBaseY = dragYSpring.get();
    speakerWrap.classList.add('is-dragging');
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    dragYSpring.jump(dragBaseY + dx * 0.45);
    dragXSpring.jump(Math.max(-35, Math.min(35, dragBaseX - dy * 0.35)));
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    speakerWrap.classList.remove('is-dragging');
    dragXSpring.set(0);
    dragYSpring.set(0);
  }

  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // Per-frame render on single gsap.ticker clock
  let lastBg = '';
  let lastHeroOp = -1;
  let lastMaskX = '';
  let lastMaskY = '';
  let lastActiveLayer = -1;
  let storyVisible = true;

  // Pause expensive canvas rendering when the story section is scrolled off-screen
  if (typeof IntersectionObserver !== 'undefined') {
    const visIO = new IntersectionObserver(
      (entries) => {
        storyVisible = entries[0] ? entries[0].isIntersecting : true;
      },
      { threshold: 0, rootMargin: '120px 0px' }
    );
    visIO.observe(root);
  }

  const exArr = POSES.map((p) => p.explode);
  const scArr = POSES.map((p) => p.scale);
  const xArr = POSES.map((p) => p.x);
  const yArr = POSES.map((p) => p.y);

  function renderFrame() {
    if (!storyVisible || document.hidden) return;
    // 1. Read layout once per frame
    const p = Math.max(0, Math.min(1, progressSpring.get()));
    const vw = window.innerWidth;
    const vh = stageRect.height || window.innerHeight;
    const isMobile = vw < 900;

    // 2. Interpolate scroll pose with smooth parallax zoom-in / zoom-out
    const poseEx = sampleKeyframes(p, exArr);
    const baseSc = sampleKeyframes(p, scArr);
    const poseSc = isMobile ? Math.min(1.28, 1 + (baseSc - 1) * 0.35) : baseSc;
    const poseX = isMobile ? 0 : sampleKeyframes(p, xArr) * vw;
    const poseY = isMobile ? 0 : sampleKeyframes(p, yArr) * vh;
    const mobileLift = isMobile ? -vh * (0.06 + Math.min(1, p / 0.25) * 0.07) : 0;

    // Background colour interpolation
    const bg = colorInterpolator(p);
    if (bg !== lastBg) {
      stage.style.backgroundColor = bg;
      lastBg = bg;
    }

    // Keep model facing forward (no scroll/tilt 3D rotation)
    speaker.state.rotateX = dragXSpring.get();
    speaker.state.rotateY = dragYSpring.get();
    speaker.state.explode = poseEx + loadState.explode;
    speaker.state.scale = poseSc * loadState.thud;
    speaker.state.floatY = isReducedMotion() ? 0 : floatState.y;
    speaker.state.light[0] += (lightTarget[0] - speaker.state.light[0]) * 0.14;
    speaker.state.light[1] += (lightTarget[1] - speaker.state.light[1]) * 0.14;
    speaker.state.light[2] = lightTarget[2];
    speaker.state.level = sound.level;
    const inArsip = Math.abs(p - CHAPTER_STOPS[1]) < 0.095;
    speaker.state.active = sound.playing || dragging || inArsip;

    // Step-by-step active HanzzWiki module (01..06) across the sticky Lapisan scroll range
    const layerNorm = Math.max(0, Math.min(0.999, (p - LAYER_START) / (LAYER_END - LAYER_START)));
    const activeLayer = p < LAYER_START ? 0 : Math.floor(layerNorm * LAYER_COUNT);
    speaker.state.activeLayer = activeLayer;

    if (activeLayer !== lastActiveLayer) {
      lastActiveLayer = activeLayer;
      layerItems.forEach((item, idx) => {
        item.classList.toggle('is-layer-active', idx === activeLayer);
      });
    }

    speakerWrap.style.transform = `translate3d(${poseX.toFixed(1)}px, ${(mobileLift + poseY).toFixed(1)}px, 0)`;

    // Update dot field speaker center & CSS radial mask
    const cx = stageRect.width * 0.5 + poseX;
    const cy = stageRect.height * (isMobile ? 0.4 : 0.47) + mobileLift + poseY;
    lastSpeakerCenter = { x: cx, y: cy };

    const mx = `${((cx / Math.max(1, stageRect.width)) * 100).toFixed(1)}%`;
    const my = `${((cy / Math.max(1, stageRect.height)) * 100).toFixed(1)}%`;
    if (mx !== lastMaskX) {
      canvas.style.setProperty('--mask-x', mx);
      lastMaskX = mx;
    }
    if (my !== lastMaskY) {
      canvas.style.setProperty('--mask-y', my);
      lastMaskY = my;
    }

    speaker.render();

    // Hero fade out over first 7% of scroll
    const heroFade = Math.max(0, Math.min(1, 1 - p / 0.07));
    if (Math.abs(heroFade - lastHeroOp) > 0.002) {
      lastHeroOp = heroFade;
      heroUi.style.opacity = heroFade.toFixed(3);
      heroUi.style.transform = `translate3d(0, ${((1 - heroFade) * -28).toFixed(1)}px, 0)`;
      heroUi.style.pointerEvents = heroFade > 0.2 ? 'auto' : 'none';
      if (watermark) {
        watermark.style.opacity = heroFade.toFixed(3);
      }
    }

    // Chapter crossfades around their stops
    chapters.forEach((ch, idx) => {
      const stop = CHAPTER_STOPS[idx];
      const dist = Math.abs(p - stop);
      const isLast = idx === chapters.length - 1;
      const inRange = isLast && p >= stop ? 1 : Math.max(0, 1 - dist / 0.095);
      const eased = inRange * inRange * (3 - 2 * inRange);
      const offsetY = (1 - eased) * (p < stop ? 36 : -24);

      ch.style.opacity = eased.toFixed(3);
      if (isMobile) {
        ch.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
      } else {
        ch.style.transform = `translate3d(0, calc(-50% + ${offsetY.toFixed(1)}px), 0)`;
      }
      ch.classList.toggle('is-active', eased > 0.35);
    });

    // Right-edge rail fills top-down
    railFills.forEach((fill, idx) => {
      const prevStop = idx === 0 ? 0.06 : CHAPTER_STOPS[idx - 1];
      const curStop = CHAPTER_STOPS[idx];
      const fillAmt = Math.max(0, Math.min(1, (p - prevStop) / (curStop - prevStop)));
      if (fill) fill.style.transform = `scaleY(${fillAmt.toFixed(3)})`;
      railBtns[idx].classList.toggle('is-active', p >= curStop - 0.08 && (idx === 3 || p < CHAPTER_STOPS[idx + 1] - 0.08));
    });
  }

  gsap.ticker.add(renderFrame);

  const onResize = () => {
    stageRect = stage.getBoundingClientRect();
    speaker.setSize(getCabinetSize());
  };
  window.addEventListener('resize', onResize, { passive: true });

  subscribeReducedMotion((reduced) => {
    if (reduced) {
      floatState.y = 0;
      tiltXSpring.jump(0);
      tiltYSpring.jump(0);
    }
  });

  return {
    destroy() {
      gsap.ticker.remove(renderFrame);
      window.removeEventListener('resize', onResize);
      dotField.destroy();
      speaker.destroy();
    },
  };
}
