// Reactive reduced-motion preference helper
const query = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

const listeners = new Set();
let reduced = query ? query.matches : false;

function handleChange(e) {
  reduced = e.matches;
  listeners.forEach((fn) => fn(reduced));
}

if (query) {
  if (query.addEventListener) {
    query.addEventListener('change', handleChange);
  } else if (query.addListener) {
    query.addListener(handleChange);
  }
}

export function isReducedMotion() {
  return reduced;
}

export function subscribeReducedMotion(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
