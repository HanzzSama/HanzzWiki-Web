// Lenis smooth scroll wired to gsap.ticker and ScrollTrigger
import { isReducedMotion, subscribeReducedMotion } from './reduced-motion.js';

export function initScroll() {
  let lenis = null;
  let tickerFn = null;

  function setupLenis() {
    if (isReducedMotion() || typeof Lenis === 'undefined' || lenis) return;

    lenis = new Lenis({
      lerp: 0.12,
      smoothWheel: true,
      syncTouch: false,
    });

    if (typeof ScrollTrigger !== 'undefined') {
      lenis.on('scroll', ScrollTrigger.update);
    }

    let lastRafMs = performance.now();
    tickerFn = () => {
      if (!lenis) return;
      const now = performance.now();
      // Prevent huge delta spikes when waking from browser idle / tab switch
      const dt = Math.min(33.3, Math.max(0, now - lastRafMs));
      lastRafMs = now;
      lenis._haldeTime = (lenis._haldeTime || 0) + dt;
      lenis.raf(lenis._haldeTime);
    };

    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(500, 33);
  }

  function destroyLenis() {
    if (!lenis) return;
    if (tickerFn) {
      gsap.ticker.remove(tickerFn);
      tickerFn = null;
    }
    lenis.destroy();
    lenis = null;
  }

  setupLenis();

  const unsubscribe = subscribeReducedMotion((reduced) => {
    if (reduced) {
      destroyLenis();
    } else {
      setupLenis();
    }
  });

  function scrollTo(target, { offset = 0, hash = null, focusTarget = null } = {}) {
    const finish = () => {
      if (hash && typeof history !== 'undefined') {
        history.replaceState(null, '', hash);
      }
      if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
      }
    };

    if (lenis && !isReducedMotion()) {
      lenis.scrollTo(target, {
        offset,
        duration: 1.15,
        easing: (t) => 1 - Math.pow(1 - t, 4),
        onComplete: finish,
      });
    } else {
      let y = 0;
      if (typeof target === 'number') {
        y = target + offset;
      } else if (typeof target === 'string') {
        const el = document.querySelector(target);
        if (el) y = el.getBoundingClientRect().top + window.scrollY + offset;
      } else if (target && target.getBoundingClientRect) {
        y = target.getBoundingClientRect().top + window.scrollY + offset;
      }
      window.scrollTo({
        top: Math.max(0, y),
        behavior: isReducedMotion() ? 'auto' : 'smooth',
      });
      setTimeout(finish, isReducedMotion() ? 20 : 450);
    }
  }

  function refresh() {
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.refresh();
    }
  }

  return {
    get lenis() {
      return lenis;
    },
    scrollTo,
    refresh,
    destroy() {
      unsubscribe();
      destroyLenis();
    },
  };
}
