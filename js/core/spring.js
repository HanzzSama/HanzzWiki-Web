// Physical damped harmonic oscillator driven by gsap.ticker
const MAX_STEP = 1 / 120;
const REST_EPS_X = 0.0005;
const REST_EPS_V = 0.0005;

const activeSprings = new Set();
let tickerBound = false;

function tickAll(_time, deltaMs) {
  const dtTotal = Math.min(Math.max(deltaMs / 1000, 0), 0.064);
  if (dtTotal === 0) return;

  activeSprings.forEach((spring) => {
    spring._step(dtTotal);
  });
}

function ensureTicker() {
  if (tickerBound || typeof gsap === 'undefined') return;
  tickerBound = true;
  gsap.ticker.add(tickAll);
}

export function createSpring({ stiffness = 140, damping = 32, mass = 1, initial = 0 } = {}) {
  ensureTicker();

  let value = initial;
  let target = initial;
  let velocity = 0;
  let sleeping = true;
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => fn(value, velocity));
  }

  function wake() {
    if (!sleeping) return;
    sleeping = false;
    activeSprings.add(api);
  }

  function sleep() {
    if (sleeping) return;
    sleeping = true;
    activeSprings.delete(api);
  }

  const api = {
    get velocity() {
      return velocity;
    },
    get() {
      return value;
    },
    set(nextTarget) {
      target = nextTarget;
      if (Math.abs(target - value) > REST_EPS_X || Math.abs(velocity) > REST_EPS_V) {
        wake();
      }
    },
    jump(nextValue) {
      value = nextValue;
      target = nextValue;
      velocity = 0;
      sleep();
      notify();
    },
    impulse(dv) {
      velocity += dv;
      wake();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      sleep();
      listeners.clear();
    },
    _step(dtTotal) {
      let remaining = dtTotal;
      while (remaining > 0) {
        const dt = Math.min(remaining, MAX_STEP);
        const force = -stiffness * (value - target) - damping * velocity;
        const accel = force / mass;
        velocity += accel * dt;
        value += velocity * dt;
        remaining -= dt;
      }

      if (Math.abs(value - target) < REST_EPS_X && Math.abs(velocity) < REST_EPS_V) {
        value = target;
        velocity = 0;
        sleep();
      }

      notify();
    },
  };

  return api;
}
