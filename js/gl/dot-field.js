// Raw WebGL fragment shader dot field on a single full-screen triangle
import { isReducedMotion } from '../core/reduced-motion.js';

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform vec2 u_res;
uniform float u_dpr;
uniform float u_cell;
uniform vec2 u_center;
uniform vec2 u_mouse;
uniform float u_mouseAmt;
uniform float u_time;
uniform float u_playAmt;
uniform float u_level;
uniform float u_kickAge;
uniform float u_burstAge;

void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_dpr;
  vec2 cellIdx = floor(px / u_cell);
  vec2 cellCenter = (cellIdx + 0.5) * u_cell;
  vec2 local = (px - cellCenter) / u_cell;
  float distInCell = length(local);

  float d = length(cellCenter - u_center);
  float dMouse = length(cellCenter - u_mouse);

  // Idle slow breathing ring
  float idleWave = (0.5 + 0.5 * sin(d * 0.010 - u_time * 1.1)) * exp(-d * 0.0014);

  // Load burst ring
  float burstEnv = 0.0;
  if (u_burstAge >= 0.0 && u_burstAge < 1.35) {
    float bRadius = u_burstAge * 1300.0;
    float bWidth = 4.5 * u_cell;
    float bd = (d - bRadius) / bWidth;
    burstEnv = exp(-bd * bd) * max(0.0, 1.0 - u_burstAge / 1.25);
  }

  // Playing travelling ripple + sharp kick ring
  float ripple = pow(max(sin(d * 0.018 - u_time * 4.2), 0.0), 4.0) * u_level;
  float kickRing = 0.0;
  if (u_kickAge >= 0.0 && u_kickAge < 1.0) {
    float kRadius = u_kickAge * 900.0;
    float kWidth = 3.2 * u_cell;
    float kd = (d - kRadius) / kWidth;
    kickRing = exp(-kd * kd) * max(0.0, 1.0 - u_kickAge * 1.25) * u_level;
  }

  // Cursor proximity swell
  float mouseProx = smoothstep(8.0 * u_cell, 0.0, dMouse) * u_mouseAmt;

  float energy = max(burstEnv, u_playAmt * (ripple * 0.9 + kickRing));
  float dotRadius = 0.07 + 0.19 * clamp(energy + idleWave * 0.16 + mouseProx * 0.45, 0.0, 1.0);
  float mask = smoothstep(dotRadius + 0.055, dotRadius - 0.035, distInCell);

  vec3 ink = vec3(0.106, 0.102, 0.094);
  vec3 cobalt = vec3(0.878, 0.478, 0.373);
  float cobaltMix = clamp((u_playAmt * kickRing + burstEnv * 0.7) * 1.15, 0.0, 1.0);
  vec3 col = mix(ink, cobalt, cobaltMix);

  float alpha = 0.07 + idleWave * 0.12 + energy * 0.58 + mouseProx * 0.18;
  alpha = clamp(alpha, 0.0, 0.78) * mask;

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function createDotField(canvas, deps) {
  const { sound, getCenter } = deps;
  if (!canvas) {
    return { triggerBurst() {}, setMouse() {}, destroy() {} };
  }

  let gl = null;
  let program = null;
  let buf = null;
  let uniforms = {};
  let contextLost = false;
  let visible = true;
  let width = 1;
  let height = 1;
  let dpr = 1;

  let playAmt = 0;
  let mouseX = -999;
  let mouseY = -999;
  let mouseTargetAmt = 0;
  let mouseAmt = 0;
  let burstStartMs = -1;
  let startMs = performance.now();
  let drawnStatic = false;

  function initGL() {
    gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: 'default',
    });
    if (!gl) return false;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;

    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    // Full-screen triangle
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    uniforms = {
      res: gl.getUniformLocation(program, 'u_res'),
      dpr: gl.getUniformLocation(program, 'u_dpr'),
      cell: gl.getUniformLocation(program, 'u_cell'),
      center: gl.getUniformLocation(program, 'u_center'),
      mouse: gl.getUniformLocation(program, 'u_mouse'),
      mouseAmt: gl.getUniformLocation(program, 'u_mouseAmt'),
      time: gl.getUniformLocation(program, 'u_time'),
      playAmt: gl.getUniformLocation(program, 'u_playAmt'),
      level: gl.getUniformLocation(program, 'u_level'),
      kickAge: gl.getUniformLocation(program, 'u_kickAge'),
      burstAge: gl.getUniformLocation(program, 'u_burstAge'),
    };

    resize();
    return true;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.max(1, Math.round(rect.width * dpr));
    height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (gl) gl.viewport(0, 0, width, height);
    drawnStatic = false;
  }

  function renderFrame() {
    if (!gl || contextLost || !program) return;

    const now = performance.now();
    const targetPlay = sound.playing ? 1 : 0;
    playAmt += (targetPlay - playAmt) * 0.06;
    mouseAmt += (mouseTargetAmt - mouseAmt) * 0.1;

    const center = getCenter ? getCenter() : { x: width / (2 * dpr), y: height / (2 * dpr) };
    const cell = window.innerWidth < 700 ? 11 : 14;
    const burstAge = burstStartMs >= 0 ? (now - burstStartMs) / 1000 : -1;

    gl.useProgram(program);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.uniform2f(uniforms.res, width, height);
    gl.uniform1f(uniforms.dpr, dpr);
    gl.uniform1f(uniforms.cell, cell);
    gl.uniform2f(uniforms.center, center.x, center.y);
    gl.uniform2f(uniforms.mouse, mouseX, mouseY);
    gl.uniform1f(uniforms.mouseAmt, mouseAmt);
    gl.uniform1f(uniforms.time, (now - startMs) / 1000);
    gl.uniform1f(uniforms.playAmt, playAmt);
    gl.uniform1f(uniforms.level, sound.level);
    gl.uniform1f(uniforms.kickAge, sound.kickAge);
    gl.uniform1f(uniforms.burstAge, burstAge);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick() {
    if (!visible || document.hidden || contextLost || !gl) return;
    if (isReducedMotion()) {
      if (!drawnStatic) {
        renderFrame();
        drawnStatic = true;
      }
      return;
    }
    drawnStatic = false;
    renderFrame();
  }

  const onResize = () => resize();
  const onLost = (e) => {
    e.preventDefault();
    contextLost = true;
  };
  const onRestored = () => {
    contextLost = false;
    initGL();
  };

  window.addEventListener('resize', onResize, { passive: true });
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries[0] ? entries[0].isIntersecting : true;
      },
      { threshold: 0 }
    );
    io.observe(canvas);
  }

  if (initGL()) {
    gsap.ticker.add(tick);
  }

  return {
    triggerBurst() {
      if (isReducedMotion()) return;
      burstStartMs = performance.now();
    },
    setMouse(x, y, active) {
      mouseX = x;
      mouseY = y;
      mouseTargetAmt = active ? 1 : 0;
    },
    destroy() {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (io) io.disconnect();
    },
  };
}
