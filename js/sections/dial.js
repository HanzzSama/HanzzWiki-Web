// Haptic dial: 0..31 volume, pointer angle, wheel (data-lenis-prevent), arrow keys, detent clicks, end stops, cobalt halo
import { createSpring } from '../core/spring.js';
import { createRoller } from '../core/motion.js';
import { isReducedMotion } from '../core/reduced-motion.js';

const MIN_VAL = 0;
const MAX_VAL = 31;
const START_ANGLE = -135;
const SWEEP_ANGLE = 270;

export function initDial(root, deps) {
  const { sound } = deps;
  const widget = root.querySelector('[data-dial]');
  if (!widget) return;

  const ticksWrap = root.querySelector('[data-dial-ticks]');
  const halo = root.querySelector('[data-dial-halo]');
  const kickWrap = root.querySelector('[data-dial-kick]');
  const knurl = root.querySelector('[data-dial-knurl]');
  const indicator = root.querySelector('[data-dial-indicator]');
  const readoutEl = root.querySelector('[data-dial-readout]');

  const readoutRoller = readoutEl ? createRoller(readoutEl, String(sound.volume).padStart(2, '0')) : null;
  const kickSpring = createSpring({ stiffness: 1400, damping: 22, initial: 0 });

  kickSpring.subscribe((angle) => {
    if (kickWrap) {
      kickWrap.style.transform = `rotate(${angle.toFixed(2)}deg)`;
    }
  });

  // Build 32 radial ticks
  const ticks = [];
  if (ticksWrap) {
    ticksWrap.innerHTML = '';
    for (let i = MIN_VAL; i <= MAX_VAL; i++) {
      const tick = document.createElement('span');
      tick.className = 'dial-tick';
      const deg = START_ANGLE + (i / MAX_VAL) * SWEEP_ANGLE;
      tick.style.transform = `translate(-50%, -50%) rotate(${deg.toFixed(2)}deg) translateY(-96px)`;
      ticksWrap.appendChild(tick);
      ticks.push(tick);
    }
  }

  function renderValue(v) {
    const deg = START_ANGLE + (v / MAX_VAL) * SWEEP_ANGLE;
    if (knurl) knurl.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    if (indicator) indicator.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    if (halo) {
      const blur = (18 + 1.6 * v).toFixed(1);
      const spread = (v / 6).toFixed(1);
      const alpha = (0.04 + 0.008 * v).toFixed(3);
      halo.style.boxShadow = `0 0 ${blur}px ${spread}px rgba(224, 122, 95, ${alpha})`;
    }
    ticks.forEach((t, idx) => {
      t.classList.toggle('is-lit', idx <= v);
      t.classList.toggle('is-current', idx === v);
    });
    widget.setAttribute('aria-valuenow', String(v));
    if (readoutRoller) readoutRoller.set(String(v).padStart(2, '0'));
  }

  function fireDetent(v, dir, isEndStop) {
    sound.playClick(v, isEndStop);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(isEndStop ? [6, 26, 6] : 4);
    }
    if (!isReducedMotion()) {
      kickSpring.jump(dir * (isEndStop ? 4 : 1.5));
      kickSpring.set(0);
    }
  }

  function stepBy(delta) {
    const current = sound.volume;
    const next = Math.max(MIN_VAL, Math.min(MAX_VAL, current + delta));
    const dir = delta >= 0 ? 1 : -1;
    if (next === current) {
      fireDetent(current, dir, true);
      return;
    }
    sound.setVolume(next);
    fireDetent(next, dir, false);
  }

  sound.subscribe((s) => {
    renderValue(s.volume);
  });
  renderValue(sound.volume);

  // Pointer angle drag + click-to-toggle play if no drag movement occurred
  let active = false;
  let moved = false;
  let lastVal = sound.volume;
  let startAngle = 0;
  let startVal = sound.volume;

  function pointerAngle(e) {
    const r = widget.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    return Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
  }

  widget.addEventListener('pointerdown', (e) => {
    active = true;
    moved = false;
    lastVal = sound.volume;
    startVal = sound.volume;
    startAngle = pointerAngle(e);
    widget.classList.add('is-dragging', 'is-pressing');
    widget.setPointerCapture(e.pointerId);
  });

  widget.addEventListener('pointermove', (e) => {
    if (!active) return;
    const a = pointerAngle(e);
    let diff = a - startAngle;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;

    if (Math.abs(diff) > 3) moved = true;
    if (!moved) return;

    const rawVal = startVal + (diff / SWEEP_ANGLE) * MAX_VAL;
    const nextVal = Math.max(MIN_VAL, Math.min(MAX_VAL, Math.round(rawVal)));
    if (nextVal !== lastVal) {
      const dir = nextVal > lastVal ? 1 : -1;
      lastVal = nextVal;
      sound.setVolume(nextVal);
      fireDetent(nextVal, dir, false);
    } else if (rawVal < MIN_VAL - 1.2 || rawVal > MAX_VAL + 1.2) {
      fireDetent(nextVal, rawVal < MIN_VAL ? -1 : 1, true);
    }
  });

  function endPointer() {
    if (!active) return;
    active = false;
    widget.classList.remove('is-dragging', 'is-pressing');
    if (!moved) {
      sound.toggle();
    }
  }

  widget.addEventListener('pointerup', endPointer);
  widget.addEventListener('pointercancel', endPointer);

  // Wheel listener (passive: false, preventDefault, data-lenis-prevent)
  widget.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      stepBy(e.deltaY < 0 ? 1 : -1);
    },
    { passive: false }
  );

  // Keyboard support
  widget.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepBy(1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBy(-1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      sound.toggle();
    } else if (e.key === 'Home') {
      e.preventDefault();
      sound.setVolume(MIN_VAL);
      fireDetent(MIN_VAL, -1, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      sound.setVolume(MAX_VAL);
      fireDetent(MAX_VAL, 1, true);
    }
  });
}
