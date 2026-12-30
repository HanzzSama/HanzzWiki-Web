// Footer: giant wordmark letters rise from 70% with 60ms stagger when entering view
import { isReducedMotion } from '../core/reduced-motion.js';

export function initFooter(root) {
  if (!root) return;
  const wordmarkRow = root.querySelector('[data-footer-wordmark]');
  const letters = Array.from(root.querySelectorAll('.footer-giant__letter'));
  if (!wordmarkRow || !letters.length) return;

  if (isReducedMotion() || typeof IntersectionObserver === 'undefined') {
    letters.forEach((l) => l.classList.add('is-in'));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      if (entries[0] && entries[0].isIntersecting) {
        letters.forEach((letter, idx) => {
          setTimeout(() => {
            letter.classList.add('is-in');
          }, idx * 60);
        });
        io.disconnect();
      }
    },
    { threshold: 0.25 }
  );

  io.observe(wordmarkRow);
}
