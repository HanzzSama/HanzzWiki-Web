// Fixed navigation: Flip hover pill, expanding play button, rolling bag count, scroll progress line
import { createSpring } from '../core/spring.js';
import { createRoller } from '../core/motion.js';
import { isReducedMotion } from '../core/reduced-motion.js';

export function initNav(root, deps) {
  const { store, sound, scroll } = deps;
  if (!root) return;

  const linksWrap = root.querySelector('.nav__links');
  const pill = root.querySelector('.nav__hover-pill');
  const navLinks = Array.from(root.querySelectorAll('.nav__link'));
  const playWrap = root.querySelector('[data-nav-play-wrap]');
  const progressBar = root.querySelector('.nav__progress');
  const bagCountEl = root.querySelector('[data-bag-count]');
  const scrollLinks = Array.from(document.querySelectorAll('[data-scroll-to]'));

  const bagRoller = bagCountEl ? createRoller(bagCountEl, store.get('bagCount')) : null;

  store.subscribe((state, changed) => {
    if ('bagCount' in changed && bagRoller) {
      bagRoller.set(state.bagCount);
    }
  });

  // Slide down from y -72 on load
  if (isReducedMotion()) {
    gsap.set(root, { y: 0 });
  } else {
    gsap.to(root, { y: 0, duration: 0.75, ease: 'halde', delay: 0.1 });
  }

  // Smooth scroll link handler
  scrollLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetSel = link.getAttribute('data-scroll-to');
      if (!targetSel) return;
      const targetEl = document.querySelector(targetSel);
      if (!targetEl) return;
      e.preventDefault();
      scroll.scrollTo(targetEl, {
        offset: targetSel === '#top' ? 0 : -16,
        hash: targetSel,
        focusTarget: targetEl,
      });
    });
  });

  // Shared Flip hover indicator between center links
  if (linksWrap && pill && navLinks.length) {
    let activeLink = null;

    function movePill(link) {
      if (isReducedMotion() || typeof Flip === 'undefined') {
        const lRect = link.getBoundingClientRect();
        const wRect = linksWrap.getBoundingClientRect();
        pill.style.width = `${lRect.width}px`;
        pill.style.transform = `translate3d(${lRect.left - wRect.left}px, 0, 0)`;
        pill.style.opacity = '1';
        return;
      }

      const state = Flip.getState(pill);
      const lRect = link.getBoundingClientRect();
      const wRect = linksWrap.getBoundingClientRect();
      pill.style.width = `${lRect.width}px`;
      pill.style.left = `${lRect.left - wRect.left}px`;
      pill.style.opacity = '1';

      if (activeLink) {
        Flip.from(state, {
          duration: 0.34,
          ease: 'halde',
          scale: true,
          onUpdate() {
            const sx = Number(gsap.getProperty(pill, 'scaleX')) || 1;
            const sy = Number(gsap.getProperty(pill, 'scaleY')) || 1;
            pill.style.borderRadius = `${(8 / sx).toFixed(2)}px / ${(8 / sy).toFixed(2)}px`;
          },
          onComplete() {
            pill.style.borderRadius = '8px';
          },
        });
      }
      activeLink = link;
    }

    navLinks.forEach((link) => {
      link.addEventListener('pointerenter', () => movePill(link));
      link.addEventListener('focus', () => movePill(link));
    });

    linksWrap.addEventListener('pointerleave', () => {
      pill.style.opacity = '0';
      activeLink = null;
    });

    linksWrap.addEventListener('focusout', (e) => {
      if (!linksWrap.contains(e.relatedTarget)) {
        pill.style.opacity = '0';
        activeLink = null;
      }
    });
  }

  // Expanding play button (stays 32px circle when paused, expands smoothly when playing)
  function syncPlayWrap(playing) {
    if (!playWrap) return;
    playWrap.classList.toggle('is-playing', playing);
    if (window.innerWidth >= 1024) {
      if (playing) {
        const prevW = playWrap.offsetWidth || 32;
        playWrap.style.width = 'auto';
        const fullW = Math.max(32, playWrap.scrollWidth);
        gsap.fromTo(
          playWrap,
          { width: prevW },
          {
            width: fullW,
            duration: isReducedMotion() ? 0 : 0.45,
            ease: 'halde',
            overwrite: 'auto',
            onComplete: () => { playWrap.style.width = 'auto'; },
          }
        );
      } else {
        const curW = playWrap.offsetWidth || 32;
        gsap.fromTo(
          playWrap,
          { width: curW },
          { width: 32, duration: isReducedMotion() ? 0 : 0.42, ease: 'halde', overwrite: 'auto' }
        );
      }
    } else {
      gsap.set(playWrap, { width: 32 });
    }
  }

  sound.subscribe((s) => syncPlayWrap(s.playing));
  gsap.set(playWrap, { width: 32 });

  // Page scroll progress bar (spring 200/40) & solid bar toggle past story
  const progressSpring = createSpring({ stiffness: 200, damping: 40, initial: 0 });
  progressSpring.subscribe((val) => {
    if (progressBar) {
      progressBar.style.transform = `scaleX(${Math.max(0, Math.min(1, val)).toFixed(4)})`;
    }
  });

  const storyEl = document.querySelector('.story');

  function updateScrollState() {
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    progressSpring.set(p);

    if (storyEl) {
      const pastStory = storyEl.getBoundingClientRect().bottom <= 68;
      root.classList.toggle('is-solid', pastStory);
    }
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  window.addEventListener('resize', () => {
    updateScrollState();
    if (playWrap && window.innerWidth < 1024) {
      playWrap.style.width = '32px';
    }
  }, { passive: true });
  updateScrollState();
}
