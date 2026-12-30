// Synthesised Web Audio API demo track + tactile dial detent clicks
const BPM = 100;
const BEAT_SEC = 60 / BPM; // 0.6s
const STEP_SEC = BEAT_SEC / 2; // eighth notes = 0.3s
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.08;

// Chords: Fmaj7, Dm9, Bbmaj7, C6
const CHORDS = [
  { root: 43.65, notes: [174.61, 220.0, 261.63, 329.63] },
  { root: 36.71, notes: [146.83, 174.61, 220.0, 329.63] },
  { root: 58.27, notes: [233.08, 293.66, 349.23, 440.0] },
  { root: 65.41, notes: [261.63, 329.63, 392.0, 440.0] },
];

export const VOICING_CURVES = {
  desk: {
    label: 'Desk',
    points: [-13, -7.5, -3.5, -1.5, -0.5, 0, 0.5, 1, 0.5, -0.5],
  },
  shelf: {
    label: 'Shelf',
    points: [-9.5, -4, -1, 0.5, 0.5, 0, 0.5, 1.5, 1.5, 0.5],
  },
  open: {
    label: 'Open room',
    points: [-6.5, -0.5, 2.5, 2.0, 0.5, 0, 0.5, 2.0, 2.5, 1.5],
  },
};

export function createHaldeSound() {
  let ctx = null;
  let masterGain = null;
  let lowShelf = null;
  let highShelf = null;
  let compressor = null;
  let noiseBuffer = null;

  let playing = false;
  let volume = 12; // 0..31
  let voicing = 'shelf';
  let timerId = null;
  let nextNoteTime = 0;
  let stepIndex = 0;

  let playStartMs = 0;
  let level = 0;
  let kickAge = 99;

  const listeners = new Set();

  function emit() {
    const snapshot = { playing, volume, voicing };
    listeners.forEach((fn) => fn(snapshot));
  }

  function normVol() {
    return Math.max(0, Math.min(1, volume / 31));
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    lowShelf = ctx.createBiquadFilter();
    highShelf = ctx.createBiquadFilter();
    compressor = ctx.createDynamicsCompressor();

    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 120;

    highShelf.type = 'highshelf';
    highShelf.frequency.value = 6000;

    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.16;

    masterGain.gain.value = 0;
    masterGain.connect(lowShelf);
    lowShelf.connect(highShelf);
    highShelf.connect(compressor);
    compressor.connect(ctx.destination);

    // Pre-generate 1s white noise buffer for hats & dial clicks
    const len = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    applyVoicingEQ();
    return ctx;
  }

  function applyVoicingEQ() {
    if (!lowShelf || !highShelf || !ctx) return;
    const curve = VOICING_CURVES[voicing] || VOICING_CURVES.shelf;
    // 50 Hz value is index 1; 10 kHz value is index 8
    const lowDb = curve.points[1] * 1.6;
    const highDb = curve.points[8] * 2.5;
    const now = ctx.currentTime;
    lowShelf.gain.setTargetAtTime(lowDb, now, 0.08);
    highShelf.gain.setTargetAtTime(highDb, now, 0.08);
  }

  function applyMasterGain() {
    if (!masterGain || !ctx) return;
    const v = normVol();
    const target = playing ? Math.pow(v, 1.6) * 0.9 : 0;
    masterGain.gain.cancelScheduledValues(ctx.currentTime);
    masterGain.gain.setTargetAtTime(target, ctx.currentTime, playing ? 0.02 : 0.025);
  }

  function scheduleKick(time) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.16);

    g.gain.setValueAtTime(0.9, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.42);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.45);
  }

  function scheduleBass(time, freq) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.32, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.55);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(time);
    osc.stop(time + 0.58);
  }

  function scheduleHat(time) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(time);
    src.stop(time + 0.045);
  }

  function schedulePad(time, notes) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;

    const padGain = ctx.createGain();
    const barDur = BEAT_SEC * 4;
    padGain.gain.setValueAtTime(0.001, time);
    padGain.gain.linearRampToValueAtTime(0.05, time + 0.35);
    padGain.gain.setValueAtTime(0.05, time + barDur - 0.45);
    padGain.gain.linearRampToValueAtTime(0.001, time + barDur);

    filter.connect(padGain);
    padGain.connect(masterGain);

    notes.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + barDur + 0.05);
    });
  }

  function scheduler() {
    if (!playing || !ctx) return;
    while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
      const stepInBar = stepIndex % 8;
      const barIndex = Math.floor(stepIndex / 8) % CHORDS.length;
      const chord = CHORDS[barIndex];

      // Kick on every beat (0, 2, 4, 6)
      if (stepInBar % 2 === 0) {
        scheduleKick(nextNoteTime);
      } else {
        // Off-beat hat (1, 3, 5, 7)
        scheduleHat(nextNoteTime);
      }

      // Sine bass on beat 1 (0) and the "and" of 3 (5)
      if (stepInBar === 0 || stepInBar === 5) {
        scheduleBass(nextNoteTime, chord.root);
      }

      // Soft triangle pad per bar
      if (stepInBar === 0) {
        schedulePad(nextNoteTime, chord.notes);
      }

      nextNoteTime += STEP_SEC;
      stepIndex++;
    }
  }

  function startPlayback() {
    const audioCtx = ensureContext();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    playing = true;
    playStartMs = performance.now();
    if (audioCtx) {
      stepIndex = 0;
      nextNoteTime = audioCtx.currentTime + 0.04;
      applyMasterGain();
      clearInterval(timerId);
      timerId = setInterval(scheduler, LOOKAHEAD_MS);
    }
    emit();
  }

  function stopPlayback() {
    playing = false;
    clearInterval(timerId);
    timerId = null;
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0, now + 0.08);
    }
    emit();
  }

  function toggle() {
    if (playing) stopPlayback();
    else startPlayback();
  }

  function setVolume(nextVal) {
    const clamped = Math.max(0, Math.min(31, Math.round(nextVal)));
    if (clamped === volume) return;
    volume = clamped;
    applyMasterGain();
    emit();
  }

  function setVoicing(nextVoicing) {
    if (!VOICING_CURVES[nextVoicing] || nextVoicing === voicing) return;
    voicing = nextVoicing;
    applyVoicingEQ();
    emit();
  }

  // Tactile detent click played even when music is paused
  function playClick(val, isEndStop = false) {
    const audioCtx = ensureContext();
    if (!audioCtx || !noiseBuffer) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isEndStop ? 1150 : 2200 + (val / 31) * 900;
    bp.Q.value = isEndStop ? 3.2 : 5.5;

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(isEndStop ? 0.16 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

    src.connect(bp);
    bp.connect(g);
    g.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.016);
  }

  // Visual clock driven purely by performance.now()
  function tick() {
    if (!playing) {
      level *= 0.82;
      if (level < 0.002) level = 0;
      kickAge = 99;
      return;
    }

    const elapsedSec = (performance.now() - playStartMs) / 1000;
    kickAge = elapsedSec % BEAT_SEC;
    const v = normVol();
    level = Math.exp(-kickAge * 7) * (0.35 + v * 0.65);
  }

  return {
    get playing() {
      return playing;
    },
    get volume() {
      return volume;
    },
    get voicing() {
      return voicing;
    },
    get level() {
      return level;
    },
    get kickAge() {
      return kickAge;
    },
    toggle,
    setVolume,
    setVoicing,
    playClick,
    tick,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      stopPlayback();
      listeners.clear();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
