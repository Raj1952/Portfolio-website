/**
 * Seamless cotton-rag watercolor paper grain & pigment-bleed wash utilities
 * for SLIPVAULT: Zero-Gravity Festival Edition.
 *
 * 100% procedural, zero external assets, single cached 256x256 tileable canvas.
 */

const GRAIN_SIZE = 256;

let cachedGrainCanvas: HTMLCanvasElement | null = null;
let cachedPatternCtx: WeakMap<CanvasRenderingContext2D, CanvasPattern | null> = new WeakMap();

type RGBA = [number, number, number, number];

/** Deterministic hash in [0, 1) with integer coordinate wrapping. */
function hashPeriodic(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h =
    (Math.imul(x, 374761393) +
      Math.imul(y, 668265263) +
      Math.imul(seed | 0, 1442695041)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/** Deterministic PRNG helper for seeded blotch & fiber geometry. */
function seededRand(seed: number): () => number {
  let s = (seed | 0) ^ 0x9e3779b9;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x85ebca6b);
    s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35);
    s = s ^ (s >>> 16);
    return (s >>> 0) / 4294967296;
  };
}

/** Smooth periodic 2D value noise in [0, 1). */
function valueNoisePeriodic(
  u: number,
  v: number,
  freq: number,
  seed: number
): number {
  const fx = u * freq;
  const fy = v * freq;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  // Quintic fade for soft organic curves without grid creases.
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const n00 = hashPeriodic(x0, y0, freq, seed);
  const n10 = hashPeriodic(x0 + 1, y0, freq, seed);
  const n01 = hashPeriodic(x0, y0 + 1, freq, seed);
  const n11 = hashPeriodic(x0 + 1, y0 + 1, freq, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/** Parse hex (`#rgb` / `#rrggbb`) or `rgb()`/`rgba()` into normalized RGBA. */
function parseColor(color: string): RGBA {
  const s = color.trim();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    if (h.length >= 6) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r, g, b, Number.isNaN(a) ? 1 : a];
      }
    }
  }
  const m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (m) {
    return [
      Math.max(0, Math.min(255, Number(m[1]))),
      Math.max(0, Math.min(255, Number(m[2]))),
      Math.max(0, Math.min(255, Number(m[3]))),
      m[4] !== undefined ? Math.max(0, Math.min(1, Number(m[4]))) : 1,
    ];
  }
  return [230, 212, 184, 0.25];
}

function rgbaStr(r: number, g: number, b: number, a: number): string {
  return `rgba(${Math.round(Math.max(0, Math.min(255, r)))},${Math.round(
    Math.max(0, Math.min(255, g))
  )},${Math.round(Math.max(0, Math.min(255, b)))},${Math.max(0, Math.min(1, a)).toFixed(4)})`;
}

/**
 * Generates and caches ONE seamless tileable 256×256 cold-press cotton-rag
 * watercolor paper texture:
 *  - Soft multi-octave periodic tooth noise (no harsh TV static)
 *  - Toroidally wrapped organic pigment-pooling blotches
 *  - Delicate warm ivory & cool slate-taupe cotton fiber threads
 */
export function getPaperGrainCanvas(): HTMLCanvasElement {
  if (cachedGrainCanvas) return cachedGrainCanvas;

  const canvas = document.createElement('canvas');
  canvas.width = GRAIN_SIZE;
  canvas.height = GRAIN_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cachedGrainCanvas = canvas;
    return canvas;
  }

  // 1. Multi-octave seamless cold-press tooth centered around neutral mid-value.
  const img = ctx.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  const data = img.data;

  for (let y = 0; y < GRAIN_SIZE; y++) {
    const v = y / GRAIN_SIZE;
    for (let x = 0; x < GRAIN_SIZE; x++) {
      const u = x / GRAIN_SIZE;

      // Coarse cotton swell + medium cold-press valleys + delicate fine tooth
      const coarse = valueNoisePeriodic(u, v, 4, 11);
      const mid = valueNoisePeriodic(u, v, 12, 29);
      const fine = valueNoisePeriodic(u, v, 32, 67);
      const micro = valueNoisePeriodic(u, v, 64, 109);
      // Slight woven felt bias (subtle horizontal + vertical paper grain)
      const weft = valueNoisePeriodic(u * 0.5, v, 24, 151) * 0.5 + 0.5;
      const warp = valueNoisePeriodic(u, v * 0.5, 24, 193) * 0.5 + 0.5;

      // Combine cleanly with gentle contrast so overlay/soft-light stays silky.
      const tooth =
        coarse * 0.30 +
        mid * 0.30 +
        fine * 0.22 +
        micro * 0.08 +
        (weft * 0.5 + warp * 0.5) * 0.10;

      // Subtle warm/cool mineral variation across the cotton sheet
      const warmth = (valueNoisePeriodic(u, v, 8, 223) - 0.5) * 14;
      const base = 128 + (tooth - 0.52) * 112;

      const idx = (y * GRAIN_SIZE + x) * 4;
      data[idx] = Math.max(0, Math.min(255, base + warmth * 0.8 + 4));
      data[idx + 1] = Math.max(0, Math.min(255, base + warmth * 0.25 + 1));
      data[idx + 2] = Math.max(0, Math.min(255, base - warmth * 0.7 - 2));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // 2. Delicate toroidally wrapped organic blotches (cold-press depressions).
  const rand = seededRand(4049);
  const drawWrapped = (fn: (ox: number, oy: number) => void, x: number, y: number, pad: number) => {
    for (let oy = -GRAIN_SIZE; oy <= GRAIN_SIZE; oy += GRAIN_SIZE) {
      if (y + oy < -pad || y + oy > GRAIN_SIZE + pad) continue;
      for (let ox = -GRAIN_SIZE; ox <= GRAIN_SIZE; ox += GRAIN_SIZE) {
        if (x + ox < -pad || x + ox > GRAIN_SIZE + pad) continue;
        fn(ox, oy);
      }
    }
  };

  for (let i = 0; i < 24; i++) {
    const cx = rand() * GRAIN_SIZE;
    const cy = rand() * GRAIN_SIZE;
    const r = 14 + rand() * 34;
    const isWarm = rand() > 0.45;
    const alpha = 0.032 + rand() * 0.038;
    const col = isWarm
      ? rgbaStr(186, 168, 140, alpha)
      : rgbaStr(92, 98, 114, alpha);

    drawWrapped((ox, oy) => {
      const gx = cx + ox;
      const gy = cy + oy;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, col);
      g.addColorStop(0.7, rgbaStr(isWarm ? 176 : 98, isWarm ? 158 : 104, isWarm ? 132 : 118, alpha * 0.45));
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }, cx, cy, r + 2);
  }

  // 3. Fine cotton-rag fiber threads (subtle warm ivory & cool charcoal hairs).
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const x0 = rand() * GRAIN_SIZE;
    const y0 = rand() * GRAIN_SIZE;
    const angle = rand() * Math.PI * 2;
    const len = 5 + rand() * 14;
    const bend = (rand() - 0.5) * 6;
    const x2 = x0 + Math.cos(angle) * len;
    const y2 = y0 + Math.sin(angle) * len;
    const mx = (x0 + x2) * 0.5 - Math.sin(angle) * bend;
    const my = (y0 + y2) * 0.5 + Math.cos(angle) * bend;

    const kind = rand();
    if (kind < 0.48) {
      // Warm cotton highlight thread
      ctx.strokeStyle = rgbaStr(238, 224, 198, 0.08 + rand() * 0.07);
    } else if (kind < 0.84) {
      // Soft slate-taupe shadow fiber
      ctx.strokeStyle = rgbaStr(74, 68, 82, 0.07 + rand() * 0.06);
    } else {
      // Rare pale ochre flax fleck
      ctx.strokeStyle = rgbaStr(194, 158, 112, 0.09 + rand() * 0.06);
    }
    ctx.lineWidth = 0.55 + rand() * 0.45;

    drawWrapped((ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(x0 + ox, y0 + oy);
      ctx.quadraticCurveTo(mx + ox, my + oy, x2 + ox, y2 + oy);
      ctx.stroke();
    }, x0, y0, len + 8);
  }

  // 4. Tiny organic paper specks (sparse warm/cool cotton hull motes).
  for (let i = 0; i < 95; i++) {
    const px = rand() * GRAIN_SIZE;
    const py = rand() * GRAIN_SIZE;
    const sr = 0.45 + rand() * 0.75;
    const warm = rand() > 0.42;
    ctx.fillStyle = warm
      ? rgbaStr(106, 86, 68, 0.07 + rand() * 0.08)
      : rgbaStr(242, 232, 212, 0.07 + rand() * 0.06);
    ctx.beginPath();
    ctx.arc(px, py, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  cachedGrainCanvas = canvas;
  return canvas;
}

/**
 * Composites the seamless watercolor paper grain across a target canvas region.
 * Cleanly skipped when `lowPower` is true or `alpha <= 0`.
 */
export function compositePaperGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tint = '#f4ead6',
  alpha = 0.085,
  lowPower = false
): void {
  if (lowPower || alpha <= 0.001 || w <= 0 || h <= 0) return;

  const grain = getPaperGrainCanvas();
  let pattern = cachedPatternCtx.get(ctx);
  if (pattern === undefined) {
    pattern = ctx.createPattern(grain, 'repeat');
    cachedPatternCtx.set(ctx, pattern);
  }
  if (!pattern) return;

  ctx.save();
  // Tactile cotton tooth via soft-light (silky, preserves ink clarity & highlights)
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = Math.min(0.45, alpha * 1.85);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);

  // Subtle pigment-matched tint glaze unifying dark shadows and sunlit washes
  if (tint) {
    const [r, g, b, ta] = parseColor(tint);
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = Math.min(0.22, alpha * 0.55 * ta);
    ctx.fillStyle = rgbaStr(r, g, b, 1);
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/** Builds a smooth closed organic lobed path approximating wet watercolor spread. */
function traceOrganicLobe(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  seed: number,
  lobes: number,
  irregularity: number
): void {
  const steps = Math.max(18, lobes * 4);
  const p1 = seed * 1.37;
  const p2 = seed * 2.91 + 1.1;
  const p3 = seed * 0.73 + 2.4;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const pts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const mod =
      1 +
      irregularity *
        (0.52 * Math.sin(a * lobes + p1) +
          0.31 * Math.cos(a * (lobes + 2) - p2) +
          0.17 * Math.sin(a * (lobes * 2 - 1) + p3));
    const lx = Math.cos(a) * rx * mod;
    const ly = Math.sin(a) * ry * mod;
    pts.push([cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR]);
  }

  ctx.beginPath();
  // Midpoint quadratic smoothing for soft fluid wet-edge curvature
  const last = pts[pts.length - 1];
  const first = pts[0];
  ctx.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const nxt = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5);
  }
  ctx.closePath();
}

/**
 * Draws a soft layered watercolor pigment-bleed blotch — complete with subtle
 * translucent body washes and a whisper-thin capillary edge ring (backrun).
 * Ideal for atmospheric skies, drifting mist, and Vault Atlas biome washes.
 */
export function drawWatercolorWash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  seed = 1
): void {
  if (r <= 1) return;
  const [cr, cg, cb, ca] = parseColor(color);
  if (ca <= 0.002) return;

  const rand = seededRand((seed * 977) | 0);
  // Subtle darkened pigment tone for authentic dried capillary edges
  const edgeR = cr * 0.78;
  const edgeG = cg * 0.78;
  const edgeB = cb * 0.82;

  ctx.save();

  // Layer 1: Broad feathered atmospheric bloom
  const outerGrad = ctx.createRadialGradient(x, y, r * 0.08, x, y, r * 1.12);
  outerGrad.addColorStop(0, rgbaStr(cr, cg, cb, ca * 0.62));
  outerGrad.addColorStop(0.55, rgbaStr(cr, cg, cb, ca * 0.34));
  outerGrad.addColorStop(0.84, rgbaStr(edgeR, edgeG, edgeB, ca * 0.22));
  outerGrad.addColorStop(1, rgbaStr(edgeR, edgeG, edgeB, 0));
  ctx.fillStyle = outerGrad;
  traceOrganicLobe(ctx, x, y, r * 1.08, r * (0.86 + rand() * 0.28), rand() * Math.PI, seed + 1.3, 4, 0.16);
  ctx.fill();

  // Layers 2–4: Offset overlapping wet-in-wet pigment pools
  for (let i = 0; i < 3; i++) {
    const ox = (rand() - 0.5) * r * 0.44;
    const oy = (rand() - 0.5) * r * 0.38;
    const rx = r * (0.52 + rand() * 0.36);
    const ry = r * (0.44 + rand() * 0.32);
    const rot = rand() * Math.PI;
    const g = ctx.createRadialGradient(x + ox, y + oy, rx * 0.1, x + ox, y + oy, Math.max(rx, ry));
    g.addColorStop(0, rgbaStr(cr, cg, cb, ca * 0.44));
    g.addColorStop(0.72, rgbaStr(cr, cg, cb, ca * 0.26));
    g.addColorStop(0.92, rgbaStr(edgeR, edgeG, edgeB, ca * 0.32));
    g.addColorStop(1, rgbaStr(edgeR, edgeG, edgeB, 0));

    ctx.fillStyle = g;
    traceOrganicLobe(ctx, x + ox, y + oy, rx, ry, rot, seed + 3.7 * (i + 1), 3 + (i % 2), 0.19);
    ctx.fill();
  }

  // Delicate capillary drying rim (classic watercolor edge bloom)
  ctx.strokeStyle = rgbaStr(edgeR, edgeG, edgeB, Math.min(0.42, ca * 0.52));
  ctx.lineWidth = Math.max(0.75, Math.min(2.2, r * 0.018));
  traceOrganicLobe(
    ctx,
    x + (rand() - 0.5) * r * 0.06,
    y + (rand() - 0.5) * r * 0.06,
    r * 0.91,
    r * (0.8 + rand() * 0.2),
    rand() * Math.PI,
    seed + 19.1,
    5,
    0.15
  );
  ctx.stroke();

  ctx.restore();
}
