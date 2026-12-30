import { TILE_PX, type BiomeId, type Dir } from './types';
import { BIOME_PALETTES } from './palettes';
import { compositePaperGrain } from './paper';

const TAU = Math.PI * 2;
const DURATION_MS = 420;
const MAX_WAVE_PIXELS = 1280 * 720;
const LOW_POWER_MAX_PIXELS = 854 * 480;
const DEFAULT_TINT_HEX = '#f0d4a4';

export interface RippleTarget {
  crossings: number;
  entryDir: Dir;
  px: number;
  py: number;
  room: { cols: number; rows: number; biome: BiomeId };
  render(): void;
  update(dt: number): void;
  inputDir?(dir: Dir): void;
  isReducedMotion?: () => boolean;
  isLowPower?: () => boolean;
  onRippleStart?: () => void;
}

type RGB = [number, number, number];

interface ActiveWave {
  start: number;
  room: object;
  /** Origin normalized to [0..1] in top-left canvas UV space. */
  ox: number;
  oy: number;
  /** Snapshot-space pixel coordinates for Canvas 2D fallback. */
  sx: number;
  sy: number;
  /** Main canvas pixel size at capture time (cancels cleanly on resize). */
  canvasW: number;
  canvasH: number;
  /** Incoming region's watercolor tint color in normalized [0..1] RGB. */
  tint: RGB;
  /** Deterministic phase seed unique to each doorway crossing. */
  seed: number;
  lowPower: boolean;
}

interface GLPipeline {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
  quadBuffer: WebGLBuffer;
  oldTex: WebGLTexture;
  newTex: WebGLTexture;
  uOld: WebGLUniformLocation | null;
  uNew: WebGLUniformLocation | null;
  uOrigin: WebGLUniformLocation | null;
  uProgress: WebGLUniformLocation | null;
  uAspect: WebGLUniformLocation | null;
  uTint: WebGLUniformLocation | null;
  uSeed: WebGLUniformLocation | null;
  posLoc: number;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;

void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * Bleeding watercolor ink refraction shader:
 * - Organic multi-lobe wavefront echoing wet ink spreading across cotton rag paper
 * - Subtle procedural cold-press paper-tooth crest modulation
 * - Restrained warm/cool chromatic fringe & dried capillary backrun ring
 * - Biome watercolor tint glaze softly bridging outgoing & incoming chambers
 */
const FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uOld;
uniform sampler2D uNew;
uniform vec2 uOrigin;
uniform float uProgress;
uniform float uAspect;
uniform vec3 uTint;
uniform float uSeed;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  if (p >= 0.996) {
    gl_FragColor = texture2D(uNew, vUv);
    return;
  }

  vec2 delta = vUv - uOrigin;
  vec2 ad = vec2(delta.x * uAspect, delta.y);
  float dist = length(ad);
  vec2 radDir = dist > 0.0001 ? (ad / dist) : vec2(0.0, 0.0);
  vec2 uvDir = vec2(radDir.x / max(uAspect, 0.0001), radDir.y);

  // Furthest viewport corner guarantees complete reveal cleanly before p = 1.
  float maxDx = max(uOrigin.x, 1.0 - uOrigin.x) * uAspect;
  float maxDy = max(uOrigin.y, 1.0 - uOrigin.y);
  float maxDist = length(vec2(maxDx, maxDy));

  float angle = dist > 0.0001 ? atan(ad.y, ad.x) : 0.0;

  // Multi-lobe organic watercolor ink front (never a sterile geometric circle).
  float lobe =
    0.030 * sin(angle * 3.0 + uSeed * 1.9 + p * 1.6) +
    0.020 * cos(angle * 5.0 - uSeed * 2.7 + p * 2.2) +
    0.013 * sin(angle * 8.0 + uSeed * 0.8 - p * 1.4) +
    0.007 * cos(angle * 13.0 - uSeed * 3.4);

  // Delicate cotton-rag paper tooth perturbing the capillary ink bleed edge.
  vec2 grainCoord = vUv * vec2(uAspect * 18.0, 18.0);
  float paperFbm =
    vnoise(grainCoord) * 0.56 +
    vnoise(grainCoord * 2.7 + vec2(4.1, 7.3)) * 0.28 +
    vnoise(grainCoord * 6.4 - vec2(1.9, 3.2)) * 0.16;
  float paperEdge = (paperFbm - 0.5) * 0.068;

  // Subtle growth ramp so lobes bloom gently outward with the wet pigment front.
  float lobeEnv = smoothstep(0.0, 0.18, p) * (1.0 - smoothstep(0.76, 1.0, p));
  float ease = 1.0 - pow(1.0 - p, 1.95);
  float band = 0.078;
  float radius = mix(-band * 0.4, maxDist + band * 3.0, ease);

  float organicDist = dist - (lobe * 1.15 + paperEdge) * (0.45 + 0.55 * lobeEnv);

  // Smooth fade-in and crisp settle out.
  float intro = smoothstep(0.0, 0.06, p);
  float outro = 1.0 - smoothstep(0.75, 0.99, p);
  float fade = intro * outro;

  // Primary wet pigment meniscus wave.
  float d1 = organicDist - radius;
  float env1 = exp(-(d1 * d1) / (band * band * 0.46));
  float slope1 = -(d1 / (band * 0.68)) * env1;

  // Trailing secondary watercolor wash ring echoing softly behind.
  float r2 = radius - band * 2.15;
  float d2 = organicDist - r2;
  float band2 = band * 0.62;
  float env2 = exp(-(d2 * d2) / (band2 * band2 * 0.48));
  float slope2 = -(d2 / (band2 * 0.72)) * env2;
  float echoFade = fade * smoothstep(0.08, 0.25, p) * 0.65;

  // Organic wet-ink reveal mask transitioning from outgoing to incoming chamber.
  float reveal = 1.0 - smoothstep(-band * 0.34, band * 0.36, d1);

  // Soft liquid lens displacement along the organic bleeding front.
  float dispOld = (slope1 * 0.018) * fade;
  float dispNew = (slope1 * 0.028 + slope2 * 0.010 * echoFade) * fade;

  vec2 oldUv = clamp(vUv + uvDir * dispOld, vec2(0.0), vec2(1.0));
  vec2 newUv = clamp(vUv - uvDir * dispNew, vec2(0.0), vec2(1.0));

  // Restrained chromatic fringe tightly confined to the wet meniscus crest.
  float ca = (env1 * 0.0046 + env2 * 0.0016 * echoFade) * fade;
  vec2 caOffset = uvDir * ca;

  vec3 oldCol = vec3(
    texture2D(uOld, clamp(oldUv + caOffset * 0.8, vec2(0.0), vec2(1.0))).r,
    texture2D(uOld, oldUv).g,
    texture2D(uOld, clamp(oldUv - caOffset * 0.8, vec2(0.0), vec2(1.0))).b
  );
  vec3 newCol = vec3(
    texture2D(uNew, clamp(newUv + caOffset, vec2(0.0), vec2(1.0))).r,
    texture2D(uNew, newUv).g,
    texture2D(uNew, clamp(newUv - caOffset, vec2(0.0), vec2(1.0))).b
  );

  vec3 color = mix(oldCol, newCol, reveal);

  // Warm/cool biome watercolor wash soaking along the transition margin.
  float washBand = (env1 * 0.24 + env2 * 0.11 * echoFade) * fade;
  vec3 washColor = mix(color, uTint, 0.62);
  color = mix(color, washColor, washBand);

  // Classic dried watercolor capillary backrun (delicate warm-ink darkening ring).
  float inkBand = (d1 + band * 0.18) / (band * 0.21);
  float capillary = exp(-(inkBand * inkBand)) * fade * (0.16 + 0.10 * paperFbm);
  vec3 inkTint = vec3(0.09, 0.075, 0.12);
  color = mix(color, inkTint, capillary);

  // Subtle cotton-rag grain glint riding the luminous outer crest.
  float crestDist = d1 / (band * 0.17);
  float toothMod = 0.72 + 0.42 * paperFbm;
  float crest = exp(-(crestDist * crestDist)) * fade * toothMod;
  float echoDist = d2 / (band2 * 0.26);
  float echoCrest = exp(-(echoDist * echoDist)) * echoFade * 0.28;

  vec3 crestLight = mix(uTint, vec3(0.98, 0.96, 0.90), 0.56);
  color += crestLight * crest * 0.36;
  color += uTint * echoCrest * 0.22;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

function hexToRgb(hex: string): RGB {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return [0.94, 0.83, 0.64];
}

function getBiomeTint(biome: BiomeId): RGB {
  const palette = BIOME_PALETTES[biome];
  return hexToRgb(palette?.rippleTint ?? DEFAULT_TINT_HEX);
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createWaveTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function createGLPipeline(glCanvas: HTMLCanvasElement): GLPipeline | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  };
  const gl = (glCanvas.getContext('webgl', attrs) ||
    glCanvas.getContext('experimental-webgl', attrs)) as WebGLRenderingContext | null;
  if (!gl || gl.isContextLost()) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const quadBuffer = gl.createBuffer();
  const oldTex = createWaveTexture(gl);
  const newTex = createWaveTexture(gl);
  if (!quadBuffer || !oldTex || !newTex) {
    if (quadBuffer) gl.deleteBuffer(quadBuffer);
    if (oldTex) gl.deleteTexture(oldTex);
    if (newTex) gl.deleteTexture(newTex);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );

  const posLoc = gl.getAttribLocation(program, 'aPos');
  gl.useProgram(program);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uOld = gl.getUniformLocation(program, 'uOld');
  const uNew = gl.getUniformLocation(program, 'uNew');
  gl.uniform1i(uOld, 0);
  gl.uniform1i(uNew, 1);

  return {
    canvas: glCanvas,
    gl,
    program,
    vs,
    fs,
    quadBuffer,
    oldTex,
    newTex,
    uOld,
    uNew,
    uOrigin: gl.getUniformLocation(program, 'uOrigin'),
    uProgress: gl.getUniformLocation(program, 'uProgress'),
    uAspect: gl.getUniformLocation(program, 'uAspect'),
    uTint: gl.getUniformLocation(program, 'uTint'),
    uSeed: gl.getUniformLocation(program, 'uSeed'),
    posLoc,
  };
}

function disposeGLPipeline(pipe: GLPipeline | null) {
  if (!pipe) return;
  const { gl } = pipe;
  if (!gl.isContextLost()) {
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(null);
    gl.deleteTexture(pipe.oldTex);
    gl.deleteTexture(pipe.newTex);
    gl.deleteBuffer(pipe.quadBuffer);
    gl.deleteProgram(pipe.program);
    gl.deleteShader(pipe.vs);
    gl.deleteShader(pipe.fs);
  }
}

function uploadTexture(
  gl: WebGLRenderingContext,
  tex: WebGLTexture,
  unit: number,
  source: HTMLCanvasElement
) {
  gl.activeTexture(unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}

function rgbToRgba(rgb: RGB, alpha: number): string {
  const r = Math.round(rgb[0] * 255);
  const g = Math.round(rgb[1] * 255);
  const b = Math.round(rgb[2] * 255);
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/** Traces an organic multi-lobe watercolor bleed contour centered at (0, 0). */
function traceInkBleedPath(
  c: CanvasRenderingContext2D,
  radius: number,
  seed: number,
  p: number
) {
  const steps = 40;
  const lobeScale = radius * (0.045 + 0.045 * Math.sin(p * Math.PI));
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const mod =
      Math.sin(a * 3 + seed * 1.9 + p * 1.6) * 0.5 +
      Math.cos(a * 5 - seed * 2.7 + p * 2.2) * 0.32 +
      Math.sin(a * 8 + seed * 0.8 - p * 1.4) * 0.18;
    const r = Math.max(0.5, radius + mod * lobeScale);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

/**
 * Upgraded Canvas 2D bleeding-watercolor fallback used when WebGL is unavailable
 * or its context is lost. Features organic multi-lobe ink bleed rings, capillary
 * backrun edge darkening, soft biome wash, and optional paper-grain texture.
 */
function refractFallback2D(
  c: CanvasRenderingContext2D,
  old: HTMLCanvasElement,
  next: HTMLCanvasElement,
  x: number,
  y: number,
  t: number,
  tint: RGB,
  seed: number,
  lowPower: boolean
) {
  const w = old.width;
  const h = old.height;
  const p = Math.max(0, Math.min(1, t));
  if (p >= 0.996) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(next, 0, 0);
    c.restore();
    return;
  }

  const span = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const band = Math.min(w, h) * 0.064;
  const ease = 1 - Math.pow(1 - p, 1.95);
  const radius = (span + band * 4.0) * ease;
  if (radius >= span + band * 3.2) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(next, 0, 0);
    c.restore();
    return;
  }

  const intro = Math.min(1, p / 0.06);
  const outro = p < 0.75 ? 1 : Math.max(0, 1 - (p - 0.75) / 0.24);
  const strength = intro * outro;

  c.save();
  c.setTransform(1, 0, 0, 1, x, y);
  c.imageSmoothingEnabled = true;
  c.drawImage(old, -x, -y);

  const organicLayer = (layer: HTMLCanvasElement, r: number, power: number, opacity = 1) => {
    if (r <= 1) return;
    c.save();
    traceInkBleedPath(c, r, seed, p);
    c.clip();
    const s = 1 + power * strength;
    c.scale(s, s);
    c.globalAlpha = opacity;
    c.drawImage(layer, -x, -y);
    c.restore();
  };

  // Gentle organic bleeding wash layering outgoing & incoming rooms
  organicLayer(old, radius + band * 0.65, 0.018);
  organicLayer(next, radius + band * 0.24, 0.044, 0.48);
  organicLayer(next, radius, 0.032);
  organicLayer(next, radius - band * 0.6, 0.010);
  organicLayer(next, radius - band * 1.4, 0.014);
  organicLayer(next, radius - band * 2.2, 0);

  // Soft watercolor capillary backrun rim (warm dark ink edge + ivory sheen)
  if (radius > 4) {
    c.save();
    traceInkBleedPath(c, radius - band * 0.16, seed, p);
    c.strokeStyle = `rgba(22, 18, 28, ${(strength * 0.26).toFixed(3)})`;
    c.lineWidth = Math.max(2.0, band * 0.36);
    c.stroke();

    traceInkBleedPath(c, radius + band * 0.14, seed, p);
    const glint: RGB = [
      Math.min(1, tint[0] * 0.45 + 0.55),
      Math.min(1, tint[1] * 0.45 + 0.55),
      Math.min(1, tint[2] * 0.45 + 0.55),
    ];
    c.strokeStyle = rgbToRgba(glint, strength * 0.44);
    c.lineWidth = Math.max(1.5, band * 0.22);
    c.stroke();
    c.restore();
  }

  // Broad translucent biome pigment tint along the wet margin
  const inner = Math.max(0, radius - band * 2.5);
  const outer = radius + band * 1.25;
  const halo = c.createRadialGradient(0, 0, inner, 0, 0, outer);
  halo.addColorStop(0, 'rgba(0,0,0,0)');
  halo.addColorStop(0.38, rgbToRgba(tint, 0.16));
  halo.addColorStop(0.68, rgbToRgba(tint, 0.26));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = strength;
  c.fillStyle = halo;
  c.fillRect(-x, -y, w, h);

  // Trailing secondary watercolor wash ring
  const echoR = radius - band * 2.05;
  if (echoR > 3 && p > 0.08) {
    const echoAlpha = strength * Math.min(1, (p - 0.08) / 0.18) * 0.30;
    traceInkBleedPath(c, echoR, seed + 2.4, p);
    c.strokeStyle = rgbToRgba(tint, echoAlpha);
    c.lineWidth = Math.max(1.5, band * 0.18);
    c.stroke();
  }

  // Subtle cotton-rag paper texture across the wet transition when not low-power
  if (!lowPower) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    compositePaperGrain(c, w, h, rgbToRgba(tint, 0.5), 0.10 * strength, false);
  }

  c.restore();
}

/**
 * Installs SLIPVAULT's bleeding-watercolor doorway transition onto a GameEngine instance.
 * Uses a single offscreen WebGL GLSL shader canvas with organic Canvas 2D fallback.
 * Returns a cleanup function that restores patched hooks and frees all GPU/DOM resources.
 */
export function installRipple(engine: RippleTarget, canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  const origRender = engine.render.bind(engine);
  const origUpdate = engine.update.bind(engine);
  const origInputDir = engine.inputDir ? engine.inputDir.bind(engine) : null;

  const before = document.createElement('canvas');
  const after = document.createElement('canvas');
  const fallbackSurface = document.createElement('canvas');
  const glCanvas = document.createElement('canvas');

  let pipe: GLPipeline | null = createGLPipeline(glCanvas);
  let glContextLost = false;
  let glDirtyTextures = false;
  let disposed = false;

  let serial = engine.crossings;
  let wave: ActiveWave | undefined;
  let pendingDir: Dir | null = null;
  let lastX = engine.px;
  let lastY = engine.py;
  let roomW = engine.room.cols * TILE_PX;
  let roomH = engine.room.rows * TILE_PX;

  function isReducedMotion(): boolean {
    if (engine.isReducedMotion?.()) return true;
    return reducedQuery?.matches ?? false;
  }

  function finishWave(flushInput = true) {
    wave = undefined;
    if (flushInput && pendingDir !== null && origInputDir) {
      const dir = pendingDir;
      pendingDir = null;
      origInputDir(dir);
    } else if (!flushInput) {
      pendingDir = null;
    }
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    glContextLost = true;
  }

  function onContextRestored() {
    glContextLost = false;
    if (disposed) return;
    pipe = createGLPipeline(glCanvas);
    if (pipe && wave && before.width > 0 && after.width > 0) {
      glDirtyTextures = true;
    }
  }

  function onReducedChange() {
    if (isReducedMotion() && wave) {
      finishWave(true);
    }
  }

  glCanvas.addEventListener('webglcontextlost', onContextLost, false);
  glCanvas.addEventListener('webglcontextrestored', onContextRestored, false);
  reducedQuery?.addEventListener?.('change', onReducedChange);

  function snapshot(layer: HTMLCanvasElement, maxPixels: number) {
    const area = canvas.width * canvas.height;
    const ratio = area > 0 ? Math.min(1, Math.sqrt(maxPixels / area)) : 1;
    const width = Math.max(1, Math.floor(canvas.width * ratio));
    const height = Math.max(1, Math.floor(canvas.height * ratio));
    if (layer.width !== width) layer.width = width;
    if (layer.height !== height) layer.height = height;
    const lctx = layer.getContext('2d');
    if (lctx) {
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.clearRect(0, 0, width, height);
      lctx.drawImage(canvas, 0, 0, width, height);
    }
  }

  function drawGLWave(active: ActiveWave, t: number): boolean {
    if (!pipe || glContextLost || pipe.gl.isContextLost()) return false;
    const { gl } = pipe;
    const w = before.width;
    const h = before.height;
    if (glCanvas.width !== w) glCanvas.width = w;
    if (glCanvas.height !== h) glCanvas.height = h;

    if (glDirtyTextures) {
      uploadTexture(gl, pipe.oldTex, gl.TEXTURE0, before);
      uploadTexture(gl, pipe.newTex, gl.TEXTURE1, after);
      glDirtyTextures = false;
    }

    gl.viewport(0, 0, w, h);
    gl.useProgram(pipe.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, pipe.quadBuffer);
    gl.enableVertexAttribArray(pipe.posLoc);
    gl.vertexAttribPointer(pipe.posLoc, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pipe.oldTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pipe.newTex);

    gl.uniform2f(pipe.uOrigin, active.ox, active.oy);
    gl.uniform1f(pipe.uProgress, t);
    gl.uniform1f(pipe.uAspect, w / Math.max(1, h));
    gl.uniform3f(pipe.uTint, active.tint[0], active.tint[1], active.tint[2]);
    gl.uniform1f(pipe.uSeed, active.seed);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    ctx!.save();
    ctx!.setTransform(1, 0, 0, 1, 0, 0);
    ctx!.imageSmoothingEnabled = true;
    ctx!.drawImage(glCanvas, 0, 0, canvas.width, canvas.height);
    ctx!.restore();
    return true;
  }

  function drawFallbackWave(active: ActiveWave, t: number) {
    const w = before.width;
    const h = before.height;
    if (canvas.width === w && canvas.height === h) {
      refractFallback2D(
        ctx!,
        before,
        after,
        active.sx,
        active.sy,
        t,
        active.tint,
        active.seed,
        active.lowPower
      );
    } else {
      if (fallbackSurface.width !== w) fallbackSurface.width = w;
      if (fallbackSurface.height !== h) fallbackSurface.height = h;
      const fctx = fallbackSurface.getContext('2d');
      if (!fctx) return;
      refractFallback2D(
        fctx,
        before,
        after,
        active.sx,
        active.sy,
        t,
        active.tint,
        active.seed,
        active.lowPower
      );
      ctx!.save();
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.imageSmoothingEnabled = true;
      ctx!.drawImage(fallbackSurface, 0, 0, canvas.width, canvas.height);
      ctx!.restore();
    }
  }

  if (origInputDir) {
    engine.inputDir = (dir: Dir) => {
      if (wave && performance.now() - wave.start < DURATION_MS && engine.room === wave.room) {
        pendingDir = dir;
        return;
      }
      origInputDir(dir);
    };
  }

  engine.update = (dt: number) => {
    if (wave) {
      const elapsed = performance.now() - wave.start;
      if (engine.room !== wave.room || elapsed >= DURATION_MS || isReducedMotion()) {
        finishWave(true);
      } else {
        return;
      }
    }
    origUpdate(dt);
  };

  engine.render = () => {
    const changed = serial !== engine.crossings;
    serial = engine.crossings;
    const reduced = isReducedMotion();

    if (
      wave &&
      (wave.room !== engine.room ||
        reduced ||
        wave.canvasW !== canvas.width ||
        wave.canvasH !== canvas.height)
    ) {
      finishWave(true);
    }

    if (changed && !reduced && roomW > 0 && roomH > 0 && canvas.width > 0 && canvas.height > 0) {
      const cw = canvas.width;
      const ch = canvas.height;
      const lowPower = Boolean(engine.isLowPower?.());
      const maxPixels = lowPower ? LOW_POWER_MAX_PIXELS : MAX_WAVE_PIXELS;
      const scale = Math.min(cw / roomW, ch / roomH);
      const dir = engine.entryDir;
      const worldX = dir === 'right' ? roomW : dir === 'left' ? 0 : lastX;
      const worldY = dir === 'down' ? roomH : dir === 'up' ? 0 : lastY;

      snapshot(before, maxPixels);
      origRender();

      if (canvas.width === cw && canvas.height === ch) {
        snapshot(after, maxPixels);
        const ox = Math.max(0, Math.min(1, 0.5 + ((worldX - roomW / 2) * scale) / cw));
        const oy = Math.max(0, Math.min(1, 0.5 + ((worldY - roomH / 2) * scale) / ch));

        wave = {
          start: performance.now(),
          room: engine.room,
          ox,
          oy,
          sx: before.width * ox,
          sy: before.height * oy,
          canvasW: cw,
          canvasH: ch,
          tint: getBiomeTint(engine.room.biome),
          seed: (engine.crossings * 1.6180339) % 100,
          lowPower,
        };

        if (pipe && !glContextLost && !pipe.gl.isContextLost()) {
          uploadTexture(pipe.gl, pipe.oldTex, pipe.gl.TEXTURE0, before);
          uploadTexture(pipe.gl, pipe.newTex, pipe.gl.TEXTURE1, after);
          glDirtyTextures = false;
        } else {
          glDirtyTextures = true;
        }

        engine.onRippleStart?.();
      }
    }

    if (wave) {
      const t = (performance.now() - wave.start) / DURATION_MS;
      if (t < 1 && !reduced) {
        if (!drawGLWave(wave, Math.max(0, t))) {
          drawFallbackWave(wave, Math.max(0, t));
        }
        return;
      }
      finishWave(true);
    }

    origRender();
    lastX = engine.px;
    lastY = engine.py;
    roomW = engine.room.cols * TILE_PX;
    roomH = engine.room.rows * TILE_PX;
  };

  return function dispose() {
    if (disposed) return;
    disposed = true;

    finishWave(false);
    engine.render = origRender;
    engine.update = origUpdate;
    if (origInputDir) {
      engine.inputDir = origInputDir;
    }

    glCanvas.removeEventListener('webglcontextlost', onContextLost, false);
    glCanvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    reducedQuery?.removeEventListener?.('change', onReducedChange);

    disposeGLPipeline(pipe);
    pipe = null;

    before.width = 0;
    before.height = 0;
    after.width = 0;
    after.height = 0;
    fallbackSurface.width = 0;
    fallbackSurface.height = 0;
    glCanvas.width = 0;
    glCanvas.height = 0;
  };
}
