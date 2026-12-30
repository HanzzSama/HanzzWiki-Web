// Owners section: blur-swap quote, 3 tabs with auto-advancing 6.5s progress line, pause on hover/focus
import { isReducedMotion } from '../core/reduced-motion.js';

const QUOTES = [
  '“Tempat download aplikasi Windows yang tenang. Tanpa tombol palsu, installer langsung jalan, dan arsip versi lama selalu tersedia.”',
  '“Semua file terverifikasi checksum dan bebas bundel aneh. Sangat membantu setiap kali install ulang laptop kerja.”',
  '“Ukurannya ringan, tampilannya bersih, dan mencari versi stabil sebelumnya jadi jauh lebih cepat.”',
];

const CYCLE_SEC = 6.5;

export function initOwners(root) {
  if (!root) return;

  const quoteEl = root.querySelector('[data-owner-quote]');
  const tabsWrap = root.querySelector('.owners__tabs');
  const tabs = Array.from(root.querySelectorAll('[data-owner-tab]'));
  const fills = tabs.map((t) => t.querySelector('.owner-tab__progress'));

  let activeIdx = 0;
  let inView = false;
  let paused = false;
  let progressTween = null;

  function stopProgress() {
    if (progressTween) {
      progressTween.kill();
      progressTween = null;
    }
  }

  function startCycle() {
    stopProgress();
    fills.forEach((f, i) => {
      if (f) gsap.set(f, { scaleX: i === activeIdx ? 0 : 0 });
    });

    if (isReducedMotion() || !inView) {
      if (fills[activeIdx]) gsap.set(fills[activeIdx], { scaleX: 1 });
      return;
    }

    if (paused) {
      if (fills[activeIdx]) {
        progressTween = gsap.to(fills[activeIdx], { scaleX: 1, duration: 0.6, ease: 'halde' });
      }
      return;
    }

    if (fills[activeIdx]) {
      progressTween = gsap.fromTo(
        fills[activeIdx],
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: CYCLE_SEC,
          ease: 'none',
          onComplete: () => {
            selectTab((activeIdx + 1) % tabs.length, false);
          },
        }
      );
    }
  }

  function selectTab(nextIdx, focusIt = false) {
    if (nextIdx === activeIdx && !focusIt) {
      startCycle();
      return;
    }

    activeIdx = nextIdx;
    tabs.forEach((tab, i) => {
      const selected = i === activeIdx;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.setAttribute('tabindex', selected ? '0' : '-1');
      if (selected && focusIt) tab.focus();
    });

    if (quoteEl) {
      if (isReducedMotion()) {
        quoteEl.textContent = QUOTES[activeIdx];
      } else {
        gsap.timeline()
          .to(quoteEl, {
            opacity: 0,
            filter: 'blur(8px)',
            duration: 0.27,
            ease: 'power2.in',
            onComplete: () => {
              quoteEl.textContent = QUOTES[activeIdx];
            },
          })
          .to(quoteEl, {
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.28,
            ease: 'halde',
          });
      }
    }

    startCycle();
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTab(idx, false));
    tab.addEventListener('keydown', (e) => {
      let next = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % tabs.length;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + tabs.length) % tabs.length;
      if (next >= 0) {
        e.preventDefault();
        selectTab(next, true);
      }
    });
  });

  if (tabsWrap) {
    const pause = () => {
      paused = true;
      startCycle();
    };
    const resume = () => {
      paused = false;
      startCycle();
    };
    tabsWrap.addEventListener('pointerenter', pause);
    tabsWrap.addEventListener('pointerleave', resume);
    tabsWrap.addEventListener('focusin', pause);
    tabsWrap.addEventListener('focusout', (e) => {
      if (!tabsWrap.contains(e.relatedTarget)) resume();
    });
  }

  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0] ? entries[0].isIntersecting : false;
        if (inView) startCycle();
        else stopProgress();
      },
      { threshold: 0.4 }
    );
    io.observe(root);
  }
}
