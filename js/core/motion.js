// Shared motion setup, observable store, rolling digits, reveals, and tactile button
import { createSpring } from './spring.js';
import { isReducedMotion } from './reduced-motion.js';

export const FINISHES = {
  chalk: {
    name: 'Koral',
    shell: '#E4E0D8',
    shade: '#C9C3B8',
    note: 'Tema Koral untuk instalasi Windows 10/11 (x64)',
  },
  sage: {
    name: 'Sage',
    shell: '#B9C3AE',
    shade: '#98A48C',
    note: 'Tema Sage untuk instalasi Windows 10/11 (x64)',
  },
  butter: {
    name: 'Butter',
    shell: '#EBD8A2',
    shade: '#CDB97F',
    note: 'Tema Butter untuk instalasi Windows 10/11 (x64)',
  },
};

export const UNIT_PRICE = 449;

export function registerMotionPlugins() {
  if (typeof gsap === 'undefined') return;
  const plugins = [];
  if (typeof ScrollTrigger !== 'undefined') plugins.push(ScrollTrigger);
  if (typeof Flip !== 'undefined') plugins.push(Flip);
  if (typeof CustomEase !== 'undefined') plugins.push(CustomEase);
  if (plugins.length) gsap.registerPlugin(...plugins);

  if (typeof CustomEase !== 'undefined') {
    CustomEase.create('halde', '0.16,1,0.3,1');
  }
}

export function createStore(initialState) {
  const state = { ...initialState };
  const listeners = new Set();

  return {
    get(key) {
      return key === undefined ? { ...state } : state[key];
    },
    set(partial) {
      const changed = {};
      let any = false;
      Object.keys(partial).forEach((k) => {
        if (state[k] !== partial[k]) {
          state[k] = partial[k];
          changed[k] = partial[k];
          any = true;
        }
      });
      if (any) {
        listeners.forEach((fn) => fn(state, changed));
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

// Rolling numeric digits component
export function createRoller(el, initialValue) {
  let current = String(initialValue);

  function buildColumns(str) {
    el.textContent = '';
    const chars = str.split('');
    chars.forEach((ch) => {
      const col = document.createElement('span');
      col.className = 'roller-col';
      const track = document.createElement('span');
      track.className = 'roller-col__track';
      const item = document.createElement('span');
      item.className = 'roller-col__item';
      item.textContent = ch;
      track.appendChild(item);
      col.appendChild(track);
      el.appendChild(col);
    });
  }

  buildColumns(current);

  return {
    set(nextValue) {
      const next = String(nextValue);
      if (next === current) return;

      const prev = current;
      current = next;

      if (isReducedMotion() || typeof gsap === 'undefined') {
        buildColumns(next);
        return;
      }

      const direction = Number(next) >= Number(prev) ? 1 : -1;
      const oldChars = prev.padStart(next.length, ' ').split('');
      const newChars = next.padStart(prev.length, ' ').split('');

      el.textContent = '';
      newChars.forEach((ch, idx) => {
        if (ch === ' ') return;
        const oldCh = oldChars[idx] && oldChars[idx] !== ' ' ? oldChars[idx] : ch;
        const col = document.createElement('span');
        col.className = 'roller-col';
        const track = document.createElement('span');
        track.className = 'roller-col__track';

        const a = document.createElement('span');
        a.className = 'roller-col__item';
        a.textContent = oldCh;

        const b = document.createElement('span');
        b.className = 'roller-col__item';
        b.textContent = ch;

        if (oldCh === ch) {
          track.appendChild(b);
          col.appendChild(track);
          el.appendChild(col);
          return;
        }

        if (direction >= 0) {
          track.appendChild(a);
          track.appendChild(b);
          gsap.fromTo(
            track,
            { yPercent: 0 },
            {
              yPercent: -50,
              duration: 0.36,
              ease: 'halde',
              onComplete: () => {
                track.innerHTML = '';
                track.appendChild(b);
                gsap.set(track, { yPercent: 0 });
              },
            }
          );
        } else {
          track.appendChild(b);
          track.appendChild(a);
          gsap.fromTo(
            track,
            { yPercent: -50 },
            {
              yPercent: 0,
              duration: 0.36,
              ease: 'halde',
              onComplete: () => {
                track.innerHTML = '';
                track.appendChild(b);
                gsap.set(track, { yPercent: 0 });
              },
            }
          );
        }

        col.appendChild(track);
        el.appendChild(col);
      });
    },
  };
}

// Single IntersectionObserver for .reveal elements
export function initReveals(root = document) {
  const els = Array.from(root.querySelectorAll('.reveal'));
  if (!els.length) return;

  if (typeof IntersectionObserver === 'undefined') {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  els.forEach((el) => io.observe(el));
}

// Shared play buttons + kick rings + level bars driven by one clock
export function initPlayControls(root, deps) {
  const { sound } = deps;
  const buttons = Array.from(root.querySelectorAll('[data-play-btn]'));
  const barGroups = Array.from(root.querySelectorAll('[data-level-bars]'));
  const rings = buttons.map((btn) => btn.querySelector('.play-btn__ring'));
  const weights = [0.75, 1.0, 0.88, 0.62];

  const stateCache = {
    playing: null,
  };

  function syncPlaying(playing) {
    if (stateCache.playing === playing) return;
    stateCache.playing = playing;
    buttons.forEach((btn) => {
      btn.classList.toggle('is-playing', playing);
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btn.setAttribute('aria-label', playing ? 'Pause the demo track' : 'Play the demo track');
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.toggle();
    });
  });

  sound.subscribe((s) => {
    syncPlaying(s.playing);
  });
  syncPlaying(sound.playing);

  const barItems = barGroups.map((g) => Array.from(g.querySelectorAll('i')));
  let lastLevel = -1;

  function tick() {
    const now = performance.now();
    const level = sound.level;
    const playing = sound.playing;

    if (playing || lastLevel !== 0) {
      const ringScale = 1 + level * 0.22;
      const ringOpacity = playing ? Math.min(1, level * 1.1) : 0;

      rings.forEach((ring) => {
        if (!ring) return;
        ring.style.transform = `scale(${ringScale.toFixed(3)})`;
        ring.style.opacity = ringOpacity.toFixed(3);
      });

      if (playing) {
        barItems.forEach((bars) => {
          for (let i = 0; i < bars.length; i++) {
            const h = 0.22 + level * weights[i] * 0.9 + 0.18 * (1 + Math.sin(now / (140 + 37 * i) + 1.7 * i));
            bars[i].style.transform = `scaleY(${Math.min(1, Math.max(0.18, h)).toFixed(3)})`;
          }
        });
      } else {
        barItems.forEach((bars) => {
          for (let i = 0; i < bars.length; i++) {
            bars[i].style.transform = 'scaleY(0.22)';
          }
        });
      }

      lastLevel = playing ? level : 0;
    }
  }

  gsap.ticker.add(tick);

  return {
    destroy() {
      gsap.ticker.remove(tick);
    },
  };
}

// Tactile add-to-bag key button (shared across hero, buy, footer)
export function initAddButtons(root, deps) {
  const { store } = deps;
  const buttons = Array.from(root.querySelectorAll('[data-add-btn]'));
  const bagBtn = document.querySelector('[data-bag-btn]');
  const bagIcon = bagBtn ? bagBtn.querySelector('.nav__bag-icon') : null;

  function launchFlyingBox(originEl) {
    if (isReducedMotion() || !bagBtn || typeof gsap === 'undefined') {
      store.set({ bagCount: store.get('bagCount') + store.get('quantity') });
      return;
    }

    const startRect = originEl.getBoundingClientRect();
    const endRect = bagBtn.getBoundingClientRect();

    const startX = startRect.left + startRect.width * 0.5 - 26;
    const startY = startRect.top + startRect.height * 0.5 - 16;
    const endX = endRect.left + endRect.width * 0.5 - 26;
    const endY = endRect.top + endRect.height * 0.5 - 16;

    const finish = FINISHES[store.get('finish')] || FINISHES.chalk;
    const box = document.createElement('div');
    box.className = 'flying-box';
    box.style.setProperty('--finish-shell', finish.shell);
    box.style.setProperty('--finish-shade', finish.shade);
    document.body.appendChild(box);

    gsap.set(box, {
      x: startX,
      y: startY,
      scale: 1.4,
      rotation: 0,
      opacity: 1,
    });

    const easeX = CustomEase ? CustomEase.create('arcX', '0.5,0,0.75,0.3') : 'power2.in';
    const easeY = CustomEase ? CustomEase.create('arcY', '0.15,0.85,0.35,1') : 'power2.out';

    gsap.to(box, {
      x: endX,
      duration: 0.8,
      ease: easeX,
    });

    gsap.to(box, {
      y: endY,
      scale: 0.4,
      rotation: 18,
      duration: 0.8,
      ease: easeY,
      onComplete: () => {
        box.remove();
        store.set({ bagCount: store.get('bagCount') + store.get('quantity') });
        if (bagIcon) {
          gsap.fromTo(
            bagIcon,
            { scale: 1.35, rotation: -12 },
            { scale: 1, rotation: 0, duration: 0.45, ease: 'halde' }
          );
        }
      },
    });
  }

  buttons.forEach((btn) => {
    const cap = btn.querySelector('.add-key__cap');
    const progress = btn.querySelector('.add-key__progress');
    const pressSpring = createSpring({ stiffness: 900, damping: 28, initial: 0 });
    let resetTimer = null;

    pressSpring.subscribe((val) => {
      if (cap) {
        cap.style.transform = `translate3d(0, ${val.toFixed(2)}px, 0)`;
      }
    });

    const pushDown = () => pressSpring.set(2);
    const liftUp = () => pressSpring.set(0);

    btn.addEventListener('pointerdown', pushDown);
    btn.addEventListener('pointerup', liftUp);
    btn.addEventListener('pointerleave', liftUp);
    btn.addEventListener('pointercancel', liftUp);

    btn.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') pushDown();
    });
    btn.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') liftUp();
    });

    btn.addEventListener('click', () => {
      btn.classList.add('is-added');
      if (progress) {
        gsap.fromTo(
          progress,
          { scaleX: 0 },
          { scaleX: 1, duration: 1.6, ease: 'none', overwrite: 'auto' }
        );
      }

      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        btn.classList.remove('is-added');
        if (progress) gsap.set(progress, { scaleX: 0 });
      }, 1700);

      launchFlyingBox(btn);
    });
  });
}
