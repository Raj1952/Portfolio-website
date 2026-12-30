import { TILE_PX, type BiomeId } from './types';
import { BIOME_PALETTES, type BiomePalette } from './palettes';

export { TILE_PX };

/** Neighbor bitmask flags (bit=1 means neighbor is solid/connected). */
const MASK_N = 1;
const MASK_E = 2;
const MASK_S = 4;
const MASK_W = 8;

const SOLID_VARIANTS = 6;
const HALF = TILE_PX / 2;
/** Supersampling factor for dynamic tiles rendered via our own drawImage calls. */
const DYN_SCALE = 2;

/** Deterministic pseudo-random helper returning a float in [0, 1). */
export function hash2d(x: number, y: number, seed = 0): number {
  let h =
    (Math.imul(x | 0, 374761393) +
      Math.imul(y | 0, 668265263) +
      Math.imul(seed | 0, 2147483647)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

type RGB = [number, number, number];

interface DerivedColors {
  pal: BiomePalette;
  base: RGB;
  light: RGB;
  dark: RGB;
  edge: RGB;
  mortar: RGB;
  ink: RGB;
  trimBase: RGB;
  trimLight: RGB;
  trimDark: RGB;
  accent: RGB;
  glow: RGB;
  moss: RGB;
  flora: RGB;
  spike: RGB;
  spikeEdge: RGB;
  spikeGlow: RGB;
  bevelTopMid: string;
  bevelTopSoft: string;
  bevelSide: string;
  blockLight: string;
  blockDark: string;
  blockWarm: string;
  blockCool: string;
  interiorShade: string;
  isLightStone: boolean;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function hexToRgb(hex: string): RGB {
  let h = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  const v = parseInt(h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return '#' + to(r) + to(g) + to(b);
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const u = 1 - t;
  return [a[0] * u + b[0] * t, a[1] * u + b[1] * t, a[2] * u + b[2] * t];
}

function mixHex(a: RGB, b: RGB, t: number): string {
  const m = mixRgb(a, b, t);
  return rgbToHex(m[0], m[1], m[2]);
}

function rgbaOf(rgb: RGB, alpha: number): string {
  return `rgba(${clampByte(rgb[0])},${clampByte(rgb[1])},${clampByte(rgb[2])},${alpha.toFixed(3)})`;
}

function createOffscreen(
  w = TILE_PX,
  h = TILE_PX,
  smooth = true
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', {willReadFrequently:true})!;
  ctx.imageSmoothingEnabled = smooth;
  return [c, ctx];
}

/** Smooth corner-chamfered rectangle path for clean ligne-claire blocks. */
function roundedBlockPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.lineTo(x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.lineTo(x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.lineTo(x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.closePath();
}

/** Crisp ligne-claire architectural rivet with dark ink ring and warm glint. */
function drawInkRivet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  light: string,
  base: string,
  ink: string
): void {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.28, Math.max(0.55, r * 0.42), 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws crisp diagonal bande-dessinée cross-hatching inside the given rect.
 * When `cross` is true, adds a secondary perpendicular pass for deep shadow recesses.
 */
function drawDiagonalHatching(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing: number,
  color: string,
  lineWidth = 0.8,
  cross = false
): void {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'butt';

  const span = w + h;
  ctx.beginPath();
  for (let d = -h; d < span; d += spacing) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  ctx.stroke();

  if (cross) {
    ctx.globalAlpha *= 0.62;
    ctx.beginPath();
    for (let d = -h; d < span; d += spacing * 1.18) {
      ctx.moveTo(x + d, y + h);
      ctx.lineTo(x + d - h, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Soft matte watercolor pigment mottle painted inside an ashlar stone course. */
function drawStoneWatercolorWash(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  d: DerivedColors,
  seed: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();

  const wx = bx + bw * (0.2 + hash2d(bx, by, seed + 3) * 0.6);
  const wy = by + bh * (0.2 + hash2d(by, bx, seed + 9) * 0.6);
  const wr = Math.max(bw, bh) * (0.55 + hash2d(bx + by, seed, 17) * 0.35);
  const warmBias = hash2d(bx, seed, 31) > 0.48;
  const col = warmBias ? d.blockWarm : d.blockCool;

  const g = ctx.createRadialGradient(wx, wy, 0.5, wx, wy, wr);
  g.addColorStop(0, col);
  g.addColorStop(0.75, rgbaOf(warmBias ? d.light : d.dark, 0.08));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(bx, by, bw, bh);

  // Subtle pooled pigment lip along lower stone edge
  ctx.fillStyle = rgbaOf(d.dark, d.isLightStone ? 0.14 : 0.22);
  ctx.fillRect(bx, by + bh - 2.2, bw, 2.2);

  // Soft watercolor speckling
  const dots = Math.min(7, Math.max(2, Math.floor((bw * bh) / 68)));
  for (let i = 0; i < dots; i++) {
    const px = bx + 1.5 + hash2d(i, bx, seed + 43) * Math.max(1, bw - 3);
    const py = by + 1.5 + hash2d(i, by, seed + 71) * Math.max(1, bh - 3);
    const r = 0.7 + hash2d(px | 0, py | 0, seed + 89) * 1.1;
    ctx.fillStyle = hash2d(i, seed, 101) > 0.45
      ? rgbaOf(d.dark, 0.16)
      : rgbaOf(d.light, 0.18);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Procedural *MIO: Memories in Orbit* ligne-claire × matte watercolor ×
 * diagonal cross-hatching autotiling engine for SLIPVAULT.
 *
 * Structural tiles returned directly to `renderer.ts` stay strictly 32×32 px;
 * dynamic tiles rendered via our draw methods use 2× supersampled offscreen bases
 * for razor-sharp ink contours, beveled brass, and crystal-clear readability.
 */
export class TilesetAtlas {
  private cache = new Map<string, HTMLCanvasElement>();
  // Tile canvases are only sources for the room bake. Bound their lifetime.
  private currentBiome?: BiomeId;
  beginRoom(biome: BiomeId) {
    if (biome !== this.currentBiome) this.invalidate();
    this.currentBiome = biome;
  }
  invalidate() {
    this.cache.clear();
  }
  private derived = new Map<BiomeId, DerivedColors>();

  private getColors(biome: BiomeId): DerivedColors {
    let d = this.derived.get(biome);
    if (d) return d;
    const pal = BIOME_PALETTES[biome];
    const base = hexToRgb(pal.tileBase);
    const light = hexToRgb(pal.tileLight);
    const dark = hexToRgb(pal.tileDark);
    const edge = hexToRgb(pal.tileEdge);
    const mortar = hexToRgb(pal.mortar);
    const ink = hexToRgb(pal.inkColor ?? '#17141f');
    const trimBase = hexToRgb(pal.trimBase);
    const trimLight = hexToRgb(pal.trimLight);
    const trimDark = hexToRgb(pal.trimDark);
    const accent = hexToRgb(pal.accent);
    const glow = hexToRgb(pal.glowColor);
    const moss = hexToRgb(pal.moss ?? '#6e8c68');
    const flora = hexToRgb(pal.floraAccent ?? pal.tileEdge);
    const spike = hexToRgb(pal.spikeColor);
    const spikeEdge = hexToRgb(pal.spikeEdge);
    const spikeGlow = hexToRgb(pal.spikeGlow);
    const lum = base[0] * 0.299 + base[1] * 0.587 + base[2] * 0.114;

    d = {
      pal,
      base,
      light,
      dark,
      edge,
      mortar,
      ink,
      trimBase,
      trimLight,
      trimDark,
      accent,
      glow,
      moss,
      flora,
      spike,
      spikeEdge,
      spikeGlow,
      bevelTopMid: mixHex(light, base, 0.42),
      bevelTopSoft: mixHex(light, base, 0.72),
      bevelSide: mixHex(edge, light, 0.42),
      blockLight: mixHex(base, light, 0.36),
      blockDark: mixHex(base, dark, 0.32),
      blockWarm: rgbaOf(mixRgb(light, trimLight, 0.38), lum > 160 ? 0.22 : 0.16),
      blockCool: rgbaOf(mixRgb(dark, mortar, 0.25), lum > 160 ? 0.18 : 0.24),
      interiorShade: rgbaOf(ink, lum > 160 ? 0.10 : 0.22),
      isLightStone: lum > 160,
    };
    this.derived.set(biome, d);
    return d;
  }

  /**
   * Cached autotiled region masonry block (strictly 32×32).
   * `mask`: 4-bit neighbor bitmask (`N=1, E=2, S=4, W=8`, 1=connected/solid).
   */
  getSolidTile(biome: BiomeId, mask: number, variant: number): HTMLCanvasElement {
    const m = mask & 0x0f;
    const v = ((variant | 0) % SOLID_VARIANTS + SOLID_VARIANTS) % SOLID_VARIANTS;
    const key = `s:${biome}:${m}:${v}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const c = this.buildSolidTile(biome, m, v);
    this.cache.set(key, c);
    return c;
  }

  /**
   * Cached ornate brass/lacquer architectural fretwork trim tile (strictly 32×32).
   */
  getTrimTile(biome: BiomeId, mask: number): HTMLCanvasElement {
    const m = mask & 0x0f;
    const key = `t:${biome}:${m}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const c = this.buildTrimTile(biome, m);
    this.cache.set(key, c);
    return c;
  }

  /**
   * Cached timber & brass strapped structural crate with diagonal bracing (strictly 32×32).
   */
  getCrateTile(biome: BiomeId): HTMLCanvasElement {
    const key = `c:${biome}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const c = this.buildCrateTile(biome);
    this.cache.set(key, c);
    return c;
  }

  /**
   * Cached fluted stone/brass doorway frame column with carved medallion (strictly 32×32).
   */
  getArchTile(biome: BiomeId): HTMLCanvasElement {
    const key = `a:${biome}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const c = this.buildArchTile(biome);
    this.cache.set(key, c);
    return c;
  }

  /**
   * Cracked unstable stone block with deep ink fissures & flaking edge chips
   * so breakability reads immediately. Animates amber→ivory fracture glow under warning.
   */
  drawCrumbleTile(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    biome: BiomeId,
    warnRatio: number,
    broken: boolean,
    time: number
  ): void {
    const d = this.getColors(biome);
    const ix = Math.round(x);
    const iy = Math.round(y);

    if (broken) {
      const pulse = 0.22 + 0.14 * Math.sin(time * 3.6 + (ix + iy) * 0.03);
      ctx.save();
      // Delicate dashed architectural blueprint outline showing imminent return
      ctx.strokeStyle = rgbaOf(d.edge, pulse);
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3.5, 3.5]);
      roundedBlockPath(ctx, ix + 2.5, iy + 2.5, TILE_PX - 5, TILE_PX - 5, 2.5);
      ctx.stroke();
      ctx.setLineDash([]);
      // Faint corner crosshair ink ticks
      ctx.strokeStyle = rgbaOf(d.glow, pulse * 1.25);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ix + 2, iy + 6);
      ctx.lineTo(ix + 2, iy + 2);
      ctx.lineTo(ix + 6, iy + 2);
      ctx.moveTo(ix + TILE_PX - 6, iy + 2);
      ctx.lineTo(ix + TILE_PX - 2, iy + 2);
      ctx.lineTo(ix + TILE_PX - 2, iy + 6);
      ctx.moveTo(ix + 2, iy + TILE_PX - 6);
      ctx.lineTo(ix + 2, iy + TILE_PX - 2);
      ctx.lineTo(ix + 6, iy + TILE_PX - 2);
      ctx.moveTo(ix + TILE_PX - 6, iy + TILE_PX - 2);
      ctx.lineTo(ix + TILE_PX - 2, iy + TILE_PX - 2);
      ctx.lineTo(ix + TILE_PX - 2, iy + TILE_PX - 6);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const w = warnRatio < 0 ? 0 : warnRatio > 1 ? 1 : warnRatio;
    const baseKey = `crumble2x:${biome}`;
    let baseCanvas = this.cache.get(baseKey);
    if (!baseCanvas) {
      baseCanvas = this.buildCrumbleBase(biome);
      this.cache.set(baseKey, baseCanvas);
    }

    let ox = 0;
    let oy = 0;
    if (w > 0) {
      const amp = 0.55 + w * 1.95;
      ox = Math.sin(time * 64 + iy) * amp;
      oy = Math.cos(time * 52 + ix) * amp * 0.7;
    }

    const dx = ix + ox;
    const dy = iy + oy;
    ctx.drawImage(baseCanvas, dx, dy, TILE_PX, TILE_PX);

    // Breathing fracture glow along the pre-inked fault lines
    const idlePulse = 0.20 + 0.14 * Math.sin(time * 2.6 + ix * 0.05 + iy * 0.07);
    const fissureAlpha = w > 0 ? Math.min(1, 0.42 + w * 0.58 + Math.sin(time * 30) * 0.12 * w) : idlePulse;
    const hotColor = w > 0.68 ? '#fff6dc' : w > 0.30 ? '#f5b064' : '#e89558';

    ctx.save();
    if (w > 0.04) {
      ctx.fillStyle = `rgba(245, 162, 82, ${(0.08 + w * 0.20).toFixed(3)})`;
      roundedBlockPath(ctx, dx + 2, dy + 2, TILE_PX - 4, TILE_PX - 4, 2);
      ctx.fill();
    }

    // Glowing fracture vein sitting inside the carved dark ink seam
    ctx.strokeStyle = hotColor;
    ctx.globalAlpha = fissureAlpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = w > 0.55 ? 2.1 : 1.05;
    ctx.beginPath();
    ctx.moveTo(dx + 4, dy + 6);
    ctx.lineTo(dx + 11.5, dy + 13.5);
    ctx.lineTo(dx + 18.5, dy + 11.5);
    ctx.lineTo(dx + 25.5, dy + 22);
    ctx.lineTo(dx + 28.5, dy + 26);
    ctx.stroke();

    if (w > 0.12 || idlePulse > 0.24) {
      ctx.lineWidth = w > 0.5 ? 1.2 : 0.8;
      ctx.globalAlpha = w > 0.12 ? fissureAlpha * 0.92 : idlePulse * 0.55;
      ctx.beginPath();
      ctx.moveTo(dx + 11.5, dy + 13.5);
      ctx.lineTo(dx + 7.5, dy + 24.5);
      ctx.moveTo(dx + 18.5, dy + 11.5);
      ctx.lineTo(dx + 26.5, dy + 6.5);
      ctx.stroke();
    }

    if (w > 0.5) {
      ctx.strokeStyle = '#fff9e6';
      ctx.globalAlpha = Math.min(1, (w - 0.35) * 1.45);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(dx + 15, dy + 13);
      ctx.lineTo(dx + 13, dy + 27);
      ctx.moveTo(dx + 18.5, dy + 16);
      ctx.lineTo(dx + 29, dy + 15);
      ctx.moveTo(dx + 3, dy + 17);
      ctx.lineTo(dx + 11.5, dy + 14.5);
      ctx.stroke();
    }

    // Center stress glint + subtle flaking dust tick when warning peaks
    ctx.globalAlpha = w > 0 ? 0.65 + w * 0.35 : idlePulse * 0.7;
    ctx.fillStyle = w > 0.55 ? '#fffdf2' : '#f7d288';
    ctx.beginPath();
    ctx.arc(dx + 15, dy + 12.6, w > 0.5 ? 1.8 : 1.1, 0, Math.PI * 2);
    ctx.fill();

    if (w > 0.58) {
      ctx.globalAlpha = Math.sin(time * 36) > 0 ? 0.55 : 0.22;
      ctx.strokeStyle = '#ef7052';
      ctx.lineWidth = 1.3;
      roundedBlockPath(ctx, dx + 1.2, dy + 1.2, TILE_PX - 2.4, TILE_PX - 2.4, 2.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Brass-bound locked vault block with inked escutcheon and luminous keyhole.
   */
  drawKeyBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    biome: BiomeId,
    time: number
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const baseKey = `keyblock2x:${biome}`;
    let baseCanvas = this.cache.get(baseKey);
    if (!baseCanvas) {
      baseCanvas = this.buildKeyBlockBase(biome);
      this.cache.set(baseKey, baseCanvas);
    }
    ctx.drawImage(baseCanvas, ix, iy, TILE_PX, TILE_PX);

    const pulse = 0.5 + 0.5 * Math.sin(time * 3.0 + ix * 0.04);
    const cx = ix + HALF;
    ctx.save();
    // Soft golden watercolor aura inside escutcheon
    const aura = ctx.createRadialGradient(cx, iy + 14.5, 1, cx, iy + 14.5, 9 + pulse * 2.5);
    aura.addColorStop(0, `rgba(255, 232, 152, ${(0.34 + pulse * 0.22).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(255, 210, 110, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, iy + 14.5, 9 + pulse * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp inked keyhole with brass bevel rim
    ctx.fillStyle = `rgba(250, 224, 146, ${(0.75 + pulse * 0.25).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx, iy + 13, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 2.3, iy + 15);
    ctx.lineTo(cx + 2.3, iy + 15);
    ctx.lineTo(cx + 3.4, iy + 23.2);
    ctx.lineTo(cx - 3.4, iy + 23.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#151016';
    ctx.beginPath();
    ctx.arc(cx, iy + 13, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 1.5, iy + 14.5);
    ctx.lineTo(cx + 1.5, iy + 14.5);
    ctx.lineTo(cx + 2.3, iy + 22.1);
    ctx.lineTo(cx - 2.3, iy + 22.1);
    ctx.closePath();
    ctx.fill();

    // Diagonal brass sheen sweeping smoothly every ~4s
    const cycle = (time * 0.55 + (ix + iy) * 0.002) % 2.5;
    if (cycle < 0.45) {
      const t = cycle / 0.45;
      const sx = ix - 6 + t * (TILE_PX + 12);
      ctx.globalAlpha = 0.28 * (1 - Math.abs(t - 0.5) * 2);
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.moveTo(sx, iy + 2);
      ctx.lineTo(sx + 4.5, iy + 2);
      ctx.lineTo(sx - 5.5, iy + TILE_PX - 2);
      ctx.lineTo(sx - 10, iy + TILE_PX - 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * High-contrast porcelain-steel thorns with razor-crisp dark ink outlines
   * so hazard hitboxes are 100% readable across every biome.
   */
  drawSpikeTile(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: 'spikeU' | 'spikeD' | 'spikeL' | 'spikeR',
    pal: BiomePalette
  ): void {
    const key = `spk2x:${kind}:${pal.spikeColor}:${pal.spikeEdge}:${pal.spikeGlow}:${pal.tileDark}:${pal.inkColor}`;
    let c = this.cache.get(key);
    if (!c) {
      c = this.buildSpikeTile(kind, pal);
      this.cache.set(key, c);
    }
    ctx.drawImage(c, Math.round(x), Math.round(y), TILE_PX, TILE_PX);
  }

  /**
   * Luminous carved brass directional wind-rail with elegant inked chevron flow.
   */
  drawArrowTile(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: 'arrowU' | 'arrowD' | 'arrowL' | 'arrowR',
    time: number
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const baseKey = `arrow2x:${kind}`;
    let baseCanvas = this.cache.get(baseKey);
    if (!baseCanvas) {
      baseCanvas = this.buildArrowBase(kind);
      this.cache.set(baseKey, baseCanvas);
    }
    ctx.drawImage(baseCanvas, ix, iy, TILE_PX, TILE_PX);

    ctx.save();
    ctx.translate(ix + HALF, iy + HALF);
    let angle = 0;
    if (kind === 'arrowR') angle = 0;
    else if (kind === 'arrowD') angle = Math.PI * 0.5;
    else if (kind === 'arrowL') angle = Math.PI;
    else angle = -Math.PI * 0.5;
    ctx.rotate(angle);

    // Three gracefully scrolling inked-gold / ice-cyan wind chevrons
    const phase = (time * 2.15) % 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (i / 3 + phase) % 1;
      const cx = -11.5 + u * 23;
      const env = Math.sin(u * Math.PI);
      const alpha = 0.24 + env * 0.76;

      // Subtle dark ink drop shadow gives crisp ligne-claire lift
      ctx.strokeStyle = `rgba(18, 20, 28, ${(alpha * 0.65).toFixed(3)})`;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(cx - 4.2, -7.2);
      ctx.lineTo(cx + 3.4, 0);
      ctx.lineTo(cx - 4.2, 7.2);
      ctx.stroke();

      // Soft warm-luminous brass/cyan air halo
      ctx.strokeStyle = `rgba(128, 232, 240, ${(alpha * 0.34).toFixed(3)})`;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(cx - 4.2, -7.2);
      ctx.lineTo(cx + 3.4, 0);
      ctx.lineTo(cx - 4.2, 7.2);
      ctx.stroke();

      // Crisp inner ivory-cyan chevron stroke
      ctx.strokeStyle =
        u > 0.42 && u < 0.82
          ? `rgba(255, 250, 230, ${alpha.toFixed(3)})`
          : `rgba(148, 235, 242, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(cx - 4.2, -7.2);
      ctx.lineTo(cx + 3.4, 0);
      ctx.lineTo(cx - 4.2, 7.2);
      ctx.stroke();
    }

    // Subtle brass guide-rail glint
    ctx.fillStyle = `rgba(250, 224, 152, ${(0.35 + 0.2 * Math.sin(time * 4.6)).toFixed(3)})`;
    ctx.fillRect(-11, -10.4, 22, 0.9);
    ctx.fillRect(-11, 9.5, 22, 0.9);
    ctx.restore();
  }

  /**
   * Soft pale jade/ivory harmonic cushion inside an inked brass bezel.
   */
  drawBounceTile(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const baseKey = 'bounce2x:base';
    let baseCanvas = this.cache.get(baseKey);
    if (!baseCanvas) {
      baseCanvas = this.buildBounceBase();
      this.cache.set(baseKey, baseCanvas);
    }
    ctx.drawImage(baseCanvas, ix, iy, TILE_PX, TILE_PX);

    const breath = 0.5 + 0.5 * Math.sin(time * 3.8 + (ix + iy) * 0.02);
    const ripple = (time * 1.05) % 1;
    const cx = ix + HALF;
    const cy = iy + HALF;

    ctx.save();
    // Soft luminous jade-ivory watercolor aura
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, 11 + breath * 2.2);
    aura.addColorStop(0, `rgba(232, 255, 244, ${(0.38 + breath * 0.20).toFixed(3)})`);
    aura.addColorStop(0.65, `rgba(116, 226, 194, ${(0.22 + breath * 0.14).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(92, 198, 168, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 11 + breath * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Expanding inked harmonic diamond wave
    const r = 3.2 + ripple * 8.2;
    ctx.strokeStyle = `rgba(222, 255, 242, ${((1 - ripple) * 0.88).toFixed(3)})`;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.stroke();

    // Center inked ivory-jade harmonic jewel
    const core = 3.6 + breath * 0.9;
    ctx.fillStyle = '#17211f';
    ctx.beginPath();
    ctx.moveTo(cx, cy - core - 1.1);
    ctx.lineTo(cx + core + 1.1, cy);
    ctx.lineTo(cx, cy + core + 1.1);
    ctx.lineTo(cx - core - 1.1, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#eafcf4';
    ctx.beginPath();
    ctx.moveTo(cx, cy - core);
    ctx.lineTo(cx + core, cy);
    ctx.lineTo(cx, cy + core);
    ctx.lineTo(cx - core, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#8ef0ce';
    ctx.beginPath();
    ctx.moveTo(cx, cy - core * 0.45);
    ctx.lineTo(cx + core * 0.45, cy);
    ctx.lineTo(cx, cy + core * 0.45);
    ctx.lineTo(cx - core * 0.45, cy);
    ctx.closePath();
    ctx.fill();

    // Delicate cardinal cushion pips
    const pipAlpha = 0.52 + breath * 0.42;
    ctx.fillStyle = `rgba(232, 252, 242, ${pipAlpha.toFixed(3)})`;
    ctx.fillRect(cx - 2.5, iy + 5.2, 5, 1.1);
    ctx.fillRect(cx - 2.5, iy + TILE_PX - 6.3, 5, 1.1);
    ctx.fillRect(ix + 5.2, cy - 2.5, 1.1, 5);
    ctx.fillRect(ix + TILE_PX - 6.3, cy - 2.5, 1.1, 5);
    ctx.restore();
  }

  /**
   * Razor-crisp 45° beveled brass deflector mirror clearly distinguishing
   * the gleaming reflective hypotenuse face from the dark cross-hatched solid back.
   */
  drawWedgeTile(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: 'wedgeNE' | 'wedgeNW' | 'wedgeSE' | 'wedgeSW',
    time: number
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const baseKey = `wedge2x:${kind}`;
    let baseCanvas = this.cache.get(baseKey);
    if (!baseCanvas) {
      baseCanvas = this.buildWedgeBase(kind);
      this.cache.set(baseKey, baseCanvas);
    }
    ctx.drawImage(baseCanvas, ix, iy, TILE_PX, TILE_PX);

    // Sweeping specular glint bead traveling along the reflective mirror hypotenuse
    const t = (time * 0.85 + (ix + iy) * 0.004) % 1;
    let x1 = 2;
    let y1 = 2;
    let x2 = TILE_PX - 2;
    let y2 = TILE_PX - 2;
    if (kind === 'wedgeNW' || kind === 'wedgeSE') {
      x1 = TILE_PX - 2;
      y1 = 2;
      x2 = 2;
      y2 = TILE_PX - 2;
    }

    const pulse = 0.55 + 0.45 * Math.sin(time * 4.2 + ix * 0.03);
    const gx = ix + x1 + (x2 - x1) * t;
    const gy = iy + y1 + (y2 - y1) * t;

    ctx.save();
    ctx.strokeStyle = `rgba(246, 232, 184, ${(0.22 + pulse * 0.20).toFixed(3)})`;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ix + x1, iy + y1);
    ctx.lineTo(ix + x2, iy + y2);
    ctx.stroke();

    // Soft bright mirror glint diamond
    const alpha = Math.sin(t * Math.PI) * 0.95;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.moveTo(gx, gy - 3.0);
    ctx.lineTo(gx + 3.0, gy);
    ctx.lineTo(gx, gy + 3.0);
    ctx.lineTo(gx - 3.0, gy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Soft ink-washed contact ambient occlusion shadows + delicate overhang hatching
   * cast onto exposed air edges adjacent to solid masonry `(tx, ty)`.
   */
  drawContactAO(
    ctx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    mask: number
  ): void {
    const m = mask & 0x0f;
    if (m === 0x0f) return;

    const x = tx * TILE_PX;
    const y = ty * TILE_PX;
    const hasN = (m & MASK_N) !== 0;
    const hasE = (m & MASK_E) !== 0;
    const hasS = (m & MASK_S) !== 0;
    const hasW = (m & MASK_W) !== 0;

    ctx.save();
    // Bottom overhang drop shadow (strongest, grounds ceiling & ledges cleanly)
    if (!hasS) {
      const g = ctx.createLinearGradient(0, y + TILE_PX, 0, y + TILE_PX + 8);
      g.addColorStop(0, 'rgba(12, 10, 18, 0.34)');
      g.addColorStop(0.5, 'rgba(12, 10, 18, 0.14)');
      g.addColorStop(1, 'rgba(12, 10, 18, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(
        x + (hasW ? 0 : 2),
        y + TILE_PX,
        TILE_PX - (hasW ? 0 : 2) - (hasE ? 0 : 2),
        8
      );
      // Whisper-thin diagonal hatching just beneath stone overhangs
      drawDiagonalHatching(
        ctx,
        x + (hasW ? 0 : 2),
        y + TILE_PX,
        TILE_PX - (hasW ? 0 : 2) - (hasE ? 0 : 2),
        3.5,
        4.5,
        'rgba(14, 12, 20, 0.18)',
        0.65
      );
    }
    // Top soft atmospheric rim crease
    if (!hasN) {
      const g = ctx.createLinearGradient(0, y, 0, y - 4);
      g.addColorStop(0, 'rgba(12, 10, 18, 0.16)');
      g.addColorStop(1, 'rgba(12, 10, 18, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(
        x + (hasW ? 0 : 2),
        y - 4,
        TILE_PX - (hasW ? 0 : 2) - (hasE ? 0 : 2),
        4
      );
    }
    // Right contact AO
    if (!hasE) {
      const g = ctx.createLinearGradient(x + TILE_PX, 0, x + TILE_PX + 5.5, 0);
      g.addColorStop(0, 'rgba(12, 10, 18, 0.25)');
      g.addColorStop(1, 'rgba(12, 10, 18, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(
        x + TILE_PX,
        y + (hasN ? 0 : 2),
        5.5,
        TILE_PX - (hasN ? 0 : 2) - (hasS ? 0 : 2)
      );
    }
    // Left contact AO
    if (!hasW) {
      const g = ctx.createLinearGradient(x, 0, x - 5, 0);
      g.addColorStop(0, 'rgba(12, 10, 18, 0.20)');
      g.addColorStop(1, 'rgba(12, 10, 18, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(
        x - 5,
        y + (hasN ? 0 : 2),
        5,
        TILE_PX - (hasN ? 0 : 2) - (hasS ? 0 : 2)
      );
    }
    ctx.restore();
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* Structural 32×32 ligne-claire offscreen builders                         */
  /* ──────────────────────────────────────────────────────────────────────── */

  private buildSolidTile(biome: BiomeId, mask: number, variant: number): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX, TILE_PX, true);
    const d = this.getColors(biome);
    const pal = d.pal;
    const S = TILE_PX;

    const hasN = (mask & MASK_N) !== 0;
    const hasE = (mask & MASK_E) !== 0;
    const hasS = (mask & MASK_S) !== 0;
    const hasW = (mask & MASK_W) !== 0;
    const isInterior = mask === 0x0f;
    const seed =
      variant * 131 + biome.charCodeAt(0) * 17 + biome.charCodeAt(biome.length - 1) * 7;

    // Clip softly for chamfered exposed outer corners
    ctx.save();
    if (!hasN || !hasE || !hasS || !hasW) {
      const rTL = !hasN && !hasW ? 2.2 : 0;
      const rTR = !hasN && !hasE ? 2.2 : 0;
      const rBR = !hasS && !hasE ? 2.2 : 0;
      const rBL = !hasS && !hasW ? 2.2 : 0;
      ctx.beginPath();
      ctx.moveTo(rTL, 0);
      ctx.lineTo(S - rTR, 0);
      if (rTR) ctx.lineTo(S, rTR);
      ctx.lineTo(S, S - rBR);
      if (rBR) ctx.lineTo(S - rBR, S);
      ctx.lineTo(rBL, S);
      if (rBL) ctx.lineTo(0, S - rBL);
      ctx.lineTo(0, rTL);
      ctx.closePath();
      ctx.clip();
    }

    // 1. Base stone matte fill
    ctx.fillStyle = pal.tileBase;
    ctx.fillRect(0, 0, S, S);

    // 2. Ashlar stone courses with soft matte watercolor mottling
    const midY = variant % 3 === 1 ? 15 : 16;
    const seamTop =
      variant === 0 ? 15 : variant === 1 ? 21 : variant === 2 ? 10 : variant === 3 ? 17 : variant === 4 ? 12 : 20;
    const seamBot = ((seamTop + 15) % 22) + 5;

    const blocks: Array<[number, number, number, number, number]> = [
      [0, 0, seamTop, midY, 1],
      [seamTop, 0, S - seamTop, midY, 2],
      [0, midY, seamBot, S - midY, 3],
      [seamBot, midY, S - seamBot, S - midY, 4],
    ];

    for (const [bx, by, bw, bh, bi] of blocks) {
      const n = hash2d(bi, variant, seed);
      if (n < 0.34) {
        ctx.fillStyle = d.blockDark;
        ctx.fillRect(bx, by, bw, bh);
      } else if (n > 0.68) {
        ctx.fillStyle = d.blockLight;
        ctx.fillRect(bx, by, bw, bh);
      }
      drawStoneWatercolorWash(ctx, bx, by, bw, bh, d, seed + bi * 23);

      // Hand-drawn subtle inner catchlight lip (top & left of each stone)
      ctx.fillStyle = rgbaOf(d.light, isInterior ? 0.14 : d.isLightStone ? 0.35 : 0.24);
      ctx.fillRect(bx + 0.8, by + 0.8, Math.max(0, bw - 1.6), 1.0);
      ctx.fillRect(bx + 0.8, by + 0.8, 0.9, Math.max(0, bh - 1.6));
    }

    // 3. Diagonal bande-dessinée cross-hatching on shadowed interiors & undersides
    if (isInterior) {
      ctx.fillStyle = d.interiorShade;
      ctx.fillRect(0, 0, S, S);
      drawDiagonalHatching(ctx, 0, 0, S, S, 4.6, pal.hatchColor, 0.72, variant % 2 === 0);
    } else {
      // Lower course gently shaded along underside / right edge for carved mass
      if (!hasS) {
        drawDiagonalHatching(ctx, 0, S - 9, S, 9, 4.0, pal.hatchColor, 0.75, false);
      }
      if (!hasE) {
        drawDiagonalHatching(ctx, S - 8, 0, 8, S, 4.2, pal.hatchColor, 0.72, false);
      }
      // Subtle hatching tucked into the recessed shadow pocket of one brick per tile
      if (variant === 1 || variant === 3 || variant === 5) {
        const hb = blocks[variant % 4];
        drawDiagonalHatching(ctx, hb[0] + 1, hb[1] + hb[3] - 6, hb[2] - 2, 5.5, 4.8, pal.hatchColor, 0.6);
      }
    }

    // 4. Crisp hand-inked mortar lines separating ashlar courses
    ctx.strokeStyle = rgbaOf(d.mortar, isInterior ? 0.65 : 0.88);
    ctx.lineWidth = isInterior ? 0.85 : 1.05;
    ctx.beginPath();
    ctx.moveTo(0, midY + 0.5);
    ctx.lineTo(S, midY + 0.5);
    ctx.moveTo(seamTop + 0.5, 0);
    ctx.lineTo(seamTop + 0.5, midY + 0.5);
    ctx.moveTo(seamBot + 0.5, midY + 0.5);
    ctx.lineTo(seamBot + 0.5, S);
    ctx.stroke();

    // 5. Delicate inked stone hairline fractures on weathered variants
    if (variant === 2 || variant === 4 || variant === 5) {
      const cx = 5 + hash2d(variant, 3, seed) * 16;
      const cy = 4 + hash2d(variant, 7, seed) * 8;
      ctx.strokeStyle = rgbaOf(d.ink, isInterior ? 0.42 : 0.68);
      ctx.lineWidth = 0.75;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 1.4, cy + 3.2);
      ctx.lineTo(cx + 3.8, cy + 4.8);
      ctx.lineTo(cx + 4.6, cy + 7.8);
      ctx.stroke();

      ctx.strokeStyle = rgbaOf(d.light, 0.25);
      ctx.beginPath();
      ctx.moveTo(cx + 0.9, cy + 0.5);
      ctx.lineTo(cx + 2.3, cy + 3.2);
      ctx.stroke();
    }

    // 6. Biome-specific overgrown nature, patina, filigree & runes
    this.paintBiomeDetail(ctx, biome, d, mask, variant, midY, seamTop, seamBot, seed);

    // 7. Exposed edge architectural bevel highlights
    if (!hasN) {
      const grad = ctx.createLinearGradient(0, 1.5, 0, 6);
      grad.addColorStop(0, pal.tileEdge);
      grad.addColorStop(0.55, pal.tileLight);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 1.4, S, 4.6);
      if (biome === 'vault') {
        ctx.fillStyle = pal.trimLight;
        ctx.fillRect(0, 2.2, S, 1.2);
      } else if (biome === 'vermilion') {
        ctx.fillStyle = pal.trimBase;
        ctx.fillRect(0, 2.8, S, 1.2);
      }
    }
    if (!hasS) {
      ctx.fillStyle = rgbaOf(d.ink, d.isLightStone ? 0.16 : 0.34);
      ctx.fillRect(0, S - 4.2, S, 3.2);
      ctx.fillStyle = rgbaOf(d.edge, 0.22);
      ctx.fillRect(0, S - 5, S, 0.8);
    }
    if (!hasW) {
      ctx.fillStyle = rgbaOf(d.edge, d.isLightStone ? 0.6 : 0.38);
      ctx.fillRect(1.5, hasN ? 0 : 1.5, 1.4, S - (hasN ? 0 : 1.5) - (hasS ? 0 : 1.5));
    }
    if (!hasE) {
      ctx.fillStyle = rgbaOf(d.dark, d.isLightStone ? 0.28 : 0.45);
      ctx.fillRect(S - 3.2, hasN ? 0 : 1.5, 1.8, S - (hasN ? 0 : 1.5) - (hasS ? 0 : 1.5));
    }

    // 8. Overgrown flora clinging to exposed edges
    if (biome === 'gate' || biome === 'jade' || biome === 'observatory' || biome === 'vault') {
      this.paintOvergrownFlora(ctx, biome, d, hasN, hasS, variant, seed);
    }

    // 9. Small antique brass rivets on exposed architectural corners
    if (!hasN && !hasW && (biome !== 'fracture' || variant % 2 === 0)) {
      drawInkRivet(ctx, 4.8, 4.8, 1.15, pal.trimLight, pal.trimBase, pal.inkColor);
    }
    if (!hasN && !hasE && (biome !== 'fracture' || variant % 2 === 0)) {
      drawInkRivet(ctx, S - 4.8, 4.8, 1.15, pal.trimLight, pal.trimBase, pal.inkColor);
    }
    if (!hasS && !hasW && biome !== 'jade' && biome !== 'fracture') {
      drawInkRivet(ctx, 4.8, S - 4.8, 1.05, pal.trimLight, pal.trimBase, pal.inkColor);
    }
    if (!hasS && !hasE && biome !== 'jade' && biome !== 'fracture') {
      drawInkRivet(ctx, S - 4.8, S - 4.8, 1.05, pal.trimLight, pal.trimBase, pal.inkColor);
    }

    ctx.restore();

    // 10. Signature crisp LIGNE-CLAIRE outer ink contour (1.6–2.0px feel)
    if (!hasN || !hasE || !hasS || !hasW) {
      ctx.save();
      ctx.strokeStyle = pal.inkColor;
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (!hasN) {
        ctx.moveTo(!hasW ? 1.8 : 0, 0.9);
        ctx.lineTo(!hasE ? S - 1.8 : S, 0.9);
      }
      if (!hasE) {
        ctx.moveTo(S - 0.9, !hasN ? 1.8 : 0);
        ctx.lineTo(S - 0.9, !hasS ? S - 1.8 : S);
      }
      if (!hasS) {
        ctx.moveTo(!hasE ? S - 1.8 : S, S - 0.9);
        ctx.lineTo(!hasW ? 1.8 : 0, S - 0.9);
      }
      if (!hasW) {
        ctx.moveTo(0.9, !hasS ? S - 1.8 : S);
        ctx.lineTo(0.9, !hasN ? 1.8 : 0);
      }
      // Crisp chamfer diagonal strokes sealing convex corners
      if (!hasN && !hasW) {
        ctx.moveTo(0.9, 2.5);
        ctx.lineTo(2.5, 0.9);
      }
      if (!hasN && !hasE) {
        ctx.moveTo(S - 2.5, 0.9);
        ctx.lineTo(S - 0.9, 2.5);
      }
      if (!hasS && !hasW) {
        ctx.moveTo(0.9, S - 2.5);
        ctx.lineTo(2.5, S - 0.9);
      }
      if (!hasS && !hasE) {
        ctx.moveTo(S - 2.5, S - 0.9);
        ctx.lineTo(S - 0.9, S - 2.5);
      }
      ctx.stroke();
      ctx.restore();
    }

    return canvas;
  }

  private paintBiomeDetail(
    ctx: CanvasRenderingContext2D,
    biome: BiomeId,
    d: DerivedColors,
    mask: number,
    variant: number,
    midY: number,
    seamTop: number,
    seamBot: number,
    seed: number
  ): void {
    const pal = d.pal;
    const S = TILE_PX;

    switch (biome) {
      case 'gate': {
        // Warm sandstone horizontal grain & faint antique brass compass tick
        ctx.strokeStyle = rgbaOf(d.light, 0.24);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(2, 7.5 + (variant % 3));
        ctx.lineTo(S - 2, 7.5 + (variant % 3));
        ctx.stroke();
        if (variant === 1 || variant === 4) {
          ctx.strokeStyle = rgbaOf(d.trimBase, 0.5);
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(11, midY + 6.5);
          ctx.lineTo(21, midY + 6.5);
          ctx.moveTo(16, midY + 4);
          ctx.lineTo(16, midY + 9);
          ctx.stroke();
        }
        break;
      }
      case 'vermilion': {
        // Muted rose-terracotta lacquer horizontal frieze & gold leaf accents
        ctx.fillStyle = rgbaOf(d.trimBase, 0.65);
        ctx.fillRect(0, midY - 2.5, S, 1.3);
        ctx.fillRect(0, midY + 2.2, S, 1.3);
        ctx.strokeStyle = rgbaOf(d.accent, 0.6);
        ctx.lineWidth = 0.8;
        if (variant % 2 === 0) {
          ctx.strokeRect(5.5, 4.5, 7, 6);
          ctx.strokeRect(S - 12.5, midY + 5, 7, 6);
        } else {
          ctx.beginPath();
          ctx.moveTo(8, 6.5);
          ctx.lineTo(24, 6.5);
          ctx.moveTo(8, 25.5);
          ctx.lineTo(24, 25.5);
          ctx.stroke();
        }
        break;
      }
      case 'jade': {
        // Deep cistern mineral washes & pale coral fan inlays on quiet edges
        ctx.fillStyle = rgbaOf(d.accent, 0.14);
        ctx.fillRect(2, 6 + (variant % 3), S - 4, 1.2);
        ctx.fillRect(5, 22 - (variant % 2), S - 10, 1.1);
        if ((mask & MASK_S) === 0) {
          ctx.fillStyle = rgbaOf(d.dark, 0.34);
          ctx.fillRect(0, S - 7, S, 4.5);
        }
        break;
      }
      case 'foundry': {
        // Burnished sienna copper patina / verdigris oxidation bloom + glowing vents
        const rustX = 6 + hash2d(variant, 13, seed) * 20;
        const rustY = 6 + hash2d(variant, 21, seed) * 20;
        const rustG = ctx.createRadialGradient(rustX, rustY, 1, rustX, rustY, 10);
        rustG.addColorStop(0, variant % 2 === 0 ? 'rgba(92, 148, 128, 0.24)' : 'rgba(186, 98, 48, 0.30)');
        rustG.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rustG;
        ctx.beginPath();
        ctx.arc(rustX, rustY, 10, 0, Math.PI * 2);
        ctx.fill();

        // Apricot heat-seam hairline peeking between riveted plates
        const glowAmt = variant % 2 === 1 ? 0.78 : 0.36;
        ctx.strokeStyle = `rgba(247, 172, 101, ${(glowAmt * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        if (variant % 2 === 1) {
          ctx.moveTo(seamTop + 0.5, 3);
          ctx.lineTo(seamTop + 0.5, midY + 0.5);
          ctx.lineTo(seamTop + 6, midY + 0.5);
        } else {
          ctx.moveTo(4, midY + 0.5);
          ctx.lineTo(10, midY + 0.5);
          ctx.moveTo(21, midY + 0.5);
          ctx.lineTo(28, midY + 0.5);
        }
        ctx.stroke();

        drawInkRivet(ctx, Math.max(4, seamTop - 3.5), 5.5, 1.0, pal.trimLight, pal.trimBase, pal.inkColor);
        drawInkRivet(ctx, Math.min(S - 4, seamBot + 3.5), midY + 4.5, 1.0, pal.trimLight, pal.trimBase, pal.inkColor);
        break;
      }
      case 'archive': {
        // Indigo dust filigree — delicate silver-lavender geometric hairlines
        ctx.strokeStyle = rgbaOf(d.trimLight, 0.42);
        ctx.lineWidth = 0.75;
        if (variant === 0 || variant === 3) {
          ctx.beginPath();
          ctx.moveTo(4.5, 10.5);
          ctx.lineTo(4.5, 4.5);
          ctx.lineTo(10.5, 4.5);
          ctx.moveTo(S - 4.5, S - 10.5);
          ctx.lineTo(S - 4.5, S - 4.5);
          ctx.lineTo(S - 10.5, S - 4.5);
          ctx.stroke();
        } else if (variant === 1 || variant === 4) {
          ctx.beginPath();
          ctx.moveTo(4, midY - 7.5);
          ctx.lineTo(28, midY - 7.5);
          ctx.stroke();
          ctx.fillStyle = rgbaOf(d.accent, 0.72);
          ctx.beginPath();
          ctx.moveTo(16, midY - 9.8);
          ctx.lineTo(18.3, midY - 7.5);
          ctx.lineTo(16, midY - 5.2);
          ctx.lineTo(13.7, midY - 7.5);
          ctx.closePath();
          ctx.fill();
        } else {
          // Subtle quarter-arc astrolabe filigree
          ctx.beginPath();
          ctx.arc(0, S, 13, -Math.PI * 0.5, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(S, 0, 10, Math.PI * 0.5, Math.PI);
          ctx.stroke();
        }
        break;
      }
      case 'observatory': {
        // Delicate brass meridian line & 4-point cyan starlight filigree
        ctx.strokeStyle = rgbaOf(d.trimBase, 0.48);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(4, midY - 1.5);
        ctx.lineTo(28, midY - 1.5);
        ctx.stroke();

        const sx = 6 + hash2d(variant, 2, seed) * 20;
        const sy = 6 + hash2d(variant, 5, seed) * 7;
        ctx.strokeStyle = rgbaOf(d.accent, 0.7);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(sx - 2.2, sy);
        ctx.lineTo(sx + 2.2, sy);
        ctx.moveTo(sx, sy - 2.2);
        ctx.lineTo(sx, sy + 2.2);
        ctx.stroke();
        ctx.fillStyle = '#eafaff';
        ctx.beginPath();
        ctx.arc(sx, sy, 0.7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'fracture': {
        // Muted magenta & teal watercolor rift bleed leaking through sharp seam cracks
        const r = hash2d(variant, 11, seed);
        if (r > 0.25) {
          const rx = seamTop + 2;
          const rg = ctx.createRadialGradient(rx, 11, 0.5, rx, 11, 10);
          rg.addColorStop(0, variant % 2 === 0 ? 'rgba(220, 153, 245, 0.34)' : 'rgba(116, 212, 212, 0.30)');
          rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(rx, 11, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = variant % 2 === 0 ? 'rgba(232, 180, 250, 0.82)' : 'rgba(154, 232, 230, 0.82)';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(seamTop + 0.5, 3);
          ctx.lineTo(seamTop + 2.2, 8.5);
          ctx.lineTo(seamTop + 0.8, 12.2);
          ctx.lineTo(seamTop + 4.4, 15.8);
          ctx.stroke();
        }
        break;
      }
      case 'vault': {
        // Luminous ivory alabaster with delicate silver-gold hairline runes
        ctx.strokeStyle = rgbaOf(d.trimBase, 0.56);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(3, midY - 1.5);
        ctx.lineTo(S - 3, midY - 1.5);
        ctx.stroke();
        ctx.strokeStyle = rgbaOf(d.trimLight, 0.72);
        ctx.beginPath();
        ctx.moveTo(5, 5.5);
        ctx.lineTo(S - 5, 5.5);
        ctx.stroke();

        if (variant === 0 || variant === 2 || variant === 4) {
          // Silver-gold celestial rune diamond & halo
          ctx.strokeStyle = pal.trimBase;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(16, 19.5);
          ctx.lineTo(19.5, 23);
          ctx.lineTo(16, 26.5);
          ctx.lineTo(12.5, 23);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = '#fff9df';
          ctx.beginPath();
          ctx.arc(16, 23, 1.0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = rgbaOf(d.trimBase, 0.5);
          ctx.beginPath();
          ctx.moveTo(8, 20);
          ctx.lineTo(8, 26);
          ctx.moveTo(24, 20);
          ctx.lineTo(24, 26);
          ctx.moveTo(12, 23);
          ctx.lineTo(20, 23);
          ctx.stroke();
        }
        break;
      }
    }
  }

  private paintOvergrownFlora(
    ctx: CanvasRenderingContext2D,
    biome: BiomeId,
    d: DerivedColors,
    hasN: boolean,
    hasS: boolean,
    variant: number,
    seed: number
  ): void {
    const S = TILE_PX;
    const pal = d.pal;
    const mossHi = mixHex(d.moss, [228, 245, 208], 0.42);
    const mossDark = mixHex(d.moss, d.ink, 0.45);
    const isLush = biome === 'jade' || biome === 'gate';

    // Top moss cushions & delicate pale coral fans (jade)
    if (!hasN && isLush) {
      const count = biome === 'jade' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const cx = 4 + hash2d(i, variant, seed + 41) * (S - 8);
        const rx = 3.2 + hash2d(variant, i, seed + 47) * 3.8;
        const ry = 2.0 + hash2d(i, seed, 53) * 2.1;

        ctx.fillStyle = mossDark;
        ctx.beginPath();
        ctx.ellipse(cx, 2.2, rx + 0.6, ry + 0.6, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = pal.moss ?? '#6e8c68';
        ctx.beginPath();
        ctx.ellipse(cx, 1.8, rx, ry, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = mossHi;
        ctx.beginPath();
        ctx.ellipse(cx - 0.5, 1.7, rx * 0.65, ry * 0.42, 0, 0, Math.PI);
        ctx.fill();
      }

      // Pale coral fan sprouting delicately from cistern edges
      if (biome === 'jade' && (variant === 0 || variant === 3)) {
        const fx = variant === 0 ? 11 : 21;
        ctx.save();
        ctx.strokeStyle = pal.inkColor;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx, 2.5);
        ctx.quadraticCurveTo(fx - 3, 5.2, fx - 4.5, 8.2);
        ctx.moveTo(fx, 2.5);
        ctx.quadraticCurveTo(fx + 0.4, 5.5, fx + 0.2, 8.8);
        ctx.moveTo(fx, 2.5);
        ctx.quadraticCurveTo(fx + 3, 5.0, fx + 4.2, 7.6);
        ctx.stroke();

        ctx.strokeStyle = pal.floraAccent ?? '#f2afa4';
        ctx.lineWidth = 0.95;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Delicate trailing vines hanging below overhangs
    if (!hasS && (isLush || (biome === 'vault' && variant === 2))) {
      for (let i = 0; i < 2; i++) {
        if (hash2d(i, variant, seed + 83) < 0.36) continue;
        const vx = 6 + hash2d(variant, i, seed + 97) * (S - 12);
        const len = 4 + hash2d(i, seed, 103) * 5.2;
        ctx.save();
        ctx.strokeStyle = pal.inkColor;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(vx, S - 1.5);
        ctx.quadraticCurveTo(vx + (i === 0 ? 1.8 : -1.8), S - 1.5 - len * 0.5, vx, S - 1.5 - len);
        ctx.stroke();

        ctx.strokeStyle = biome === 'vault' ? pal.trimLight : mossHi;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private buildTrimTile(biome: BiomeId, mask: number): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX, TILE_PX, true);
    const d = this.getColors(biome);
    const pal = d.pal;
    const S = TILE_PX;

    const hasN = (mask & MASK_N) !== 0;
    const hasE = (mask & MASK_E) !== 0;
    const hasS = (mask & MASK_S) !== 0;
    const hasW = (mask & MASK_W) !== 0;

    // Antique brass / lacquer base with warm vertical gradient
    const bg = ctx.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, pal.trimLight);
    bg.addColorStop(0.22, pal.trimBase);
    bg.addColorStop(0.82, pal.trimBase);
    bg.addColorStop(1, pal.trimDark);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // Recessed frieze band with fine diagonal hatching
    ctx.fillStyle = mixHex(d.trimDark, d.ink, 0.36);
    ctx.fillRect(2, 6, S - 4, S - 12);
    drawDiagonalHatching(ctx, 2, 6, S - 4, S - 12, 4.0, 'rgba(12, 10, 16, 0.25)', 0.65);

    // Linked classical key-fret (回) meander pattern in bright antique brass
    ctx.strokeStyle = pal.trimBase;
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    const drawFret = (ox: number, oy: number) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy + 11);
      ctx.lineTo(ox, oy);
      ctx.lineTo(ox + 10, oy);
      ctx.lineTo(ox + 10, oy + 11);
      ctx.lineTo(ox + 3, oy + 11);
      ctx.lineTo(ox + 3, oy + 4);
      ctx.lineTo(ox + 7, oy + 4);
      ctx.lineTo(ox + 7, oy + 7.5);
      ctx.stroke();
    };
    drawFret(5, 10.5);
    drawFret(17, 10.5);

    // Crisp ivory-gold specular edge lines along meander top
    ctx.strokeStyle = pal.trimLight;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(5, 10.2);
    ctx.lineTo(15, 10.2);
    ctx.moveTo(17, 10.2);
    ctx.lineTo(27, 10.2);
    ctx.stroke();

    // Inner cornice ink lines
    ctx.strokeStyle = rgbaOf(d.ink, 0.72);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(S, 6);
    ctx.moveTo(0, S - 6);
    ctx.lineTo(S, S - 6);
    ctx.stroke();

    // Corner rivets
    drawInkRivet(ctx, 3.6, 3.6, 1.25, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, S - 3.6, 3.6, 1.25, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, 3.6, S - 3.6, 1.25, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, S - 3.6, S - 3.6, 1.25, pal.trimLight, pal.trimBase, pal.inkColor);

    // Ligne-claire exterior ink contour
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    if (!hasN) {
      ctx.moveTo(0, 0.9);
      ctx.lineTo(S, 0.9);
    }
    if (!hasS) {
      ctx.moveTo(0, S - 0.9);
      ctx.lineTo(S, S - 0.9);
    }
    if (!hasW) {
      ctx.moveTo(0.9, 0);
      ctx.lineTo(0.9, S);
    }
    if (!hasE) {
      ctx.moveTo(S - 0.9, 0);
      ctx.lineTo(S - 0.9, S);
    }
    ctx.stroke();

    return canvas;
  }

  private buildCrateTile(biome: BiomeId): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX, TILE_PX, true);
    const d = this.getColors(biome);
    const pal = d.pal;
    const S = TILE_PX;

    const woodMid = biome === 'vault' ? '#a6875c' : biome === 'vermilion' ? '#70332b' : '#734f34';
    const woodLight = biome === 'vault' ? '#d4ba8c' : biome === 'vermilion' ? '#9e5042' : '#a1734d';
    const woodDark = biome === 'vault' ? '#664e32' : biome === 'vermilion' ? '#3d1915' : '#422a19';

    // Rounded timber body clipped cleanly
    ctx.save();
    roundedBlockPath(ctx, 1, 1, S - 2, S - 2, 2.2);
    ctx.fillStyle = woodMid;
    ctx.fill();
    ctx.clip();

    // Planks + subtle ink seams
    for (let y = 5; y < S - 4; y += 5) {
      ctx.fillStyle = woodLight;
      ctx.fillRect(3, y + 0.8, S - 6, 1.0);
      ctx.strokeStyle = rgbaOf(d.ink, 0.55);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(3, y);
      ctx.lineTo(S - 3, y);
      ctx.stroke();
    }

    // Subtle shadowed lower corner cross-hatching
    drawDiagonalHatching(ctx, 4, S - 13, S - 8, 9, 4.2, 'rgba(20, 14, 18, 0.28)', 0.65);

    // Diagonal brace with crisp ink outlines
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(3, 3);
    ctx.lineTo(S - 3, S - 3);
    ctx.stroke();
    ctx.strokeStyle = woodMid;
    ctx.lineWidth = 4.0;
    ctx.stroke();
    ctx.strokeStyle = woodLight;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.lineTo(S - 2, S - 4);
    ctx.stroke();

    // Brass perimeter straps
    ctx.fillStyle = pal.trimBase;
    ctx.fillRect(0, 0, S, 5);
    ctx.fillRect(0, S - 5, S, 5);
    ctx.fillRect(0, 0, 5, S);
    ctx.fillRect(S - 5, 0, 5, S);

    ctx.fillStyle = pal.trimLight;
    ctx.fillRect(1, 1.2, S - 2, 1.1);
    ctx.fillRect(1.2, 1, 1.1, S - 2);
    ctx.fillStyle = woodDark;
    ctx.fillRect(5, 5, S - 10, 1.0);

    // Inner inked recess border
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.0;
    ctx.strokeRect(5.2, 5.2, S - 10.4, S - 10.4);
    ctx.restore();

    // Outer crisp ligne-claire ink silhouette
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.85;
    roundedBlockPath(ctx, 1, 1, S - 2, S - 2, 2.2);
    ctx.stroke();

    drawInkRivet(ctx, 3.0, 3.0, 1.0, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, S - 3.0, 3.0, 1.0, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, 3.0, S - 3.0, 1.0, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, S - 3.0, S - 3.0, 1.0, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, HALF, HALF, 1.5, pal.trimLight, pal.trimBase, pal.inkColor);

    return canvas;
  }

  private buildArchTile(biome: BiomeId): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX, TILE_PX, true);
    const d = this.getColors(biome);
    const pal = d.pal;
    const S = TILE_PX;

    ctx.save();
    roundedBlockPath(ctx, 1, 1, S - 2, S - 2, 2.0);
    ctx.fillStyle = pal.tileBase;
    ctx.fill();
    ctx.clip();

    // Fluted carved stone column grooves with soft hatch shading
    for (let x = 5.5; x < S - 5; x += 6) {
      ctx.fillStyle = pal.tileDark;
      ctx.fillRect(x, 5, 2.0, S - 10);
      ctx.fillStyle = rgbaOf(d.light, 0.65);
      ctx.fillRect(x + 2.0, 5, 1.8, S - 10);
      ctx.strokeStyle = rgbaOf(d.ink, 0.45);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, 5);
      ctx.lineTo(x, S - 5);
      ctx.stroke();
    }

    drawDiagonalHatching(ctx, S - 7, 5, 6, S - 10, 4.0, pal.hatchColor, 0.7);

    // Top capital & bottom plinth in antique brass
    ctx.fillStyle = pal.trimBase;
    ctx.fillRect(0, 0, S, 5.5);
    ctx.fillRect(0, S - 5.5, S, 5.5);
    ctx.fillStyle = pal.trimLight;
    ctx.fillRect(1, 1.2, S - 2, 1.2);
    ctx.fillRect(1, S - 5.3, S - 2, 1.0);
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 5.5);
    ctx.lineTo(S, 5.5);
    ctx.moveTo(0, S - 5.5);
    ctx.lineTo(S, S - 5.5);
    ctx.stroke();

    // Central inked celestial ring relief medallion
    ctx.fillStyle = pal.inkColor;
    ctx.beginPath();
    ctx.arc(HALF, HALF, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.tileDark;
    ctx.beginPath();
    ctx.arc(HALF, HALF, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.trimBase;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(HALF, HALF, 5.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.trimLight;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(HALF, HALF, 5.8, Math.PI * 0.9, Math.PI * 1.65);
    ctx.stroke();
    ctx.fillStyle = pal.trimLight;
    ctx.beginPath();
    ctx.arc(HALF, HALF, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.85;
    roundedBlockPath(ctx, 1, 1, S - 2, S - 2, 2.0);
    ctx.stroke();
    return canvas;
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 2× supersampled dynamic tile builders                                    */
  /* ──────────────────────────────────────────────────────────────────────── */

  private buildCrumbleBase(biome: BiomeId): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX * DYN_SCALE, TILE_PX * DYN_SCALE, true);
    ctx.scale(DYN_SCALE, DYN_SCALE);
    const d = this.getColors(biome);
    const pal = d.pal;
    const S = TILE_PX;

    // Slightly irregular flaking silhouette so breakable blocks pop against solid masonry
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(3.2, 1.4);
    ctx.lineTo(13, 1.0);
    ctx.lineTo(15.2, 2.6);
    ctx.lineTo(28.8, 1.2);
    ctx.lineTo(S - 1.2, 3.8);
    ctx.lineTo(S - 1.5, 19.5);
    ctx.lineTo(S - 3.0, 21.8);
    ctx.lineTo(S - 1.4, S - 3.0);
    ctx.lineTo(S - 4.0, S - 1.4);
    ctx.lineTo(9.0, S - 1.2);
    ctx.lineTo(6.8, S - 3.1);
    ctx.lineTo(2.4, S - 1.6);
    ctx.lineTo(1.2, S - 4.8);
    ctx.lineTo(1.5, 12.2);
    ctx.lineTo(2.8, 10.0);
    ctx.lineTo(1.2, 4.2);
    ctx.closePath();

    ctx.fillStyle = mixHex(d.base, d.dark, 0.22);
    ctx.fill();
    ctx.clip();

    // Soft matte watercolor mottling & amber stress blush
    drawStoneWatercolorWash(ctx, 0, 0, S, S, d, 509);
    const stress = ctx.createRadialGradient(15.5, 12.8, 1, 15.5, 12.8, 14);
    stress.addColorStop(0, 'rgba(232, 156, 88, 0.24)');
    stress.addColorStop(1, 'rgba(232, 156, 88, 0)');
    ctx.fillStyle = stress;
    ctx.fillRect(0, 0, S, S);

    // Beveled rim + hatched lower instability band
    ctx.fillStyle = rgbaOf(d.edge, 0.45);
    ctx.fillRect(0, 1.0, S, 2.2);
    drawDiagonalHatching(ctx, 0, S - 9, S, 9, 3.8, pal.hatchColor, 0.72, false);

    // Deep hand-inked fissures splitting the stone into fractured plates
    ctx.strokeStyle = pal.inkColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.lineTo(11.5, 13.5);
    ctx.lineTo(18.5, 11.5);
    ctx.lineTo(25.5, 22);
    ctx.lineTo(28.5, 26);
    ctx.moveTo(11.5, 13.5);
    ctx.lineTo(7.5, 24.5);
    ctx.moveTo(18.5, 11.5);
    ctx.lineTo(26.5, 6.5);
    ctx.stroke();

    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(15, 13);
    ctx.lineTo(13, 27);
    ctx.moveTo(3, 17);
    ctx.lineTo(11.5, 14.5);
    ctx.stroke();

    // Subtle flaking highlight lip along upper fracture edges
    ctx.strokeStyle = rgbaOf(d.edge, 0.55);
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(5, 5.2);
    ctx.lineTo(12.2, 12.6);
    ctx.lineTo(19.0, 10.6);
    ctx.stroke();
    ctx.restore();

    // Crisp outer ligne-claire contour matching the chipped silhouette
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.85;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(3.2, 1.4);
    ctx.lineTo(13, 1.0);
    ctx.lineTo(15.2, 2.6);
    ctx.lineTo(28.8, 1.2);
    ctx.lineTo(S - 1.2, 3.8);
    ctx.lineTo(S - 1.5, 19.5);
    ctx.lineTo(S - 3.0, 21.8);
    ctx.lineTo(S - 1.4, S - 3.0);
    ctx.lineTo(S - 4.0, S - 1.4);
    ctx.lineTo(9.0, S - 1.2);
    ctx.lineTo(6.8, S - 3.1);
    ctx.lineTo(2.4, S - 1.6);
    ctx.lineTo(1.2, S - 4.8);
    ctx.lineTo(1.5, 12.2);
    ctx.lineTo(2.8, 10.0);
    ctx.lineTo(1.2, 4.2);
    ctx.closePath();
    ctx.stroke();

    return canvas;
  }

  private buildKeyBlockBase(biome: BiomeId): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX * DYN_SCALE, TILE_PX * DYN_SCALE, true);
    ctx.scale(DYN_SCALE, DYN_SCALE);
    const d = this.getColors(biome);
    const pal = d.pal;
    const S = TILE_PX;

    ctx.save();
    roundedBlockPath(ctx, 1.0, 1.0, S - 2.0, S - 2.0, 2.4);
    ctx.fillStyle = mixHex(d.dark, d.trimDark, 0.52);
    ctx.fill();
    ctx.clip();

    // Heavy antique brass framing bands
    ctx.fillStyle = pal.trimBase;
    ctx.fillRect(0, 0, S, 5.2);
    ctx.fillRect(0, S - 5.2, S, 5.2);
    ctx.fillRect(0, 0, 5.2, S);
    ctx.fillRect(S - 5.2, 0, 5.2, S);

    // Horizontal locking strap
    ctx.fillStyle = pal.trimBase;
    ctx.fillRect(2, HALF - 2.0, S - 4, 4.0);
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(2, HALF - 2.0, S - 4, 4.0);

    // Fine cross-hatched forged recess
    drawDiagonalHatching(ctx, 5.2, 5.2, S - 10.4, S - 10.4, 3.8, 'rgba(10, 8, 14, 0.28)', 0.65, true);

    // Brass highlight lip
    ctx.fillStyle = pal.trimLight;
    ctx.fillRect(1.5, 1.4, S - 3, 1.2);
    ctx.fillRect(1.4, 1.5, 1.2, S - 3);

    // Inked central escutcheon plaque
    roundedBlockPath(ctx, 8.8, 6.8, 14.4, 18.4, 3.0);
    ctx.fillStyle = '#231b21';
    ctx.fill();
    ctx.strokeStyle = pal.trimBase;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 0.85;
    roundedBlockPath(ctx, 8.0, 6.0, 16.0, 20.0, 3.4);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = pal.inkColor;
    ctx.lineWidth = 1.85;
    roundedBlockPath(ctx, 1.0, 1.0, S - 2.0, S - 2.0, 2.4);
    ctx.stroke();

    drawInkRivet(ctx, 3.2, 3.2, 1.2, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, S - 3.2, 3.2, 1.2, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, 3.2, S - 3.2, 1.2, pal.trimLight, pal.trimBase, pal.inkColor);
    drawInkRivet(ctx, S - 3.2, S - 3.2, 1.2, pal.trimLight, pal.trimBase, pal.inkColor);

    return canvas;
  }

  private buildSpikeTile(
    kind: 'spikeU' | 'spikeD' | 'spikeL' | 'spikeR',
    pal: BiomePalette
  ): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX * DYN_SCALE, TILE_PX * DYN_SCALE, true);
    ctx.scale(DYN_SCALE, DYN_SCALE);
    const S = TILE_PX;
    const ink = pal.inkColor ?? pal.spikeEdge;
    const bladeRgb = hexToRgb(pal.spikeColor);
    const edgeRgb = hexToRgb(pal.spikeEdge);
    const shaded = mixHex(bladeRgb, edgeRgb, 0.42);
    const highlight = mixHex(bladeRgb, [255, 252, 246], 0.55);

    ctx.save();
    ctx.translate(HALF, HALF);
    if (kind === 'spikeD') ctx.rotate(Math.PI);
    else if (kind === 'spikeR') ctx.rotate(Math.PI * 0.5);
    else if (kind === 'spikeL') ctx.rotate(-Math.PI * 0.5);
    ctx.translate(-HALF, -HALF);

    // Subtle danger halo behind thorn tips
    const glow = ctx.createRadialGradient(9.2, 7.5, 0.5, 9.2, 7.5, 7.5);
    glow.addColorStop(0, rgbaOf(hexToRgb(pal.spikeGlow), 0.34));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(9.2, 7.5, 7.5, 0, Math.PI * 2);
    ctx.fill();
    const glow2 = ctx.createRadialGradient(22.8, 7.5, 0.5, 22.8, 7.5, 7.5);
    glow2.addColorStop(0, rgbaOf(hexToRgb(pal.spikeGlow), 0.34));
    glow2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow2;
    ctx.beginPath();
    ctx.arc(22.8, 7.5, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // High-contrast porcelain-steel thorn blade with razor-crisp dark ink outline
    const drawThorn = (cx: number, tipY: number, halfW: number) => {
      const baseY = S - 5.2;
      // Lit left bevel
      ctx.fillStyle = pal.spikeColor;
      ctx.beginPath();
      ctx.moveTo(cx, tipY);
      ctx.lineTo(cx, baseY);
      ctx.lineTo(cx - halfW, baseY);
      ctx.closePath();
      ctx.fill();

      // Shaded right bevel
      ctx.fillStyle = shaded;
      ctx.beginPath();
      ctx.moveTo(cx, tipY);
      ctx.lineTo(cx + halfW, baseY);
      ctx.lineTo(cx, baseY);
      ctx.closePath();
      ctx.fill();

      // Crisp specular porcelain highlight ridge
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(cx - 0.3, tipY + 1.4);
      ctx.lineTo(cx - halfW + 1.4, baseY - 1.2);
      ctx.stroke();

      // Subtle center spine crease
      ctx.strokeStyle = rgbaOf(edgeRgb, 0.5);
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(cx, tipY + 1.2);
      ctx.lineTo(cx, baseY - 0.5);
      ctx.stroke();

      // Crisp dark ink outer contour
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, tipY);
      ctx.lineTo(cx + halfW, baseY);
      ctx.lineTo(cx - halfW, baseY);
      ctx.closePath();
      ctx.stroke();

      // High-visibility danger glint at razor tip
      ctx.fillStyle = pal.spikeGlow;
      ctx.beginPath();
      ctx.arc(cx, tipY + 1.3, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffaf5';
      ctx.beginPath();
      ctx.arc(cx - 0.2, tipY + 1.0, 0.6, 0, Math.PI * 2);
      ctx.fill();
    };

    // Flanking minor shoulder spurs
    drawThorn(3.2, 16.5, 2.3);
    drawThorn(28.8, 16.5, 2.3);
    // Primary twin porcelain-steel thorns
    drawThorn(9.2, 3.8, 5.4);
    drawThorn(22.8, 3.8, 5.4);

    // Grounded inked socket plate
    ctx.fillStyle = pal.tileDark;
    roundedBlockPath(ctx, 1.0, S - 6.0, S - 2.0, 5.2, 1.2);
    ctx.fill();
    ctx.fillStyle = rgbaOf(bladeRgb, 0.45);
    ctx.fillRect(2, S - 5.2, S - 4, 1.0);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    roundedBlockPath(ctx, 1.0, S - 6.0, S - 2.0, 5.2, 1.2);
    ctx.stroke();

    drawInkRivet(ctx, 4.2, S - 3.2, 0.85, pal.spikeColor, pal.tileBase, ink);
    drawInkRivet(ctx, HALF, S - 3.2, 0.85, pal.spikeColor, pal.tileBase, ink);
    drawInkRivet(ctx, S - 4.2, S - 3.2, 0.85, pal.spikeColor, pal.tileBase, ink);

    ctx.restore();
    return canvas;
  }

  private buildArrowBase(kind: 'arrowU' | 'arrowD' | 'arrowL' | 'arrowR'): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX * DYN_SCALE, TILE_PX * DYN_SCALE, true);
    ctx.scale(DYN_SCALE, DYN_SCALE);
    const S = TILE_PX;

    ctx.save();
    ctx.translate(HALF, HALF);
    if (kind === 'arrowD') ctx.rotate(Math.PI * 0.5);
    else if (kind === 'arrowL') ctx.rotate(Math.PI);
    else if (kind === 'arrowU') ctx.rotate(-Math.PI * 0.5);
    ctx.translate(-HALF, -HALF);

    // Carved antique brass housing with chamfered ink frame
    const brass = ctx.createLinearGradient(0, 0, 0, S);
    brass.addColorStop(0, '#ebd08a');
    brass.addColorStop(0.28, '#be9249');
    brass.addColorStop(0.8, '#966d2e');
    brass.addColorStop(1, '#5e4219');
    roundedBlockPath(ctx, 1.0, 1.0, S - 2.0, S - 2.0, 2.8);
    ctx.fillStyle = brass;
    ctx.fill();

    // Recessed deep cerulean ink wind-channel
    roundedBlockPath(ctx, 3.0, 4.4, S - 6.0, S - 8.8, 1.8);
    ctx.fillStyle = '#112536';
    ctx.fill();
    ctx.strokeStyle = '#17141f';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Subtle directional guide lines etched inside the channel
    ctx.strokeStyle = 'rgba(116, 206, 224, 0.28)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(4, 6.2);
    ctx.lineTo(S - 4, 6.2);
    ctx.moveTo(4, S - 6.2);
    ctx.lineTo(S - 4, S - 6.2);
    ctx.stroke();

    // Faint etched chevron tracks waiting for animated luminous sweep
    ctx.strokeStyle = 'rgba(72, 150, 172, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const cx of [10, 17.5, 25]) {
      ctx.beginPath();
      ctx.moveTo(cx - 3.8, 9.2);
      ctx.lineTo(cx + 2.6, HALF);
      ctx.lineTo(cx - 3.8, S - 9.2);
      ctx.stroke();
    }

    // Crisp outer ligne-claire ink outline
    ctx.strokeStyle = '#17141f';
    ctx.lineWidth = 1.85;
    roundedBlockPath(ctx, 1.0, 1.0, S - 2.0, S - 2.0, 2.8);
    ctx.stroke();

    drawInkRivet(ctx, 3.2, 2.8, 0.9, '#fff0b8', '#c89b4b', '#17141f');
    drawInkRivet(ctx, S - 3.2, 2.8, 0.9, '#fff0b8', '#c89b4b', '#17141f');
    drawInkRivet(ctx, 3.2, S - 2.8, 0.9, '#fff0b8', '#c89b4b', '#17141f');
    drawInkRivet(ctx, S - 3.2, S - 2.8, 0.9, '#fff0b8', '#c89b4b', '#17141f');

    ctx.restore();
    return canvas;
  }

  private buildBounceBase(): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX * DYN_SCALE, TILE_PX * DYN_SCALE, true);
    ctx.scale(DYN_SCALE, DYN_SCALE);
    const S = TILE_PX;

    // Antique inked brass bezel
    const bezel = ctx.createLinearGradient(0, 0, S, S);
    bezel.addColorStop(0, '#f2dda0');
    bezel.addColorStop(0.5, '#c29a52');
    bezel.addColorStop(1, '#6e5222');
    roundedBlockPath(ctx, 1.0, 1.0, S - 2.0, S - 2.0, 3.6);
    ctx.fillStyle = bezel;
    ctx.fill();
    ctx.strokeStyle = '#17141f';
    ctx.lineWidth = 1.85;
    ctx.stroke();

    // Soft pale jade / ivory harmonic cushion seat
    roundedBlockPath(ctx, 3.6, 3.6, S - 7.2, S - 7.2, 3.2);
    const pad = ctx.createRadialGradient(HALF - 2.5, HALF - 2.5, 1.5, HALF, HALF, 15);
    pad.addColorStop(0, '#f0fcf6');
    pad.addColorStop(0.5, '#9ce8cc');
    pad.addColorStop(0.86, '#4ab394');
    pad.addColorStop(1, '#26695a');
    ctx.fillStyle = pad;
    ctx.fill();
    ctx.strokeStyle = '#162420';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Delicate inner concentric harmonic ring
    ctx.strokeStyle = 'rgba(24, 66, 56, 0.34)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(HALF, HALF, 8.8, 0, Math.PI * 2);
    ctx.stroke();

    // Corner brass rivets
    drawInkRivet(ctx, 3.6, 3.6, 1.05, '#fff4cf', '#c9a154', '#17141f');
    drawInkRivet(ctx, S - 3.6, 3.6, 1.05, '#fff4cf', '#c9a154', '#17141f');
    drawInkRivet(ctx, 3.6, S - 3.6, 1.05, '#fff4cf', '#c9a154', '#17141f');
    drawInkRivet(ctx, S - 3.6, S - 3.6, 1.05, '#fff4cf', '#c9a154', '#17141f');

    return canvas;
  }

  private buildWedgeBase(kind: 'wedgeNE' | 'wedgeNW' | 'wedgeSE' | 'wedgeSW'): HTMLCanvasElement {
    const [canvas, ctx] = createOffscreen(TILE_PX * DYN_SCALE, TILE_PX * DYN_SCALE, true);
    ctx.scale(DYN_SCALE, DYN_SCALE);
    const S = TILE_PX;

    let tri: [[number, number], [number, number], [number, number]];
    let h1: [number, number];
    let h2: [number, number];
    let corner90: [number, number];

    switch (kind) {
      case 'wedgeNE':
        tri = [[0.8, 0.8], [0.8, S - 0.8], [S - 0.8, S - 0.8]];
        h1 = [0.8, 0.8];
        h2 = [S - 0.8, S - 0.8];
        corner90 = [0.8, S - 0.8];
        break;
      case 'wedgeNW':
        tri = [[S - 0.8, 0.8], [S - 0.8, S - 0.8], [0.8, S - 0.8]];
        h1 = [S - 0.8, 0.8];
        h2 = [0.8, S - 0.8];
        corner90 = [S - 0.8, S - 0.8];
        break;
      case 'wedgeSE':
        tri = [[0.8, 0.8], [S - 0.8, 0.8], [0.8, S - 0.8]];
        h1 = [S - 0.8, 0.8];
        h2 = [0.8, S - 0.8];
        corner90 = [0.8, 0.8];
        break;
      case 'wedgeSW':
        tri = [[0.8, 0.8], [S - 0.8, 0.8], [S - 0.8, S - 0.8]];
        h1 = [0.8, 0.8];
        h2 = [S - 0.8, S - 0.8];
        corner90 = [S - 0.8, 0.8];
        break;
    }

    // 1. Solid dark inked masonry back with crisp cross-hatching
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tri[0][0], tri[0][1]);
    ctx.lineTo(tri[1][0], tri[1][1]);
    ctx.lineTo(tri[2][0], tri[2][1]);
    ctx.closePath();
    ctx.fillStyle = '#262332';
    ctx.fill();
    ctx.clip();

    drawDiagonalHatching(ctx, 0, 0, S, S, 3.6, 'rgba(12, 10, 18, 0.56)', 0.8, true);

    // Subtle recessed architectural bevel near the 90° solid corner
    ctx.fillStyle = '#191624';
    ctx.beginPath();
    ctx.arc(corner90[0], corner90[1], 14, 0, Math.PI * 2);
    ctx.fill();

    // Structural antique brass rib along the two right-angle solid edges
    ctx.strokeStyle = '#9c7d42';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(h1[0], h1[1]);
    ctx.lineTo(corner90[0], corner90[1]);
    ctx.lineTo(h2[0], h2[1]);
    ctx.stroke();

    // 2. Gleaming 45° beveled brass & ivory-jade deflector mirror hypotenuse
    ctx.strokeStyle = '#17141f';
    ctx.lineWidth = 9.2;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(h1[0], h1[1]);
    ctx.lineTo(h2[0], h2[1]);
    ctx.stroke();

    ctx.strokeStyle = '#d4b168';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(h1[0], h1[1]);
    ctx.lineTo(h2[0], h2[1]);
    ctx.stroke();

    ctx.strokeStyle = '#f2fdf7';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(h1[0], h1[1]);
    ctx.lineTo(h2[0], h2[1]);
    ctx.stroke();

    ctx.strokeStyle = '#7ce8cb';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(h1[0], h1[1]);
    ctx.lineTo(h2[0], h2[1]);
    ctx.stroke();
    ctx.restore();

    // Outer razor-crisp ligne-claire triangle outline
    ctx.strokeStyle = '#17141f';
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tri[0][0], tri[0][1]);
    ctx.lineTo(tri[1][0], tri[1][1]);
    ctx.lineTo(tri[2][0], tri[2][1]);
    ctx.closePath();
    ctx.stroke();

    // Corner rivets anchoring brass mirror ends & 90° apex
    const rx90 = corner90[0] < HALF ? 4.4 : S - 4.4;
    const ry90 = corner90[1] < HALF ? 4.4 : S - 4.4;
    drawInkRivet(ctx, rx90, ry90, 1.35, '#fff0b8', '#c89b4b', '#17141f');

    return canvas;
  }
}
