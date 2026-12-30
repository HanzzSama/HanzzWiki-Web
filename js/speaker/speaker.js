// Ported directly from HanzzSama/HanzzWiki (src/features/dashboard/NeuralCoreOrb.tsx)
// Driven by the single gsap.ticker clock (no extra requestAnimationFrame loops).
// Supports:
//  - Default / Active (Image 1): Asymmetric Celestial Armillary + Gargantua photon corona & warped accretion arcs
//  - Exploded / Lapisan (Image 2): 5 matte speckled spheres (01..05) fanned horizontally, with active node 05 glowing
import { isReducedMotion } from '../core/reduced-motion.js';

const PARTICLE_COUNT = 1650;

const FINISH_ACCENTS = {
  chalk: '224, 122, 95',  // Authentic HanzzWiki terracotta coral (#E07A5F)
  sage: '122, 145, 109',  // Muted sage green
  butter: '206, 143, 64', // Warm ochre amber
};

const FINISH_ACCENT_TUPLES = {
  chalk: [224, 122, 95],
  sage: [122, 145, 109],
  butter: [206, 143, 64],
};

// Pre-compute deterministic grain dots once per seed so render() never allocates or calls Math.sqrt
const GRAIN_CACHE = new Map();
function getGrainDots(seed, count) {
  const key = `${seed}_${count}`;
  if (GRAIN_CACHE.has(key)) return GRAIN_CACHE.get(key);
  const rand = mulberry32(seed);
  const arr = [];
  for (let g = 0; g < count; g += 1) {
    const angle = rand() * Math.PI * 2;
    const rNorm = Math.sqrt(rand());
    const size = 0.8 + rand() * 1.1;
    const dir = g % 2 === 0 ? 1 : -1;
    const isAcc = g % 9 === 0;
    arr.push({ angle, rNorm, size, dir, isAcc });
  }
  GRAIN_CACHE.set(key, arr);
  return arr;
}

function mulberry32(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSphere() {
  const rand = mulberry32(0x11aa22);
  const out = [];
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    if (i < PARTICLE_COUNT * 0.7) {
      const a = rand() * Math.PI * 2;
      const r = 0.32 + Math.pow(rand(), 0.75) * 0.56;
      out.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r * 0.16 + (rand() - 0.5) * 0.04,
        z: Math.sin(a) * r * 0.42,
        size: 0.8 + rand() * 0.95,
        accent: r < 0.52 || rand() > 0.55 ? 1 : 0.12,
      });
    } else {
      const a = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 0.48 + rand() * 0.46;
      out.push({
        x: r * Math.sin(phi) * Math.cos(a),
        y: r * Math.sin(phi) * Math.sin(a),
        z: r * Math.cos(phi),
        size: 0.75 + rand() * 0.75,
        accent: rand() > 0.65 ? 0.9 : 0.1,
      });
    }
  }
  return out;
}

// Balanced Asymmetric Celestial Armillary: 7 exact rings from HanzzWiki NeuralCoreOrb.tsx
const ARMILLARY_RINGS = [
  { rx: 1.12, ry: 0.62, rot: -0.62, dir: -1, speed: 0.08, dash: [2, 5], width: 0.85, tone: 'muted' },
  { rx: 0.96, ry: 0.72, rot: 0.48, dir: 1, speed: 0.06, dash: [], width: 0.75, tone: 'muted', ticks: 36 },
  { rx: 1.08, ry: 0.08, rot: -1.26, dir: -1, speed: 0.22, dash: [], width: 1.75, tone: 'accent', dot: true },
  { rx: 0.88, ry: 0.44, rot: 0.28, dir: -1, speed: 0.16, dash: [], width: 1.25, tone: 'ink', dot: true },
  { rx: 0.68, ry: 0.34, rot: -0.46, dir: 1, speed: 0.24, dash: [10, 7], width: 0.95, tone: 'accent' },
  { rx: 0.4, ry: 0.24, rot: 0.84, dir: -1, speed: 0.32, dash: [6, 5], width: 0.9, tone: 'muted', dot: true },
  { rx: 1.1, ry: 0.1, rot: 0, dir: 1, speed: 0.14, dash: [], width: 1.85, tone: 'ink' },
];

// Reusable Gargantua sphere renderer (matte obsidian core + clipped grain + active corona/warped disk)
function drawBlackHoleSphere(ctx, x, y, r, opts) {
  const { t, ringPhase, thinkP, alpha, accentRgb, grainSeed, grainCount } = opts;
  if (alpha < 0.01 || r < 1) return;

  ctx.save();
  ctx.translate(x, y);

  // 1. Charged gradient accretion corona & back warped disk arcs when active
  if (thinkP > 0.01) {
    const tp = thinkP * alpha;

    // Subtle concentric pre-burst pulse waves radiating outward
    for (let w = 0; w < 2; w += 1) {
      const waveCycle = (t * 0.58 + w * 0.5) % 1;
      const waveR = r * (1.1 + waveCycle * 1.65);
      const waveAlpha = (1 - waveCycle) * 0.28 * tp;
      ctx.strokeStyle = `rgba(${accentRgb}, ${waveAlpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, 1.25 - waveCycle * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, waveR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Back radial event-horizon gradient corona
    const coronaR = r * (1.92 + Math.sin(t * 4.2) * 0.08);
    const coronaGrad = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, coronaR);
    coronaGrad.addColorStop(0, `rgba(255, 224, 186, ${(0.88 * tp).toFixed(3)})`);
    coronaGrad.addColorStop(0.24, `rgba(${accentRgb}, ${(0.72 * tp).toFixed(3)})`);
    coronaGrad.addColorStop(0.58, `rgba(120, 48, 30, ${(0.28 * tp).toFixed(3)})`);
    coronaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coronaGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coronaR, 0, Math.PI * 2);
    ctx.fill();

    // Tilted warped accretion disk arcs (behind horizon)
    ctx.save();
    ctx.rotate(-0.24 + Math.sin(ringPhase * 0.35) * 0.06);
    const diskRx = r * 2.15;
    const diskRy = r * 0.48;
    const diskGrad = ctx.createLinearGradient(-diskRx, 0, diskRx, 0);
    diskGrad.addColorStop(0, 'rgba(224, 122, 95, 0)');
    diskGrad.addColorStop(0.22, `rgba(${accentRgb}, ${(0.62 * tp).toFixed(3)})`);
    diskGrad.addColorStop(0.5, `rgba(255, 232, 200, ${(0.92 * tp).toFixed(3)})`);
    diskGrad.addColorStop(0.78, `rgba(${accentRgb}, ${(0.62 * tp).toFixed(3)})`);
    diskGrad.addColorStop(1, 'rgba(224, 122, 95, 0)');
    ctx.strokeStyle = diskGrad;
    ctx.lineWidth = Math.max(1.8, r * 0.065);
    ctx.beginPath();
    ctx.ellipse(0, 0, diskRx, diskRy, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = Math.max(0.9, r * 0.028);
    ctx.beginPath();
    ctx.ellipse(0, 0, diskRx * 1.16, diskRy * 1.28, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Central matte obsidian sphere core
  const coreGrad = ctx.createRadialGradient(0, 0, r * 0.32, 0, 0, r);
  coreGrad.addColorStop(0, `rgba(10, 10, 12, ${alpha.toFixed(3)})`);
  coreGrad.addColorStop(
    0.76,
    `rgba(${Math.round(18 + thinkP * 22)}, ${Math.round(16 + thinkP * 4)}, 18, ${alpha.toFixed(3)})`
  );
  coreGrad.addColorStop(
    1,
    thinkP > 0.02
      ? `rgba(235, 138, 98, ${Math.min(1, alpha * (0.25 + thinkP * 0.72)).toFixed(3)})`
      : `rgba(18, 18, 20, ${alpha.toFixed(3)})`
  );
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp photon-ring rim when active
  if (thinkP > 0.02) {
    ctx.strokeStyle = `rgba(255, 224, 188, ${(alpha * thinkP * 0.85).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fine clipped matte particle grain inside the sphere (cached, zero per-frame allocations)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  const grainDots = getGrainDots(grainSeed, grainCount);
  const swirl = t * 0.08 + ringPhase * 0.45 * thinkP;
  for (let g = 0; g < grainDots.length; g += 1) {
    const gd = grainDots[g];
    const ga = gd.angle + swirl * gd.dir;
    const gr = gd.rNorm * r;
    const gx = Math.cos(ga) * gr;
    const gy = Math.sin(ga) * gr;
    const invEdge = 1 - gd.rNorm;
    ctx.fillStyle = gd.isAcc
      ? `rgba(${accentRgb}, ${(alpha * (0.28 + invEdge * 0.24 + thinkP * 0.28)).toFixed(3)})`
      : `rgba(215, 212, 206, ${(alpha * (0.06 + invEdge * 0.14)).toFixed(3)})`;
    ctx.fillRect(gx, gy, gd.size, gd.size);
  }
  ctx.restore();

  // 3. Front-side accretion disk stream crossing over the equator when active
  if (thinkP > 0.01) {
    const tp = thinkP * alpha;
    ctx.save();
    ctx.rotate(-0.24 + Math.sin(ringPhase * 0.35) * 0.06);
    const diskRx = r * 2.15;
    const diskRy = r * 0.48;
    const diskFrontGrad = ctx.createLinearGradient(-diskRx, 0, diskRx, 0);
    diskFrontGrad.addColorStop(0, 'rgba(224, 122, 95, 0)');
    diskFrontGrad.addColorStop(0.2, `rgba(${accentRgb}, ${(0.72 * tp).toFixed(3)})`);
    diskFrontGrad.addColorStop(0.5, `rgba(255, 236, 208, ${(0.95 * tp).toFixed(3)})`);
    diskFrontGrad.addColorStop(0.8, `rgba(${accentRgb}, ${(0.72 * tp).toFixed(3)})`);
    diskFrontGrad.addColorStop(1, 'rgba(224, 122, 95, 0)');
    ctx.strokeStyle = diskFrontGrad;
    ctx.lineWidth = Math.max(2.0, r * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, 0, diskRx, diskRy, 0, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 218, 178, ${(0.58 * tp).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.85, r * 0.025);
    ctx.beginPath();
    ctx.ellipse(0, 0, diskRx * 1.16, diskRy * 1.28, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function createSpeaker(container, { size = 420, finish = 'chalk' } = {}) {
  const scene = document.createElement('div');
  scene.className = 'speaker-scene';

  const shadowWrap = document.createElement('div');
  shadowWrap.className = 'speaker-shadow';
  const ambientShadow = document.createElement('div');
  ambientShadow.className = 'speaker-shadow__ambient';
  shadowWrap.appendChild(ambientShadow);

  const floatWrap = document.createElement('div');
  floatWrap.className = 'speaker-float';
  const canvas = document.createElement('canvas');
  canvas.className = 'bh-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  floatWrap.appendChild(canvas);
  scene.append(shadowWrap, floatWrap);

  container.innerHTML = '';
  container.appendChild(scene);

  const ctx = canvas.getContext('2d');
  const particles = generateSphere();

  let width = size;
  let currentFinish = finish || 'chalk';
  let time = 0;
  let ringPhase = 0;
  let thinkProgress = 0;
  const nodeWeights = [1, 0, 0, 0, 0, 0];
  let lastNow = performance.now();
  let lastFloatTransform = '';

  const pointer = { x: 0, y: 0, active: false };
  scene.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  });
  scene.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  function setSize(nextSize) {
    width = nextSize;
    scene.style.setProperty('--spk-w', `${width}px`);
  }

  function setFinish(nextFinish) {
    if (nextFinish && FINISH_ACCENTS[nextFinish]) {
      currentFinish = nextFinish;
    }
  }

  setSize(size);

  const state = {
    rotateX: 0,
    rotateY: 0,
    explode: 0,
    scale: 1,
    floatY: 0,
    light: [-0.42, -0.62, 0.66],
    level: 0,
    active: false,
    activeLayer: 0,
  };

  function render() {
    if (!ctx) return;

    const now = performance.now();
    // Clamp dt tightly to avoid jump/stutter after browser idle
    const dt = Math.min(0.033, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    const reduceMotion = isReducedMotion();
    const e = Math.max(0, Math.min(1, state.explode));
    const lvl = Math.max(0, Math.min(1, state.level));
    const targetThink = state.active || lvl > 0.02 ? 1 : 0;

    if (reduceMotion) {
      thinkProgress = targetThink;
    } else {
      const k = 1 - Math.exp(-4.5 * dt);
      thinkProgress += (targetThink - thinkProgress) * k;
      if (Math.abs(targetThink - thinkProgress) < 0.002) thinkProgress = targetThink;
      time += dt;
      ringPhase += dt * (1 + thinkProgress * 2.15 + lvl * 1.1);
    }

    const floatT = `translate3d(0, ${(state.floatY + lvl * 0.6).toFixed(2)}px, 0) scale(${state.scale.toFixed(4)})`;
    if (floatT !== lastFloatTransform) {
      floatWrap.style.transform = floatT;
      lastFloatTransform = floatT;
    }

    // Crisp HiDPI backing canvas (pad slightly so wide outer orbits never clip)
    const maxDpr = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4 ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const drawSize = Math.max(240, width);
    if (canvas.width !== Math.round(drawSize * dpr) || canvas.height !== Math.round(drawSize * dpr)) {
      canvas.width = Math.round(drawSize * dpr);
      canvas.height = Math.round(drawSize * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, drawSize, drawSize);

    const inkRgb = '28, 26, 23';
    const accentRgb = FINISH_ACCENTS[currentFinish] || FINISH_ACCENTS.chalk;
    const cx = drawSize / 2;
    const cy = drawSize / 2;
    const baseRadius = drawSize * 0.41;

    // 1. Asymmetric Celestial Armillary (7 rings from HanzzWiki NeuralCoreOrb.tsx)
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < ARMILLARY_RINGS.length; i += 1) {
      const rg = ARMILLARY_RINGS[i];
      ctx.save();
      const angle =
        rg.rot +
        ringPhase * rg.speed * rg.dir * 0.65 +
        Math.sin(ringPhase * (0.28 + rg.speed) + rg.rot * 3.1) * 0.08 * rg.dir;
      ctx.rotate(angle);

      const breatheY = 1 + Math.sin(ringPhase * (0.4 + rg.speed * 0.9) + rg.rot * 2.3) * 0.14;
      ctx.scale(1, breatheY);

      ctx.strokeStyle =
        rg.tone === 'accent'
          ? `rgba(${accentRgb}, 0.78)`
          : rg.tone === 'ink'
            ? `rgba(${inkRgb}, 0.68)`
            : `rgba(${inkRgb}, 0.32)`;
      ctx.lineWidth = rg.width;
      ctx.setLineDash(rg.dash);
      if (rg.dash.length > 0) {
        ctx.lineDashOffset = -ringPhase * rg.speed * 34 * rg.dir;
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, baseRadius * rg.rx, baseRadius * rg.ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (rg.ticks) {
        ctx.setLineDash([]);
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = `rgba(${inkRgb}, 0.38)`;
        for (let k = 0; k < rg.ticks; k += 1) {
          const a = (k / rg.ticks) * Math.PI * 2 + ringPhase * rg.speed * 0.8 * rg.dir;
          const inner = k % 4 === 0 ? 0.925 : 0.968;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * baseRadius * rg.rx * inner, Math.sin(a) * baseRadius * rg.ry * inner);
          ctx.lineTo(Math.cos(a) * baseRadius * rg.rx * 1.015, Math.sin(a) * baseRadius * rg.ry * 1.015);
          ctx.stroke();
        }
      }

      if (rg.dot) {
        ctx.setLineDash([]);
        const da = ringPhase * rg.speed * 1.85 * rg.dir;
        ctx.fillStyle = rg.tone === 'accent' ? `rgba(${accentRgb}, 0.95)` : `rgba(${inkRgb}, 0.86)`;
        ctx.beginPath();
        ctx.arc(Math.cos(da) * baseRadius * rg.rx, Math.sin(da) * baseRadius * rg.ry, 2.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Equatorial particle accretion belt + airy outer dust shell (exact HanzzWiki math)
    const angleY = ringPhase * 0.228;
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const chargedPulse =
      Math.sin(time * 2.8) * 0.024 * thinkProgress +
      Math.sin(time * 7.5) * 0.008 * thinkProgress;
    const breathe = 1 + Math.sin(time * 1.8) * 0.018 + chargedPulse;

    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      if (thinkProgress < 0.35 && i % 2 !== 0) continue;
      const p = particles[i];
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;
      const tension = 1 + thinkProgress * (0.045 + Math.sin(time * 5.2 + i * 0.13) * 0.018);

      let px = cx + x1 * baseRadius * breathe * tension;
      let py = cy + p.y * baseRadius * breathe * tension;

      if (pointer.active) {
        const dx = px - pointer.x;
        const dy = py - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 64 && dist > 1) {
          const push = (1 - dist / 64) * 8;
          px += (dx / dist) * push;
          py += (dy / dist) * push;
        }
      }

      const depth = 0.56 + (z1 + 1) * 0.24;
      const isAcc = p.accent > 0.5;
      const baseOp = isAcc ? 0.5 + thinkProgress * 0.34 : 0.3 + thinkProgress * 0.2;
      const alpha = baseOp * depth;

      ctx.fillStyle = isAcc
        ? `rgba(${accentRgb}, ${alpha.toFixed(3)})`
        : `rgba(${inkRgb}, ${alpha.toFixed(3)})`;
      ctx.fillRect(px - p.size * 0.5, py - p.size * 0.5, p.size, p.size);
    }

    // 4. Exploded 6-sphere horizontal menu row (01..06 matching HanzzWiki menus)
    //    Active Gargantua glow steps sequentially from 01 -> 06 according to state.activeLayer
    const activeIdx = Math.max(0, Math.min(5, state.activeLayer | 0));
    const corePulse =
      Math.sin(time * 1.7) * 0.014 +
      Math.sin(time * 3.4) * 0.032 * thinkProgress +
      Math.sin(time * 9.5) * 0.009 * thinkProgress;
    const baseCoreR = baseRadius * (0.215 + thinkProgress * 0.026) * (1 + corePulse);
    const shiftX = pointer.active ? ((pointer.x - drawSize / 2) / drawSize) * 8 : 0;
    const shiftY = pointer.active ? ((pointer.y - drawSize / 2) / drawSize) * 8 : 0;

    if (e > 0.01) {
      const menuNodes = [
        { id: '01', x: -baseRadius * 0.98 * e, r: baseRadius * 0.115, seed: 0x10101, count: 60 },
        { id: '02', x: -baseRadius * 0.59 * e, r: baseRadius * 0.135, seed: 0x20202, count: 80 },
        { id: '03', x: -baseRadius * 0.20 * e, r: baseRadius * 0.155, seed: 0x30303, count: 100 },
        { id: '04', x: baseRadius * 0.20 * e,  r: baseRadius * 0.155, seed: 0x40404, count: 100 },
        { id: '05', x: baseRadius * 0.59 * e,  r: baseRadius * 0.135, seed: 0x50505, count: 80 },
        { id: '06', x: baseRadius * 0.98 * e,  r: baseRadius * 0.125, seed: 0x60606, count: 75 },
      ];

      // Smooth fade from assembled single sphere into the 6 horizontal menu nodes
      const centerAlpha = Math.max(0, 1 - e * 1.8);
      if (centerAlpha > 0.01) {
        drawBlackHoleSphere(ctx, cx + shiftX * 0.3, cy + shiftY * 0.3, baseCoreR * (1 - e * 0.15), {
          t: time,
          ringPhase,
          thinkP: thinkProgress,
          alpha: centerAlpha,
          accentRgb,
          grainSeed: 0x4d4154,
          grainCount: 220,
        });
      }

      const nodeAlpha = Math.min(1, e * 1.35);
      const labelAlpha = Math.max(0, Math.min(1, (e - 0.32) / 0.42));

      // Frame-rate independent smooth cross-fade weights for each layer (01..06)
      const wk = reduceMotion ? 1 : 1 - Math.exp(-6.5 * dt);
      for (let i = 0; i < menuNodes.length; i += 1) {
        const goal = i === activeIdx ? 1 : 0;
        nodeWeights[i] += (goal - nodeWeights[i]) * wk;
        if (Math.abs(goal - nodeWeights[i]) < 0.002) nodeWeights[i] = goal;
      }

      // Draw ordered by weight so the emerging active sphere glides cleanly above neighbors
      const order = [0, 1, 2, 3, 4, 5].sort((a, b) => nodeWeights[a] - nodeWeights[b]);
      const accParts = FINISH_ACCENT_TUPLES[currentFinish] || FINISH_ACCENT_TUPLES.chalk;

      for (let k = 0; k < order.length; k += 1) {
        const i = order[k];
        const w = nodeWeights[i];
        const wEase = w * w * (3 - 2 * w); // smoothstep for velvety acceleration/deceleration
        const n = menuNodes[i];
        const nodeR = n.r * (0.45 + 0.55 * e) * (1.0 + 0.18 * wEase);
        const nodeX = cx + n.x;
        const nodeY = cy - 7 * wEase * e;

        drawBlackHoleSphere(ctx, nodeX, nodeY, nodeR, {
          t: time,
          ringPhase,
          thinkP: wEase * Math.max(0.95, thinkProgress) * e,
          alpha: nodeAlpha,
          accentRgb,
          grainSeed: n.seed,
          grainCount: n.count,
        });

        if (labelAlpha > 0.01) {
          const rCol = Math.round(28 + (accParts[0] - 28) * wEase);
          const gCol = Math.round(26 + (accParts[1] - 26) * wEase);
          const bCol = Math.round(23 + (accParts[2] - 23) * wEase);
          const lOp = labelAlpha * (0.55 + 0.45 * wEase);
          ctx.save();
          ctx.font = wEase > 0.5 ? '600 11px "IBM Plex Mono", monospace' : '500 11px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${lOp.toFixed(3)})`;
          ctx.fillText(n.id, nodeX, nodeY + nodeR + 20);
          ctx.restore();
        }
      }
    } else {
      // Assembled single black hole orb
      drawBlackHoleSphere(ctx, cx + shiftX * 0.3, cy + shiftY * 0.3, baseCoreR, {
        t: time,
        ringPhase,
        thinkP: thinkProgress,
        alpha: 1,
        accentRgb,
        grainSeed: 0x4d4154,
        grainCount: 220,
      });
    }

    // Match oversized equatorial ring exact front half crossing IN FRONT of sphere core 03
    if (e < 0.3) {
      const eqAlpha = 1 - e / 0.3;
      const eqSpeed = 0.14;
      const eqAngle =
        ringPhase * eqSpeed * 0.65 +
        Math.sin(ringPhase * (0.28 + eqSpeed)) * 0.08;
      const eqBreatheY = 1 + Math.sin(ringPhase * (0.4 + eqSpeed * 0.9)) * 0.14;
      ctx.save();
      ctx.translate(cx + shiftX * 0.3, cy + shiftY * 0.3);
      ctx.rotate(eqAngle);
      ctx.scale(1, eqBreatheY);
      ctx.strokeStyle = `rgba(${inkRgb}, ${(0.72 * eqAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseRadius * 1.1, baseRadius * 0.1, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }
  }

  render();

  return {
    el: scene,
    state,
    setSize,
    setFinish,
    render,
    destroy() {
      container.innerHTML = '';
    },
  };
}
