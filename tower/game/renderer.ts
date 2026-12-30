import type {
  Afterimage,
  BiomeId,
  Dir,
  LaserRuntime,
  Particle,
  PlayerAnimState,
  Projectile,
  RetractTrapRuntime,
  RoomDef,
  RoomEntity,
  RoomExit,
  RoomProp,
  SaveData,
  ScarfNode,
  SentryRuntime,
  TendrilStrand,
  TileKind,
  WindImpulse,
  WispRuntime,
} from './types';
import { PHYSICS, ROOM_COLS, ROOM_ROWS, TILE_PX, WORLD_H, WORLD_W } from './types';
import { BIOME_PALETTES, type BiomePalette } from './palettes';
import { ROOM_MAP } from './world';
import { hash2d, TilesetAtlas } from './tileset';
import { SpriteAtlas, type NpcKind, type PlayerDrawOpts } from './sprites';
import { compositePaperGrain, drawWatercolorWash } from './paper';

export interface RenderState {
  drawWarden?: (ctx: CanvasRenderingContext2D) => void;
  room: RoomDef;
  tiles: TileKind[][];
  save: SaveData;
  px: number;
  py: number;
  attach: Dir;
  dashDir: Dir | null;
  facingRight: boolean;
  midAirReady: boolean;
  animState: PlayerAnimState;
  animTimer: number;
  turnFlash: boolean;
  squashX: number;
  squashY: number;
  scarf: ScarfNode[];
  /** Optional 6 prehensile Verlet hair-tendrils from upgraded engine.ts */
  tendrils?: TendrilStrand[];
  /** Optional transient air currents emitted by dashes/turns/landings */
  windImpulses?: WindImpulse[];
  /** Whether VESP is settling inside a doorway vestibule arrival brake */
  vestibuleActive?: boolean;
  /** Whether VESP is tumbling off a shattered crumble block */
  crumbleFalling?: boolean;
  crumbleState: Map<string, { timer: number; broken: boolean }>;
  retractTraps: RetractTrapRuntime[];
  lasers: LaserRuntime[];
  sentries: SentryRuntime[];
  wisps: WispRuntime[];
  projectiles: Projectile[];
  particles: Particle[];
  afterimages: Afterimage[];
  flashAlpha: number;
  flashColor: string;
  time: number;
  nearPrompt: { x: number; y: number; text: string } | null;
  lowPower: boolean;
  reducedMotion: boolean;
  dying: boolean;
  deathProgress: number;
  respawnProgress: number;
  debugShowHitboxes: boolean;
  debugShowCoords: boolean;
}

type ExtendedPlayerDrawOpts = PlayerDrawOpts & {
  tendrils?: TendrilStrand[];
};

type ExtendedSpriteAtlas = SpriteAtlas & {
  drawWaystone?: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    awakened: boolean,
    palette: BiomePalette
  ) => void;
};

const MASK_N = 1;
const MASK_E = 2;
const MASK_S = 4;
const MASK_W = 8;

const LIGHT_SCALE = 0.5;
const LIGHT_W = Math.round(WORLD_W * LIGHT_SCALE); // 384
const LIGHT_H = Math.round(WORLD_H * LIGHT_SCALE); // 224

const HALF_TILE = TILE_PX * 0.5;
const TWO_PI = Math.PI * 2;

interface StarSeed {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  warm: boolean;
}

interface MoteSeed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  amp: number;
}

interface BookSeed {
  col: number;
  y: number;
  w: number;
  h: number;
  hue: string;
}

const STAR_SEEDS: StarSeed[] = Array.from({ length: 64 }, (_, i) => ({
  x: hash2d(i, 1, 911) * WORLD_W,
  y: hash2d(i, 2, 911) * (WORLD_H * 0.88),
  r: 0.65 + hash2d(i, 3, 911) * 1.4,
  phase: hash2d(i, 4, 911) * TWO_PI,
  speed: 1.0 + hash2d(i, 5, 911) * 2.2,
  warm: hash2d(i, 6, 911) > 0.64,
}));

const MOTE_SEEDS: MoteSeed[] = Array.from({ length: 22 }, (_, i) => ({
  x: hash2d(i, 1, 421) * WORLD_W,
  y: hash2d(i, 2, 421) * WORLD_H,
  vx: (hash2d(i, 3, 421) - 0.5) * 14,
  vy: 7 + hash2d(i, 4, 421) * 14,
  size: 1.2 + hash2d(i, 5, 421) * 2.0,
  phase: hash2d(i, 6, 421) * TWO_PI,
  amp: 7 + hash2d(i, 7, 421) * 15,
}));

const BOOK_COLORS = ['#6b4c7a', '#4d5d8c', '#8f6b54', '#54736c', '#9c6e80', '#706b99'];
const BOOK_SEEDS: BookSeed[] = (() => {
  const arr: BookSeed[] = [];
  for (let col = 0; col < 6; col++) {
    const shelfX = 48 + col * 124;
    for (let shelf = 0; shelf < 5; shelf++) {
      let cursor = 0;
      let idx = 0;
      while (cursor < 64) {
        const bw = 4 + Math.floor(hash2d(col * 17 + idx, shelf, 307) * 5);
        const bh = 16 + Math.floor(hash2d(col * 13 + idx, shelf + 9, 307) * 11);
        const ci = Math.floor(hash2d(col + idx, shelf * 7, 307) * BOOK_COLORS.length);
        arr.push({
          col: shelfX + cursor,
          y: 66 + shelf * 68 + (28 - bh),
          w: bw,
          h: bh,
          hue: BOOK_COLORS[ci],
        });
        cursor += bw + 2;
        idx++;
      }
    }
  }
  return arr;
})();

const CONSTELLATION_PAIRS: ReadonlyArray<[number, number]> = [
  [0, 3],
  [3, 7],
  [7, 11],
  [11, 15],
  [7, 19],
  [22, 26],
  [26, 31],
  [31, 35],
  [38, 42],
  [42, 46],
  [46, 50],
];

const NPC_KINDS = new Set<string>([
  'npc_keeper',
  'npc_carto',
  'npc_mechanic',
  'npc_courier',
  'npc_guardian',
]);

const AUTO_SUSPENDED_PROPS = new Set<RoomProp['kind']>([
  'chain',
  'lantern_hanging',
  'lantern_deco',
  'bell',
  'pendulum',
  'vine',
  'cloth',
]);

function isStructuralTile(t: TileKind): boolean {
  return t === 'solid' || t === 'trim' || t === 'arch';
}

function isBlockingTile(t: TileKind): boolean {
  return t === 'solid' || t === 'trim' || t === 'crate' || t === 'keyblock' || t === 'crumble';
}

function isStaticSpike(t: TileKind): t is 'spikeU' | 'spikeD' | 'spikeL' | 'spikeR' {
  return t === 'spikeU' || t === 'spikeD' || t === 'spikeL' || t === 'spikeR';
}

function isArrowTile(t: TileKind): t is 'arrowU' | 'arrowD' | 'arrowL' | 'arrowR' {
  return t === 'arrowU' || t === 'arrowD' || t === 'arrowL' || t === 'arrowR';
}

function isWedgeTile(t: TileKind): t is 'wedgeNE' | 'wedgeNW' | 'wedgeSE' | 'wedgeSW' {
  return t === 'wedgeNE' || t === 'wedgeNW' || t === 'wedgeSE' || t === 'wedgeSW';
}

function isWaystoneKind(k: RoomEntity['kind']): boolean {
  return k === 'waystone' || k === 'lantern' || k === 'moongate';
}

function isExitCell(exits: RoomExit[], cols: number, rows: number, tx: number, ty: number): boolean {
  for (let i = 0; i < exits.length; i++) {
    const e = exits[i];
    if (e.dir === 'left' && tx <= 0 && ty >= e.from && ty <= e.to) return true;
    if (e.dir === 'right' && tx >= cols - 1 && ty >= e.from && ty <= e.to) return true;
    if (e.dir === 'up' && ty <= 0 && tx >= e.from && tx <= e.to) return true;
    if (e.dir === 'down' && ty >= rows - 1 && tx >= e.from && tx <= e.to) return true;
  }
  return false;
}

function sawWorldPos(ent: RoomEntity, time: number): [number, number] {
  const cx = ent.tx * TILE_PX + HALF_TILE;
  const cy = ent.ty * TILE_PX + HALF_TILE;
  const range = (ent.range ?? 0) * TILE_PX;
  if (range === 0) return [cx, cy];
  const s = Math.sin(time * (ent.speed ?? 1.5) + (ent.phase ?? 0));
  return [cx + (ent.dx ?? 0) * s * range, cy + (ent.dy ?? 0) * s * range];
}

function drawDiamondPath(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.lineTo(x - rx, y);
  ctx.closePath();
}

function rgbTint(hex: string, alpha: number): string {
  if (!hex || hex.startsWith('rgba(') || hex.startsWith('rgb(')) return hex;
  let h = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const v = parseInt(h, 16);
  const r = (v >> 16) & 255;
  const g = (v >> 8) & 255;
  const b = v & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Draw delicate European bande dessinée diagonal cross-hatching clipped to
 * the current path (or a rectangular silhouette region).
 */
function drawCrossHatchRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing: number,
  color: string,
  secondary = false
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  const span = w + h;
  for (let d = -h; d < span; d += spacing) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  if (secondary) {
    for (let d = 0; d < span + h; d += spacing * 1.9) {
      ctx.moveTo(x + d, y);
      ctx.lineTo(x + d + h * 0.65, y + h);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Samples combined horizontal & vertical wind deflection at world point (x, y)
 * from transient player windImpulses (dash launch, flight, mid-air turn whip).
 */
function sampleWind(
  x: number,
  y: number,
  impulses: WindImpulse[] | undefined,
  out: { wx: number; wy: number; gust: number }
): void {
  out.wx = 0;
  out.wy = 0;
  out.gust = 0;
  if (!impulses || impulses.length === 0) return;
  for (let i = 0; i < impulses.length; i++) {
    const imp = impulses[i];
    if (imp.life <= 0) continue;
    const dx = x - imp.x;
    const dy = y - imp.y;
    const distSq = dx * dx + dy * dy;
    const radius = 148;
    if (distSq > radius * radius) continue;
    const falloff = 1 - Math.sqrt(distSq) / radius;
    const lifeFade = Math.min(1, imp.life * 2.1);
    const w = falloff * falloff * lifeFade * imp.strength;
    const vLen = Math.hypot(imp.vx, imp.vy) || 1;
    out.wx += (imp.vx / vLen) * w;
    out.wy += (imp.vy / vLen) * w;
    out.gust += w;
  }
  // Softly clamp so props bend gracefully rather than inverting wildly
  const mag = Math.hypot(out.wx, out.wy);
  if (mag > 1.8) {
    const s = 1.8 / mag;
    out.wx *= s;
    out.wy *= s;
  }
  if (out.gust > 1.6) out.gust = 1.6;
}

/**
 * Finds the pixel Y coordinate of the bottom edge of the nearest solid ceiling
 * tile directly above (tx, ty). Returns 0 if no solid ceiling exists in room.
 */
function findCeilingAnchorY(tiles: TileKind[][], tx: number, ty: number): number {
  const col = Math.max(0, Math.min(ROOM_COLS - 1, tx | 0));
  const startRow = Math.min(tiles.length - 1, Math.max(0, (ty | 0) - 1));
  for (let r = startRow; r >= 0; r--) {
    const row = tiles[r];
    if (!row) continue;
    const t = row[col];
    if (t && isBlockingTile(t)) {
      return (r + 1) * TILE_PX;
    }
  }
  return 0;
}

/**
 * Finds the pixel Y coordinate of the top edge of the nearest solid floor tile
 * at or below (tx, ty). Falls back to bottom of the prop's own tile cell.
 */
function findFloorAnchorY(tiles: TileKind[][], tx: number, ty: number): number {
  const col = Math.max(0, Math.min(ROOM_COLS - 1, tx | 0));
  const startRow = Math.max(0, ty | 0);
  for (let r = startRow; r < tiles.length; r++) {
    const row = tiles[r];
    if (!row) continue;
    const t = row[col];
    if (t && isBlockingTile(t)) {
      return r * TILE_PX;
    }
  }
  return (ty + 1) * TILE_PX;
}

export class GameRenderer {
  private tileset = new TilesetAtlas();
  private atlas = new SpriteAtlas();

  private stillLayer = document.createElement('canvas');
  private stillRoom?: RoomDef;
  private skyPlate = document.createElement('canvas');
  private skyRoom: RoomDef | null = null;
  private skyLowPower = false;
  private masonry: HTMLCanvasElement;
  private masonryCtx: CanvasRenderingContext2D;
  private terrainRoom: RoomDef | null = null;
  private dynamicTiles: Array<[number, number, TileKind]> = [];
  private keyTilePairMap = new Map<string, string>();
  private staticSpikes: Array<[number, number, 'spikeU' | 'spikeD' | 'spikeL' | 'spikeR']> = [];

  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  // Scratch coordinate list for lightmap holes/blooms to avoid per-frame allocations
  private lightPts: Array<{ x: number; y: number; r: number; a: number; color: string; bloom: boolean }> = [];
  private windScratch = { wx: 0, wy: 0, gust: 0 };



  constructor() {
    this.masonry = document.createElement('canvas');
    this.masonry.width = WORLD_W;
    this.masonry.height = WORLD_H;
    this.masonryCtx = this.masonry.getContext('2d',{willReadFrequently:true})!;
    this.masonryCtx.imageSmoothingEnabled = false;

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = LIGHT_W;
    this.lightCanvas.height = LIGHT_H;
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    this.lightCtx.imageSmoothingEnabled = true;
    for (const layer of [this.masonry,this.skyPlate,this.stillLayer,this.lightCanvas]) {
      layer.addEventListener?.('contextrestored', this.invalidateLayers);
    }
  }

  private nextLayerCheck = 0;
  private probe = -1;

  invalidateLayers = () => {
    this.terrainRoom = null;
    this.skyRoom = null;
    this.stillRoom = undefined;
    this.tileset.invalidate();
  };

  dispose(): void {
    for (const layer of [this.masonry,this.skyPlate,this.stillLayer,this.lightCanvas]) {
      layer.removeEventListener?.('contextrestored', this.invalidateLayers);
    }
    this.stillLayer.width = 0;
    this.skyRoom = null;
    this.skyPlate.width = this.skyPlate.height = 0;
    this.terrainRoom = null;
    this.dynamicTiles.length = 0;
    this.staticSpikes.length = 0;
    this.keyTilePairMap.clear();
    this.lightPts.length = 0;
    this.masonry.width = 0;
    this.masonry.height = 0;
    this.lightCanvas.width = 0;
    this.lightCanvas.height = 0;
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number, state: RenderState): void {
    const { room, tiles, save, time, lowPower, reducedMotion } = state;
    const pal = BIOME_PALETTES[room.biome];
    const worldW = room.cols * TILE_PX;
    const worldH = room.rows * TILE_PX;
    const animTime = reducedMotion ? 0 : time;
    // Some drivers discard offscreen buffers silently. Check one known opaque
    // pixel on CPU-backed layers, never read back the main GPU frame.
    const now = performance.now();
    if (this.terrainRoom === room && now >= this.nextLayerCheck) {
      this.nextLayerCheck = now + 1800;
      const missing = this.probe >= 0 && !this.masonryCtx.getImageData(
        (this.probe%room.cols)*TILE_PX+16, Math.floor(this.probe/room.cols)*TILE_PX+16,1,1
      ).data[3];
      const bg = lowPower ? this.stillLayer : this.skyPlate;
      if (missing || !bg.getContext('2d')?.getImageData(24,24,1,1).data[3]) this.invalidateLayers();
    }

    // 1. Crisp Letterbox Framing
    const pad = 0;
    const scale = Math.max(0.25, Math.min((width - pad * 2) / worldW, (height - pad * 2) / worldH));
    const drawW = worldW * scale;
    const drawH = worldH * scale;
    const baseOx = Math.round((width - drawW) * 0.5);
    const baseOy = Math.round((height - drawH) * 0.5);
    const ox = baseOx;
    const oy = baseOy;

    ctx.save();
    ctx.fillStyle = '#141318';
    ctx.fillRect(0,0,width,height);

    ctx.imageSmoothingEnabled = false;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Clip gameplay rendering cleanly to room bounds
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, worldW, worldH);
    ctx.clip();

    // Subtle parallax offset driven by VESP's normalized position
    const pxNorm = reducedMotion ? 0 : state.px / worldW - 0.5;
    const pyNorm = reducedMotion ? 0 : state.py / worldH - 0.5;

    // One reusable backing store. Keep all interactive objects live.
    if (lowPower) {
      if (this.stillRoom !== room || !this.skyRoom) {
        if (this.stillLayer.width !== worldW) this.stillLayer.width = worldW;
        if (this.stillLayer.height !== worldH) this.stillLayer.height = worldH;
        const base = this.stillLayer.getContext('2d',{willReadFrequently:true})!;
        base.clearRect(0, 0, worldW, worldH);
        base.save();
        this.drawBackdrop(base,room,pal,worldW,worldH,0,0,0,true);
        if (room.props?.length) this.drawProps(base,room.props,tiles,pal,room.biome,0,0,[],true);
        base.restore();
        this.stillRoom = room;
      }
      ctx.drawImage(this.stillLayer,0,0);
    } else {
      this.drawBackdrop(ctx,room,pal,worldW,worldH,pxNorm,pyNorm,animTime,false);
      if (room.props?.length) this.drawProps(ctx,room.props,tiles,pal,room.biome,animTime,time,state.windImpulses,reducedMotion);
    }

    // 4. Baked Autotile Ligne-Claire Static Terrain Cache + Dynamic Tiles
    this.tileset.beginRoom(room.biome);
    if (this.terrainRoom !== room) {
      this.rebuildTerrainCache(room, tiles, pal, worldW, worldH);
    }
    ctx.drawImage(this.masonry, 0, 0);
    this.drawDynamicTiles(ctx, room, tiles, pal, save, state.crumbleState, time, reducedMotion);

    // 5. Readable Doorway Lighting & Exit Indicators
    this.drawExitIndicators(ctx, room, pal, worldW, worldH, time, reducedMotion, state);

    // 6. Entities & Hazards Layer (including unified Waystone Memory Spires)
    this.drawEntitiesLayer(ctx, state, tiles, pal, time);

    // 7. VESP Watercolor Smear Trails, Tendrils & Character Sprite
    state.drawWarden?.(ctx);
    this.drawPlayerLayer(ctx, state, pal, time);

    // 8. Pooled Particles
    this.drawParticles(ctx, state.particles);

    // 9. Subtle Foreground Corner Framing Silhouettes (depth without obscuring lanes)
    if (!lowPower) this.drawForegroundFraming(ctx, room, pal, worldW, worldH, pxNorm, pyNorm, animTime, state.windImpulses);

    // 10. Restrained Volumetric Light Shafts & Local Watercolor Lighting
    if (!lowPower) {
      this.drawVolumetricShafts(ctx, pal, room.biome, worldW, worldH, animTime);
      this.drawLocalLighting(ctx, state, pal, worldW, worldH, time);
    } else {
      this.drawSimpleVignette(ctx, pal, room.biome, worldW, worldH);
    }

    // 11. Subtle Cotton-Rag Paper Grain Composite (skipped cleanly in lowPower)
    compositePaperGrain(ctx, worldW, worldH, pal.paperTint, pal.paperAlpha, lowPower);

    // 12. Ambient Region Motes (drift gently downward after Victory!)
    this.drawAmbientMotes(
      ctx,
      pal,
      worldW,
      worldH,
      animTime,
      lowPower,
      reducedMotion,
      Boolean(save.victory),
      state.windImpulses
    );

    // 13. Contextual Interact Prompt
    if (state.nearPrompt) {
      this.drawInteractPrompt(ctx, state.nearPrompt, pal, worldW, worldH, time, reducedMotion);
    }

    // 14. Dev-Only Debug Overlay
    if (state.debugShowHitboxes || state.debugShowCoords) {
      this.drawDebugOverlay(ctx, state, worldW, worldH);
    }

    // 15. Screen Flash
    if (state.flashAlpha > 0.008) {
      ctx.save();
      ctx.fillStyle = state.flashColor;
      ctx.globalAlpha = Math.min(1, state.flashAlpha);
      ctx.fillRect(0, 0, worldW, worldH);
      ctx.restore();
    }

    ctx.restore(); // end clip
    ctx.restore(); // end transform
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 2. Multi-Plane Watercolor Atmospheric Parallax                           */
  /* ──────────────────────────────────────────────────────────────────────── */

  // Bake expensive pigment pools, distant lancets and mist once per chamber.
  // The larger plate leaves a gutter for continuous subpixel parallax.
  private bakeSky(room: RoomDef, pal: BiomePalette, w: number, h: number, lowPower: boolean): void {
    const sheet = this.skyPlate;
    sheet.width = w + 20;
    sheet.height = h + 20;
    const c = sheet.getContext('2d',{willReadFrequently:true})!;
    c.translate(10, 10);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, pal.bgTop);
    sky.addColorStop(0.56, pal.bgMid);
    sky.addColorStop(1, pal.bgBottom);
    c.fillStyle = sky;
    c.fillRect(-10, -10, w + 20, h + 20);

    let seed = 0;
    for (const ch of room.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const focal = (seed % 3 + 1) * w / 4;
    if (!lowPower) {
      drawWatercolorWash(c, w * 0.22, h * 0.34, 210, pal.washA, seed + 1);
      drawWatercolorWash(c, w * 0.78, h * 0.28, 190, pal.washB, seed + 2);
      drawWatercolorWash(c, w * 0.54, h * 0.78, 250, pal.washC, seed + 3);
      drawWatercolorWash(c, w * 0.16, h * 0.74, 155, pal.washB, seed + 4);
      drawWatercolorWash(c, w * 0.85, h * 0.68, 170, pal.washA, seed + 5);
    }

    const sun = c.createRadialGradient(focal, 158, 12, focal, 158, 310);
    sun.addColorStop(0, '#fff4d6cc');
    sun.addColorStop(.35, rgbTint(pal.glowColor, .42));
    sun.addColorStop(1, rgbTint(pal.glowColor, 0));
    c.fillStyle = sun;
    c.fillRect(-10, -10, w + 20, h + 20);

    // Pointed windows receding into the high nave. Narrow ribs frame the
    // brightest bay, where the distant sun catches the edges of the stone.
    const radius = 96;
    for (let x = focal - 2 * radius * Math.ceil(focal / (2 * radius)); x < w + radius; x += 2 * radius) {
      const apex = x === focal ? 34 : 72;
      c.save();
      c.translate(x, apex);
      c.beginPath();
      c.moveTo(-radius, -100);
      c.lineTo(-radius, h);
      c.lineTo(-81, h);
      c.lineTo(-81, 150);
      c.bezierCurveTo(-81, 72, -40, 24, 0, 0);
      c.bezierCurveTo(40, 24, 81, 72, 81, 150);
      c.lineTo(81, h);
      c.lineTo(radius, h);
      c.lineTo(radius, -100);
      c.fillStyle = pal.silhouetteFar;
      c.fill();
      c.strokeStyle = rgbTint(pal.glowColor, .35);
      c.stroke();
      c.strokeStyle = rgbTint(pal.inkColor, .25);
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, -10);
        c.quadraticCurveTo(91 * side, 50, 91 * side, 150);
        c.lineTo(91 * side, h);
        c.stroke();
        c.fillRect(side * 88 - 10, 148, 20, 5);
        c.fillRect(side * 88 - 8, 157, 16, 2);
      }
      c.restore();
    }
    // A distant colonnade with a different skyline for each chamber.

    const rise = [32,80,54,98,47,65,113,36];
    c.save();
    for (let layer=0;layer<2;layer++) {
      c.fillStyle = rgbTint(pal.inkColor, .11+layer*.09);
      c.strokeStyle = rgbTint(pal.glowColor,.35);
      c.lineWidth=1.3;
      const base=h*(.64+layer*.16);
      for(let i=-1;i<10;i++){
        const x=i*93+((seed>>>layer)%56);
        const top=base-rise[(i+1+layer*3+seed)%8]*(layer ? .94 : 1.4);
        c.beginPath();
        c.moveTo(x,base+100); c.lineTo(x,top);
        c.lineTo(x+6,top);c.lineTo(x+11,top-19);c.lineTo(x+16,top);
        c.lineTo(x+22,top); c.lineTo(x+22,base-26);
        c.lineTo(x+93,base-26);c.lineTo(x+93,base+16);
        c.bezierCurveTo(x+89,base-24,x+27,base-24,x+22,base+16);
        c.lineTo(x+22,base+100);c.fill();
        c.beginPath();c.moveTo(x+11,top+7);c.lineTo(x+11,top+19);c.stroke();
      }
    }
    c.restore();
    const veil = c.createLinearGradient(0, 80, 0, h);
    veil.addColorStop(0, rgbTint(pal.bgMid, 0));
    veil.addColorStop(1, rgbTint(pal.bgBottom, .8));
    c.fillStyle = veil;
    c.fillRect(-10, -10, w + 20, h + 20);
    this.skyRoom = room;
    this.skyLowPower = lowPower;
  }

  paintPractice(room: RoomDef, w: number, h: number, density: number, pad: number) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w*density);
    canvas.height = Math.round(h*density);
    const c = canvas.getContext('2d')!;
    const pal = BIOME_PALETTES[room.biome];
    const width = room.cols*TILE_PX, height = room.rows*TILE_PX;
    c.scale(density*w/width,density*h/height);
    c.save();
    this.drawBackdrop(c,room,pal,width,height,0,0,0,false);

    c.restore();
    c.setTransform(density,0,0,density,0,0);
    c.lineWidth=pad*2;
    c.strokeStyle='#221b2d';
    c.strokeRect(0,0,w,h);
    c.lineWidth=1;
    c.strokeStyle=pal.trimLight;
    c.strokeRect(pad-.5,pad-.5,w-2*pad+1,h-2*pad+1);
    c.fillStyle=pal.trimLight;
    for(const x of [pad,w-pad]) for(const y of [pad,h-pad]){
      drawDiamondPath(c,x,y,3,3);
      c.fill();
    }
    return canvas;
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    room: RoomDef,
    pal: BiomePalette,
    w: number,
    h: number,
    pxNorm: number,
    pyNorm: number,
    animTime: number,
    lowPower: boolean
  ): void {
    const biome = room.biome;
    if (room !== this.skyRoom || this.skyLowPower !== lowPower) {
      this.bakeSky(room, pal, w, h, lowPower);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.skyPlate, -10 - pxNorm * 8, -10 - pyNorm * 5);
    ctx.imageSmoothingEnabled = false;

    // Biome-specific far architectural planes with diagonal cross-hatching
    switch (biome) {
      case 'gate':
        this.drawGateBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'vermilion':
        this.drawVermilionBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'jade':
        this.drawJadeBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'foundry':
        this.drawFoundryBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'archive':
        this.drawArchiveBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'observatory':
        this.drawObservatoryBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'fracture':
        this.drawFractureBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
      case 'vault':
        this.drawVaultBackdrop(ctx, pal, w, h, pxNorm, pyNorm, animTime);
        break;
    }

    this.drawHorizon(ctx, biome, Number(room.id.slice(-1)), w, h);
    // Delicate atmospheric perspective mist veil anchoring distance from foreground masonry
    const fog = ctx.createLinearGradient(0, h * 0.52, 0, h);
    fog.addColorStop(0, 'rgba(255,248,236,0)');
    fog.addColorStop(1, rgbTint(pal.bgBottom, 0.22));
    ctx.fillStyle = fog;
    ctx.fillRect(0, h * 0.52, w, h * 0.48);

  }

  // Backlit landmarks use the same coordinate system as the tile map.
  private drawHorizon(c:CanvasRenderingContext2D, region:string, n:number, w:number, h:number) {
    c.save();
    c.scale(w/768,h/448);
    if(n===2){c.translate(768,0);c.scale(-1,1)}
    const ink='#120f20', light='#ffdf9e';
    const box=(x:number,y:number,a:number,b:number)=>c.fillRect(x,y,a,b);
    function shape(...v:number[]){
      c.beginPath();c.moveTo(v[0],v[1]);
      for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
      c.closePath();c.fill();
    }
    function circle(x:number,y:number,r:number,line=0){
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);
      if(line){c.lineWidth=line;c.stroke()}else c.fill();
    }
    const x=[0,259,315,480][n]||365;
    c.globalAlpha=.38;c.fillStyle=light;circle(x,173,88);
    c.fillStyle=c.strokeStyle=ink;
    for(let i=0;i<2;i++){
      c.globalAlpha=.19+i*.13;
      c.beginPath();c.moveTo(0,448);
      for(let k=0;k<=40;k++)c.lineTo(k*20,284+i*63+38*Math.sin(k*.34+n+i)+12*Math.cos(k*1.34));
      c.lineTo(800,448);c.fill();
    }
    c.globalAlpha=.54;
    if(region==='gate'||region==='vermilion'){
      for(const a of [x-195,x+193]){
        box(a-22,186,44,262);box(a-1,132,2,81);
        for(let j=0;j<4;j++){
          const y=163+j*32,b=37+j*8;
          shape(a,y-20,a+b*.55,y-3,a+b,y-7,a+b-10,y+4,a+19,y+7,a+19,y+31,a-19,y+31,a-19,y+7,a-b+10,y+4,a-b,y-7,a-b*.55,y-3);
          c.fillStyle=light;for(let k=-1;k<=1;k++)box(a+10*k-2,y+10,4,9);c.fillStyle=ink;
        }
      }
      if(region==='vermilion'){
        for(const a of [x-74,x+74]){box(a-7,144,14,219);box(a-13,149,26,7)}
        shape(x-130,112,x-70,123,x+70,123,x+130,112,x+118,130,x+94,137,x-94,137,x-118,130);
        box(x-105,163,210,7);box(x-6,133,12,36);
        for(const a of [x-53,x+53]){box(a,170,1,40);circle(a,212,7);box(a,217,1,11)}
      }
    }else if(region==='jade'){
      for(let i=-1;i<7;i++){
        const a=i*127+n*12;
        c.beginPath();c.arc(a,254,63,Math.PI,2*Math.PI);c.lineWidth=14;c.stroke();
        box(a-70,249,14,200);box(a-76,242,26,9);
        for(let j=0;j<6;j++){const b=a+j*8,l=35+25*Math.sin(i+j*n);box(b,188,1,l);shape(b,188+l,b+5,180+l,b,198+l,b-4,184+l)}
      }box(0,177,768,7);
    }else if(region==='foundry'||region==='archive'){
      for(let j=0;j<10;j++){
        const a=j*85,y=170+65*Math.sin(j*4+n);
        if(region==='foundry'){
          shape(a,y,a+20,y,a+31,448,a-8,448);box(a-3,y,26,8);box(a+10,y+47,86,8);
          circle(a+12,y+112,32,6);
        }else{
          box(a,y,60,350);box(a-4,y-7,68,8);
          for(let k=0;k<4;k++){box(a+60,y+32*k,26,3);c.fillStyle=light;box(a+12,y+12+k*24,3,11);box(a+20,y+12+k*24,3,11);c.fillStyle=ink}
        }
      }
    }else if(region==='fracture'){
      for(let j=0;j<13;j++){
        const a=j*62,y=185+86*Math.sin(j*2+n),r=12+j%4*8;
        shape(a-r,y,a+r,y-r*.3,a+r*.52,y+r,a-3,y+r*2,a-r*.86,y+r*.5);
        box(a+8,y+r*2,4,6);
      }
    }else{
      circle(x,207,115,7);circle(x,207,98,2);
      c.save();c.translate(x,207);
      for(let j=0;j<36;j++){box(-1,-110,3,j%3?6:16);c.rotate(Math.PI/18)}
      c.rotate(n*.45);box(-3,-127,6,254);circle(0,-99,14);c.restore();
      if(region==='vault'){box(x-4,65,8,208);circle(x,272,30);c.fillStyle=light;circle(x,272,16)}
      else {c.beginPath();c.ellipse(x,207,162,32,-.4,0,Math.PI*2);c.lineWidth=4;c.stroke()}
    }
    c.restore();
  }

  private drawGateBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    const sunX = w * 0.52 - px * 10;
    const sunY = h * 0.62 - py * 6;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 275);
    sunGlow.addColorStop(0, 'rgba(255, 232, 174, 0.34)');
    sunGlow.addColorStop(0.5, 'rgba(222, 164, 102, 0.14)');
    sunGlow.addColorStop(1, 'rgba(201, 147, 94, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Broken far celestial astrolabe arcs
    ctx.save();
    ctx.translate(sunX, sunY - 28);
    ctx.rotate(t * 0.012);
    ctx.strokeStyle = rgbTint(pal.accent, 0.22);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 154, -Math.PI * 0.15, Math.PI * 1.15);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 198, Math.PI * 0.92, Math.PI * 2.02);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 212, Math.PI * 0.1, Math.PI * 0.86);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TWO_PI;
      const r0 = i % 3 === 0 ? 140 : 148;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * 154, Math.sin(a) * 154);
      ctx.stroke();
    }
    ctx.restore();

    // Far stepped sanctuary silhouettes with diagonal cross-hatching
    ctx.save();
    ctx.translate(-px * 12, -py * 4);
    const temples = [
      { x: 118, y: 224, bw: 98, tiers: 3 },
      { x: 364, y: 196, bw: 116, tiers: 4 },
      { x: 604, y: 238, bw: 90, tiers: 3 },
    ];
    for (let i = 0; i < temples.length; i++) {
      const tm = temples[i];
      ctx.fillStyle = pal.silhouetteFar;
      ctx.fillRect(tm.x - tm.bw * 0.5, tm.y, tm.bw, h - tm.y + 20);
      drawCrossHatchRect(ctx, tm.x - tm.bw * 0.5, tm.y, tm.bw * 0.45, h - tm.y, 6, pal.hatchColor);
      ctx.strokeStyle = rgbTint(pal.inkColor, 0.25);
      ctx.lineWidth = 1;
      ctx.strokeRect(tm.x - tm.bw * 0.5, tm.y, tm.bw, h - tm.y + 20);
      for (let tier = 0; tier < tm.tiers; tier++) {
        const tw = tm.bw - tier * 18;
        const ty = tm.y - tier * 24;
        ctx.fillStyle = pal.silhouetteFar;
        ctx.fillRect(tm.x - tw * 0.5, ty, tw, 24);
        // Swept eaves frame a row of amber clerestory windows.
        const edge = tw * 0.64;
        ctx.beginPath();
        ctx.moveTo(tm.x - edge, ty - 9);
        ctx.quadraticCurveTo(tm.x - edge * .6, ty - 1, tm.x, ty - 18);
        ctx.quadraticCurveTo(tm.x + edge * .6, ty - 1, tm.x + edge, ty - 9);
        ctx.lineTo(tm.x + edge * .9, ty + 1);
        ctx.lineTo(tm.x - edge * .9, ty + 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgbTint(pal.glowColor, .24);
        ctx.stroke();
        for (let pane = -2; pane <= 2; pane++) {
          ctx.fillStyle = (tier + pane + i) % 3 ? 'rgba(255,228,171,.24)' : 'rgba(27,22,42,.28)';
          ctx.fillRect(tm.x + pane * tw * .16 - 2, ty + 4, 4, 9);
        }
        drawCrossHatchRect(ctx, tm.x - tw * 0.5, ty, tw * 0.36, 24, 5, pal.hatchColor);
      }
      const apex = tm.y - (tm.tiers - 1) * 24 - 18;
      ctx.fillStyle = pal.silhouetteFar;
      ctx.fillRect(tm.x - 1, apex - 19, 2, 19);
      drawDiamondPath(ctx, tm.x, apex - 16, 3, 5);
      ctx.fill();
    }
    ctx.restore();

    // Midground ridge silhouette with subtle rim contour
    ctx.save();
    ctx.translate(-px * 22, -py * 8);
    ctx.fillStyle = pal.silhouetteMid;
    ctx.beginPath();
    ctx.moveTo(-40, h + 10);
    ctx.lineTo(-40, 315);
    ctx.lineTo(140, 298);
    ctx.lineTo(260, 334);
    ctx.lineTo(440, 320);
    ctx.lineTo(620, 292);
    ctx.lineTo(w + 40, 324);
    ctx.lineTo(w + 40, h + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgbTint(pal.tileEdge, 0.22);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  private drawVermilionBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    // Far recessed lacquer arches with hatching & lattice screens
    ctx.save();
    ctx.translate(-px * 10, -py * 4);
    for (let i = -1; i < 6; i++) {
      const sx = i * 160 + 20;
      ctx.fillStyle = pal.silhouetteFar;
      ctx.beginPath();
      ctx.moveTo(sx, h);
      ctx.lineTo(sx, 118);
      ctx.arc(sx + 58, 118, 58, Math.PI, 0, false);
      ctx.lineTo(sx + 116, h);
      ctx.closePath();
      ctx.fill();

      drawCrossHatchRect(ctx, sx + 4, 120, 32, h - 120, 6, pal.hatchColor, true);

      ctx.strokeStyle = rgbTint(pal.accent, 0.1);
      ctx.lineWidth = 1;
      for (let gx = sx + 14; gx < sx + 106; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, 96);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 112; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(sx + 6, gy);
        ctx.lineTo(sx + 110, gy);
        ctx.stroke();
      }

      const ly = 136 + Math.sin(t * 1.3 + i) * 3;
      const g = ctx.createRadialGradient(sx + 58, ly, 2, sx + 58, ly, 42);
      g.addColorStop(0, rgbTint(pal.glowColor, 0.18));
      g.addColorStop(1, rgbTint(pal.glowColor, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx + 58, ly, 42, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Tall midground lacquered columns with ink contours & brass collars
    ctx.save();
    ctx.translate(-px * 22, -py * 6);
    for (let i = -1; i < 6; i++) {
      const cx = i * 160 + 2;
      ctx.fillStyle = pal.silhouetteMid;
      ctx.fillRect(cx - 12, 0, 24, h);
      drawCrossHatchRect(ctx, cx, 0, 12, h, 5, pal.hatchColor);
      ctx.strokeStyle = rgbTint(pal.inkColor, 0.34);
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 12, 0, 24, h);
      ctx.fillStyle = rgbTint(pal.trimLight, 0.16);
      ctx.fillRect(cx - 9, 0, 4, h);
      ctx.fillStyle = rgbTint(pal.accent, 0.22);
      ctx.fillRect(cx - 15, 76, 30, 5);
      ctx.fillRect(cx - 15, h - 84, 30, 5);
    }
    ctx.restore();
  }

  private drawJadeBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    // Giant suspended cistern dome ribs with hatched shadows
    ctx.save();
    ctx.translate(-px * 8, -py * 4);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = rgbTint(pal.glowColor, 0.1);
      ctx.lineWidth = 11 - i * 2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.85, 220 + i * 115, Math.PI, 0, false);
      ctx.stroke();
      ctx.strokeStyle = rgbTint(pal.inkColor, 0.22);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.85, 225 + i * 115, Math.PI, 0, false);
      ctx.stroke();
    }
    ctx.restore();

    // Distant arched aqueducts & hatched piers
    ctx.save();
    ctx.translate(-px * 15, -py * 5);
    ctx.fillStyle = pal.silhouetteFar;
    ctx.fillRect(-30, 148, w + 60, 20);
    for (let i = -1; i < 8; i++) {
      const ax = i * 118;
      ctx.fillStyle = pal.silhouetteFar;
      ctx.fillRect(ax, 168, 22, h);
      drawCrossHatchRect(ctx, ax + 10, 168, 12, h - 168, 5, pal.hatchColor);
      ctx.beginPath();
      ctx.moveTo(ax + 22, 168);
      ctx.lineTo(ax + 118, 168);
      ctx.lineTo(ax + 118, 210);
      ctx.arc(ax + 70, 210, 48, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Gentle animated vertical cistern cascades
    ctx.save();
    ctx.translate(-px * 22, 0);
    const falls = [142, 378, 614];
    for (let i = 0; i < falls.length; i++) {
      const fx = falls[i];
      const fw = i === 1 ? 26 : 18;
      ctx.fillStyle = 'rgba(130, 232, 216, 0.08)';
      ctx.fillRect(fx, 140, fw, h - 140);
      ctx.fillStyle = 'rgba(210, 250, 244, 0.14)';
      for (let s = 0; s < 5; s++) {
        const sy = 140 + ((s * 68 + t * (42 + i * 9)) % (h - 120));
        ctx.fillRect(fx + 3 + (s % 3) * 5, sy, 2, 26);
      }
    }
    ctx.restore();

    // Shimmering cistern reflection pool
    const poolTop = h - 78;
    const poolGrad = ctx.createLinearGradient(0, poolTop, 0, h);
    poolGrad.addColorStop(0, 'rgba(91, 216, 180, 0.04)');
    poolGrad.addColorStop(1, 'rgba(130, 232, 214, 0.16)');
    ctx.fillStyle = poolGrad;
    ctx.fillRect(0, poolTop, w, h - poolTop);

    ctx.fillStyle = 'rgba(214, 250, 244, 0.15)';
    for (let i = 0; i < 9; i++) {
      const ry = poolTop + 12 + i * 7;
      const rx = (i * 97 + Math.sin(t * 0.9 + i * 1.4) * 24) % w;
      ctx.fillRect(rx, ry, 42 + (i % 3) * 18, 1.5);
    }
  }

  private drawFoundryBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    // Distant glowing furnace louvers pulsing warmly
    ctx.save();
    ctx.translate(-px * 10, -py * 4);
    const pulse = 0.74 + 0.26 * Math.sin(t * 1.6);
    for (let i = 0; i < 3; i++) {
      const vx = 160 + i * 224;
      const vy = 262;
      const fg = ctx.createRadialGradient(vx, vy, 8, vx, vy, 118);
      fg.addColorStop(0, `rgba(245, 148, 72, ${0.24 * pulse})`);
      fg.addColorStop(0.5, `rgba(196, 86, 42, ${0.1 * pulse})`);
      fg.addColorStop(1, 'rgba(140, 68, 32, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(vx - 120, vy - 120, 240, 240);

      ctx.fillStyle = `rgba(245, 178, 102, ${0.2 * pulse})`;
      ctx.beginPath();
      ctx.arc(vx, vy, 28, Math.PI, 0, false);
      ctx.lineTo(vx + 28, vy + 46);
      ctx.lineTo(vx - 28, vy + 46);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.silhouetteFar;
      for (let ly = vy - 16; ly < vy + 44; ly += 10) {
        ctx.fillRect(vx - 30, ly, 60, 4);
      }
      drawCrossHatchRect(ctx, vx - 30, vy + 46, 60, h - (vy + 46), 6, pal.hatchColor);
    }
    ctx.restore();

    // Distant clockwork ribs & turning brass gears
    ctx.save();
    ctx.translate(-px * 18, -py * 6);
    this.drawBgCog(ctx, 198, 174, 108, 14, t * 0.1, 'rgba(34, 18, 16, 0.52)', 'rgba(224, 152, 92, 0.14)');
    this.drawBgCog(ctx, 358, 256, 76, 10, -t * 0.14 + 0.2, 'rgba(38, 20, 17, 0.48)', 'rgba(240, 172, 104, 0.11)');
    this.drawBgCog(ctx, 616, 148, 92, 12, t * 0.08, 'rgba(30, 16, 15, 0.5)', 'rgba(224, 152, 92, 0.12)');
    ctx.restore();

    // Vaulted overhead iron trusses with inked outlines
    ctx.save();
    ctx.translate(-px * 24, -py * 8);
    ctx.strokeStyle = pal.silhouetteMid;
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let x = -40; x < w + 80; x += 180) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 90, 130);
      ctx.lineTo(x + 180, 0);
    }
    ctx.stroke();
    ctx.strokeStyle = rgbTint(pal.trimLight, 0.12);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawBgCog(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    teeth: number,
    angle: number,
    fill: string,
    rim: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    const outer = r + 14;
    const inner = r - 2;
    const step = TWO_PI / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      ctx.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
      ctx.lineTo(Math.cos(a0 + step * 0.18) * outer, Math.sin(a0 + step * 0.18) * outer);
      ctx.lineTo(Math.cos(a0 + step * 0.52) * outer, Math.sin(a0 + step * 0.52) * outer);
      ctx.lineTo(Math.cos(a0 + step * 0.7) * inner, Math.sin(a0 + step * 0.7) * inner);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = rim;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, TWO_PI);
    ctx.stroke();

    ctx.restore();
  }

  private drawArchiveBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    ctx.save();
    ctx.translate(-px * 6, -py * 4);
    for (let i = 0; i < 40; i++) {
      const st = STAR_SEEDS[i];
      const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.fillStyle = `rgba(226, 220, 255, ${tw})`;
      ctx.fillRect(st.x, st.y, st.r, st.r);
    }

    const mx = w * 0.5;
    const my = h * 0.36;
    const halo = ctx.createRadialGradient(mx, my, 12, mx, my, 152);
    halo.addColorStop(0, 'rgba(218, 206, 255, 0.22)');
    halo.addColorStop(1, 'rgba(195, 184, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 152, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = 'rgba(240, 236, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(mx, my, 38, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = pal.bgMid;
    ctx.beginPath();
    ctx.arc(mx + 14, my - 8, 34, 0, TWO_PI);
    ctx.fill();

    ctx.strokeStyle = 'rgba(214, 200, 255, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(t * 0.036);
    ctx.beginPath();
    ctx.ellipse(0, 0, 128, 44, -0.25, 0, TWO_PI);
    ctx.stroke();
    ctx.rotate(1.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 152, 54, 0.18, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Tall shadowy archive stacks with diagonal cross-hatching
    ctx.save();
    ctx.translate(-px * 18, -py * 5);
    for (let col = 0; col < 6; col++) {
      const sx = 42 + col * 124;
      ctx.fillStyle = pal.silhouetteFar;
      ctx.fillRect(sx, 54, 78, h);
      drawCrossHatchRect(ctx, sx, 54, 26, h - 54, 6, pal.hatchColor);
    }
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < BOOK_SEEDS.length; i++) {
      const b = BOOK_SEEDS[i];
      ctx.fillStyle = b.hue;
      ctx.fillRect(b.col, b.y, b.w, b.h);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.silhouetteMid;
    for (let col = 0; col < 6; col++) {
      const sx = 40 + col * 124;
      for (let shelf = 0; shelf < 5; shelf++) {
        ctx.fillRect(sx, 94 + shelf * 68, 82, 5);
      }
    }
    ctx.restore();
  }

  private drawObservatoryBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    ctx.save();
    ctx.translate(-px * 8, -py * 5);
    ctx.strokeStyle = 'rgba(130, 224, 255, 0.13)';
    ctx.lineWidth = 1;
    for (let i = 0; i < CONSTELLATION_PAIRS.length; i++) {
      const [a, b] = CONSTELLATION_PAIRS[i];
      const sa = STAR_SEEDS[a];
      const sb = STAR_SEEDS[b];
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y);
      ctx.lineTo(sb.x, sb.y);
      ctx.stroke();
    }
    for (let i = 0; i < STAR_SEEDS.length; i++) {
      const st = STAR_SEEDS[i];
      const tw = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.fillStyle = st.warm
        ? `rgba(255, 232, 168, ${tw * 0.78})`
        : `rgba(176, 240, 255, ${tw * 0.82})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Giant rotating astrolabe & orrery arcs
    ctx.save();
    ctx.translate(w * 0.5 - px * 15, h * 0.48 - py * 8);
    const rings = [
      { rx: 224, ry: 78, tilt: -0.22, speed: 0.05 },
      { rx: 172, ry: 62, tilt: 0.34, speed: -0.07 },
      { rx: 122, ry: 122, tilt: 0, speed: 0.025 },
    ];
    for (let i = 0; i < rings.length; i++) {
      const rg = rings[i];
      ctx.save();
      ctx.rotate(rg.tilt);
      ctx.strokeStyle = i === 2 ? 'rgba(125, 230, 255, 0.16)' : 'rgba(235, 208, 138, 0.2)';
      ctx.lineWidth = i === 0 ? 2 : 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rg.rx, rg.ry, 0, 0, TWO_PI);
      ctx.stroke();

      const pa = t * rg.speed * 4 + i * 2.1;
      const nx = Math.cos(pa) * rg.rx;
      const ny = Math.sin(pa) * rg.ry;
      ctx.fillStyle = i === 2 ? 'rgba(160, 245, 255, 0.56)' : 'rgba(255, 224, 138, 0.6)';
      ctx.beginPath();
      ctx.arc(nx, ny, i === 0 ? 4.8 : 3.4, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Distant telescope dome silhouette with hatching
    ctx.save();
    ctx.translate(w * 0.74 - px * 22, h - 42 - py * 6);
    ctx.fillStyle = pal.silhouetteMid;
    ctx.fillRect(-16, -54, 32, 54);
    ctx.beginPath();
    ctx.moveTo(-42, -32);
    ctx.lineTo(0, -68);
    ctx.lineTo(42, -32);
    ctx.closePath();
    ctx.fill();
    drawCrossHatchRect(ctx, 0, -68, 42, 68, 6, pal.hatchColor);
    ctx.save();
    ctx.translate(-8, -68);
    ctx.rotate(-0.68);
    ctx.fillStyle = pal.silhouetteMid;
    ctx.fillRect(-68, -11, 136, 22);
    ctx.fillStyle = 'rgba(125, 230, 255, 0.26)';
    ctx.fillRect(-70, -12, 4, 24);
    ctx.restore();
    ctx.restore();
  }

  private drawFractureBackdrop(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    rawTime: number
  ): void {
    // Obsidian floating monolith silhouettes with hatched faces
    ctx.save();
    ctx.translate(-px * 14, -py * 6);
    const monoliths = [
      { x: 96, y: 74, bw: 44, bh: 210, drift: 0.4 },
      { x: 256, y: 120, bw: 56, bh: 260, drift: 1.7 },
      { x: 468, y: 58, bw: 48, bh: 230, drift: 2.9 },
      { x: 642, y: 112, bw: 62, bh: 250, drift: 4.1 },
    ];
    for (let i = 0; i < monoliths.length; i++) {
      const m = monoliths[i];
      const oy = Math.sin(rawTime * 0.42 + m.drift) * 4;
      ctx.fillStyle = pal.silhouetteFar;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y + oy);
      ctx.lineTo(m.x + m.bw * 0.72, m.y - 18 + oy);
      ctx.lineTo(m.x + m.bw, m.y + 14 + oy);
      ctx.lineTo(m.x + m.bw * 0.9, m.y + m.bh + oy);
      ctx.lineTo(m.x + 8, m.y + m.bh - 14 + oy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgbTint(pal.accent, 0.14);
      ctx.lineWidth = 1;
      ctx.stroke();
      drawCrossHatchRect(ctx, m.x + m.bw * 0.4, m.y + oy, m.bw * 0.55, m.bh, 6, pal.hatchColor, true);
    }
    ctx.restore();

    // Restrained watercolor magenta/teal spatial rift bleeds
    ctx.save();
    ctx.translate(-px * 20, -py * 8);
    const rifts = [
      { x1: 88, y1: -10, x2: 248, y2: h + 10, phase: 0.2, hue: 'rgba(217, 136, 255,' },
      { x1: 416, y1: -10, x2: 288, y2: h + 10, phase: 1.8, hue: 'rgba(116, 226, 232,' },
      { x1: 588, y1: -10, x2: 712, y2: h + 10, phase: 3.1, hue: 'rgba(224, 133, 255,' },
    ];
    for (let i = 0; i < rifts.length; i++) {
      const rf = rifts[i];
      const p = 0.55 + 0.45 * Math.sin(rawTime * 1.3 + rf.phase);
      ctx.strokeStyle = `${rf.hue}${0.07 + p * 0.06})`;
      ctx.lineWidth = 10 + p * 4;
      ctx.beginPath();
      ctx.moveTo(rf.x1, rf.y1);
      ctx.lineTo(rf.x2, rf.y2);
      ctx.stroke();

      ctx.strokeStyle = `${rf.hue}${0.22 + p * 0.18})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rf.x1, rf.y1);
      ctx.lineTo(rf.x2, rf.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVaultBackdrop(
    ctx: CanvasRenderingContext2D,
    _pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    t: number
  ): void {
    ctx.save();
    ctx.translate(-px * 6, -py * 4);
    for (let i = 0; i < 52; i++) {
      const st = STAR_SEEDS[i];
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.fillStyle = st.warm
        ? `rgba(255, 236, 176, ${tw * 0.85})`
        : `rgba(224, 232, 255, ${tw * 0.65})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    const rad = ctx.createRadialGradient(w * 0.5, h * 0.82, 20, w * 0.5, h * 0.62, 340);
    rad.addColorStop(0, 'rgba(255, 236, 176, 0.28)');
    rad.addColorStop(0.5, 'rgba(218, 184, 108, 0.1)');
    rad.addColorStop(1, 'rgba(20, 22, 42, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Monumental antique gold astrolabe rings framing the Apex Heart
    ctx.save();
    ctx.translate(w * 0.5 - px * 14, h * 0.46 - py * 7);
    ctx.strokeStyle = 'rgba(255, 224, 138, 0.28)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 178, 0, TWO_PI);
    ctx.stroke();

    ctx.save();
    ctx.rotate(t * 0.055);
    ctx.strokeStyle = 'rgba(255, 238, 182, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 144, 0, TWO_PI);
    ctx.stroke();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TWO_PI;
      const len = i % 3 === 0 ? 11 : 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (178 - len), Math.sin(a) * (178 - len));
      ctx.lineTo(Math.cos(a) * 178, Math.sin(a) * 178);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(-t * 0.08);
    ctx.strokeStyle = 'rgba(255, 216, 107, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 166, 58, 0.4, 0, TWO_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 166, 58, -0.4, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 240, 190, 0.52)';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      drawDiamondPath(ctx, Math.cos(a) * 178, Math.sin(a) * 178, 5, 5);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 3. Grounded & Ceiling-Suspended Props (with Wind Micro-Interactions)     */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawProps(
    ctx: CanvasRenderingContext2D,
    props: RoomProp[],
    tiles: TileKind[][],
    pal: BiomePalette,
    biome: BiomeId,
    animTime: number,
    rawTime: number,
    windImpulses: WindImpulse[] | undefined,
    reducedMotion: boolean
  ): void {
    const ink = pal.inkColor;
    const wind = this.windScratch;

    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      const cx = pr.tx * TILE_PX + HALF_TILE;
      const cy = pr.ty * TILE_PX + HALF_TILE;
      const sc = pr.scale ?? 1;
      const isSuspended = Boolean(pr.suspended || AUTO_SUSPENDED_PROPS.has(pr.kind));

      if (!reducedMotion) {
        sampleWind(cx, cy, windImpulses, wind);
      } else {
        wind.wx = 0;
        wind.wy = 0;
        wind.gust = 0;
      }

      // Compute real architectural ceiling/floor anchor so zero props ever float!
      const ceilY = isSuspended ? findCeilingAnchorY(tiles, pr.tx, pr.ty) : 0;
      const floorY = findFloorAnchorY(tiles, pr.tx, pr.ty);
      const localFloorOff = (floorY - cy) / sc;
      const localCeilOff = (ceilY - cy) / sc;

      ctx.save();
      ctx.translate(cx, cy);
      if (sc !== 1) ctx.scale(sc, sc);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Real inked hanging cord/chain anchored upward to ceiling tile above
      if (isSuspended && localCeilOff < -6) {
        ctx.save();
        ctx.strokeStyle = ink;
        ctx.lineWidth = pr.kind === 'chain' || pr.kind === 'pendulum' ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(0, localCeilOff);
        ctx.quadraticCurveTo(wind.wx * 3.5, localCeilOff * 0.5, 0, -6);
        ctx.stroke();

        ctx.strokeStyle = pr.kind === 'vine'
          ? rgbTint(pal.moss ?? '#5ba880', 0.85)
          : rgbTint(pal.trimBase, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, localCeilOff);
        ctx.quadraticCurveTo(wind.wx * 3.5, localCeilOff * 0.5, 0, -6);
        ctx.stroke();

        // Small brass anchor pin embedded in ceiling stone
        ctx.fillStyle = pal.trimDark;
        ctx.fillRect(-3.5, localCeilOff - 1, 7, 3.5);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.strokeRect(-3.5, localCeilOff - 1, 7, 3.5);
        ctx.restore();
      }

      switch (pr.kind) {
        case 'pillar': {
          const topY = findCeilingAnchorY(tiles, pr.tx, pr.ty);
          const lTop = Math.min(-HALF_TILE * 2, (topY - cy) / sc);
          const lBot = localFloorOff;
          const hCol = Math.max(24, lBot - lTop);
          ctx.fillStyle = rgbTint(pal.tileDark, 0.72);
          ctx.fillRect(-10, lTop, 20, hCol);
          ctx.fillStyle = rgbTint(pal.tileLight, 0.24);
          ctx.fillRect(-7, lTop, 5, hCol);
          drawCrossHatchRect(ctx, 1, lTop, 9, hCol, 5, pal.hatchColor);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-10, lTop, 20, hCol);
          // Capital & plinth flush against stone
          ctx.fillStyle = pal.trimBase;
          ctx.fillRect(-13, lTop, 26, 6);
          ctx.strokeRect(-13, lTop, 26, 6);
          ctx.fillRect(-14, lBot - 7, 28, 7);
          ctx.strokeRect(-14, lBot - 7, 28, 7);
          break;
        }
        case 'banner': {
          const sway = Math.sin(animTime * 1.9 + pr.tx * 0.7) * 2.5 + wind.wx * 14;
          const flutter = wind.gust * Math.sin(animTime * 18 + i) * 3;
          ctx.fillStyle = pal.trimDark;
          ctx.fillRect(-12, -15, 24, 4);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-12, -15, 24, 4);
          ctx.fillStyle = pal.trimLight;
          ctx.fillRect(-13, -15, 3, 4);
          ctx.fillRect(10, -15, 3, 4);

          ctx.fillStyle = biome === 'vault' ? '#b89448' : pal.trimBase;
          ctx.beginPath();
          ctx.moveTo(-9, -11);
          ctx.lineTo(9, -11);
          ctx.quadraticCurveTo(9 + sway * 0.5, 6, 9 + sway + flutter, 25);
          ctx.lineTo(sway * 0.65 + flutter * 0.5, 17);
          ctx.lineTo(-9 + sway + flutter * 0.8, 25);
          ctx.quadraticCurveTo(-9 + sway * 0.5, 6, -9, -11);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          ctx.strokeStyle = rgbTint(pal.trimLight, 0.72);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-5, -8);
          ctx.lineTo(-5 + sway * 0.85, 16);
          ctx.moveTo(5, -8);
          ctx.lineTo(5 + sway * 0.85, 16);
          ctx.stroke();

          ctx.fillStyle = pal.accent;
          drawDiamondPath(ctx, sway * 0.35, 3, 3.6, 5.2);
          ctx.fill();
          break;
        }
        case 'cloth': {
          // Wind-reactive draped silk cloth hanging from ceiling or rail
          const sway = Math.sin(animTime * 1.6 + pr.tx * 1.1) * 3.5 + wind.wx * 18;
          const wave = Math.sin(animTime * 4.2 + pr.tx) * (1.8 + wind.gust * 4.5);
          ctx.fillStyle = rgbTint(pal.floraAccent ?? pal.trimLight, 0.82);
          ctx.beginPath();
          ctx.moveTo(-10, -8);
          ctx.lineTo(10, -8);
          ctx.bezierCurveTo(11 + sway * 0.4, 4, 8 + sway * 0.8 + wave, 14, 12 + sway + wave, 26);
          ctx.quadraticCurveTo(sway * 0.85, 22, -4 + sway * 0.9 - wave * 0.4, 29);
          ctx.bezierCurveTo(-10 + sway * 0.6, 15, -12 + sway * 0.25, 4, -10, -8);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          // Soft inner silk fold crease
          ctx.strokeStyle = rgbTint(pal.tileDark, 0.42);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-2, -6);
          ctx.quadraticCurveTo(sway * 0.45 + wave * 0.3, 9, 2 + sway * 0.85, 24);
          ctx.stroke();
          break;
        }
        case 'lantern_deco':
        case 'lantern_hanging': {
          const swing = Math.sin(animTime * 2.0 + pr.tx * 1.3 + pr.ty * 0.5) * 0.08 + wind.wx * 0.34;
          ctx.rotate(swing);

          // Restrained warm watercolor aura
          const g = ctx.createRadialGradient(0, 4, 2, 0, 4, 26);
          g.addColorStop(0, rgbTint(pal.glowColor, 0.26));
          g.addColorStop(1, rgbTint(pal.glowColor, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 4, 26, 0, TWO_PI);
          ctx.fill();

          // Brass cap
          ctx.fillStyle = pal.trimDark;
          ctx.beginPath();
          ctx.moveTo(-7, -4);
          ctx.lineTo(0, -10);
          ctx.lineTo(7, -4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Paper lantern body
          ctx.fillStyle = rgbTint(pal.glowColor, 0.84);
          ctx.beginPath();
          ctx.ellipse(0, 4, 7.5, 9.5, 0, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Rib lines & warm inner glow core
          ctx.strokeStyle = rgbTint(ink, 0.28);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(0, 4, 3.6, 9.2, 0, 0, TWO_PI);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 250, 232, 0.78)';
          ctx.beginPath();
          ctx.ellipse(-1.4, 3, 2.8, 4.6, 0, 0, TWO_PI);
          ctx.fill();

          // Hanging brass tassel
          ctx.fillStyle = pal.trimBase;
          ctx.fillRect(-4, 12, 8, 2.5);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 14.5);
          ctx.lineTo(wind.wx * 5, 21);
          ctx.stroke();
          break;
        }
        case 'bell': {
          const swing = Math.sin(animTime * 1.45 + pr.tx * 0.9) * 0.06 + wind.wx * 0.3;
          ctx.rotate(swing);
          // Bronze temple bell with ink contour
          ctx.fillStyle = pal.trimBase;
          ctx.beginPath();
          ctx.moveTo(-4, -9);
          ctx.quadraticCurveTo(-9, -4, -9, 6);
          ctx.lineTo(-12, 11);
          ctx.lineTo(12, 11);
          ctx.lineTo(9, 6);
          ctx.quadraticCurveTo(9, -4, 4, -9);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          // Rim highlight
          ctx.fillStyle = pal.trimLight;
          ctx.fillRect(-10, 8, 20, 2);
          ctx.fillRect(-5, -4, 2.5, 9);
          // Paper strip charm dangling below clapper
          const stripSway = Math.sin(animTime * 2.8 + pr.tx) * 2 + wind.wx * 12;
          ctx.fillStyle = '#f4ecdc';
          ctx.beginPath();
          ctx.moveTo(-2, 12);
          ctx.lineTo(2, 12);
          ctx.lineTo(2 + stripSway, 24);
          ctx.lineTo(-2 + stripSway, 24);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 0.9;
          ctx.stroke();
          break;
        }
        case 'pendulum': {
          const swing = Math.sin(animTime * 1.05 + pr.tx * 0.6) * 0.22 + wind.wx * 0.26;
          ctx.rotate(swing);
          // Slender rod + ornate brass bob
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(0, 14);
          ctx.stroke();
          ctx.strokeStyle = pal.trimLight;
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = pal.trimBase;
          ctx.beginPath();
          ctx.arc(0, 16, 10, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.strokeStyle = pal.trimLight;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 16, 6, 0, TWO_PI);
          ctx.stroke();
          ctx.fillStyle = pal.glowColor;
          ctx.beginPath();
          ctx.arc(0, 16, 2.6, 0, TWO_PI);
          ctx.fill();
          break;
        }
        case 'chain': {
          const sway = Math.sin(animTime * 1.35 + pr.tx * 0.9) * 3 + wind.wx * 13;
          for (let k = 0; k < 6; k++) {
            const ly = -22 + k * 9;
            const lx = (k / 5) * sway;
            ctx.strokeStyle = ink;
            ctx.lineWidth = 2.6;
            if (k % 2 === 0) {
              ctx.strokeRect(lx - 2.3, ly, 4.6, 7);
              ctx.strokeStyle = pal.tileLight;
              ctx.lineWidth = 1;
              ctx.strokeRect(lx - 2.3, ly, 4.6, 7);
            } else {
              ctx.beginPath();
              ctx.moveTo(lx, ly);
              ctx.lineTo(lx, ly + 7);
              ctx.stroke();
              ctx.strokeStyle = pal.tileEdge;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sway, 34, 4.5, 0, TWO_PI);
          ctx.stroke();
          ctx.strokeStyle = pal.trimBase;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          break;
        }
        case 'vine': {
          const sway = Math.sin(animTime * 1.5 + pr.tx * 1.2) * 3.5 + wind.wx * 17;
          const moss = pal.moss ?? '#5ba880';
          const blossom = pal.floraAccent ?? '#f2c1a7';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.quadraticCurveTo(sway * 0.45, 6, sway, 26);
          ctx.stroke();
          ctx.strokeStyle = moss;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          // Curved leaves & tiny blossom
          for (let l = 0; l < 4; l++) {
            const tL = (l + 1) / 4.2;
            const lx = sway * tL * 0.9;
            const ly = -12 + tL * 36;
            const side = l % 2 === 0 ? -1 : 1;
            ctx.fillStyle = moss;
            ctx.strokeStyle = ink;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.ellipse(lx + side * 4.5, ly, 4.8, 2.2, side * 0.45, 0, TWO_PI);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = blossom;
          ctx.beginPath();
          ctx.arc(sway * 0.92, 23, 2.5, 0, TWO_PI);
          ctx.fill();
          break;
        }
        case 'coral': {
          const base = localFloorOff;
          const col = pal.floraAccent ?? '#f2afa4';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(0, base);
          ctx.quadraticCurveTo(-3, base - 12, -9, base - 22);
          ctx.moveTo(0, base);
          ctx.quadraticCurveTo(2, base - 15, 0, base - 26);
          ctx.moveTo(0, base - 4);
          ctx.quadraticCurveTo(6, base - 12, 11, base - 19);
          ctx.stroke();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          // Soft pale tips
          ctx.fillStyle = '#fff3e8';
          ctx.beginPath();
          ctx.arc(-9, base - 22, 1.8, 0, TWO_PI);
          ctx.arc(0, base - 26, 2, 0, TWO_PI);
          ctx.arc(11, base - 19, 1.7, 0, TWO_PI);
          ctx.fill();
          break;
        }
        case 'sundial': {
          const base = localFloorOff;
          // Grounded carved pedestal flush on floor
          ctx.fillStyle = pal.tileBase;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-13, base);
          ctx.lineTo(-9, base - 14);
          ctx.lineTo(9, base - 14);
          ctx.lineTo(13, base);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Tilted bronze dial disc
          ctx.save();
          ctx.translate(0, base - 16);
          ctx.rotate(-0.18);
          ctx.fillStyle = pal.trimBase;
          ctx.beginPath();
          ctx.ellipse(0, 0, 15, 5.5, 0, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          // Gnomon fin
          ctx.fillStyle = pal.trimLight;
          ctx.beginPath();
          ctx.moveTo(-2, 0);
          ctx.lineTo(6, -11);
          ctx.lineTo(4, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'teacup': {
          const base = localFloorOff;
          // Low stone saucer + delicate porcelain teacup + rising steam curl
          ctx.fillStyle = pal.tileEdge;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, base - 1.5, 9, 2.5, 0, 0, TWO_PI);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f6efe0';
          ctx.beginPath();
          ctx.moveTo(-6, base - 9);
          ctx.quadraticCurveTo(-5, base - 2, 0, base - 2);
          ctx.quadraticCurveTo(5, base - 2, 6, base - 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Handle
          ctx.beginPath();
          ctx.arc(6, base - 5.5, 2.5, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();
          // Gentle warm steam curl swayed by wind
          const stPhase = animTime * 2.2 + pr.tx;
          ctx.strokeStyle = 'rgba(255, 248, 232, 0.48)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-1, base - 11);
          ctx.quadraticCurveTo(
            -3 + wind.wx * 8 + Math.sin(stPhase) * 2.2,
            base - 17,
            1 + wind.wx * 14,
            base - 23
          );
          ctx.stroke();
          break;
        }
        case 'bench': {
          const base = localFloorOff;
          ctx.fillStyle = pal.trimDark;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          // Legs anchored flush to stone floor
          ctx.fillRect(-15, base - 9, 4, 9);
          ctx.strokeRect(-15, base - 9, 4, 9);
          ctx.fillRect(11, base - 9, 4, 9);
          ctx.strokeRect(11, base - 9, 4, 9);
          // Seat plank
          ctx.fillStyle = pal.tileLight;
          ctx.fillRect(-18, base - 12, 36, 4);
          ctx.strokeRect(-18, base - 12, 36, 4);
          // Low ornamental moss tuft on one end
          if (pal.moss) {
            ctx.fillStyle = pal.moss;
            ctx.beginPath();
            ctx.arc(-11, base - 12, 3, Math.PI, 0);
            ctx.fill();
          }
          break;
        }
        case 'hearth': {
          const base = localFloorOff;
          const pulse = 0.78 + 0.22 * Math.sin(rawTime * 5.2 + pr.tx);
          // Local warm hearth glow
          const hg = ctx.createRadialGradient(0, base - 12, 2, 0, base - 12, 34);
          hg.addColorStop(0, rgbTint('#f7a960', 0.34 * pulse));
          hg.addColorStop(1, 'rgba(247, 169, 96, 0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(0, base - 12, 34, 0, TWO_PI);
          ctx.fill();
          // Grounded iron brazier bowl
          ctx.fillStyle = pal.tileDark;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-12, base - 12);
          ctx.lineTo(12, base - 12);
          ctx.lineTo(8, base - 5);
          ctx.lineTo(-8, base - 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(-7, base - 5, 3, 5);
          ctx.fillRect(4, base - 5, 3, 5);
          // Soft painted flame tongue swaying with player wind
          ctx.fillStyle = '#f59c4e';
          ctx.beginPath();
          ctx.moveTo(-6, base - 12);
          ctx.quadraticCurveTo(-2 + wind.wx * 8, base - 24 * pulse, 2 + wind.wx * 12, base - 26 * pulse);
          ctx.quadraticCurveTo(6 + wind.wx * 4, base - 18, 6, base - 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff0bc';
          ctx.beginPath();
          ctx.arc(0, base - 15, 3.2 * pulse, 0, TWO_PI);
          ctx.fill();
          break;
        }
        case 'scroll_rack': {
          const base = localFloorOff;
          ctx.fillStyle = pal.trimDark;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.fillRect(-13, base - 30, 26, 30);
          ctx.strokeRect(-13, base - 30, 26, 30);
          ctx.fillStyle = pal.tileDark;
          ctx.fillRect(-10, base - 27, 20, 10);
          ctx.fillRect(-10, base - 14, 20, 10);
          // Rolled ivory parchment scrolls
          const scrollXs = [-7, -2, 3, 8];
          for (let s = 0; s < scrollXs.length; s++) {
            const sx = scrollXs[s];
            ctx.fillStyle = s % 2 === 0 ? '#efe4ca' : '#dfd2b8';
            ctx.fillRect(sx - 2, base - 24, 4, 7);
            ctx.strokeRect(sx - 2, base - 24, 4, 7);
            if (s !== 2) {
              ctx.fillRect(sx - 2, base - 11, 4, 7);
              ctx.strokeRect(sx - 2, base - 11, 4, 7);
            }
          }
          break;
        }
        case 'observatory_ring': {
          ctx.save();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 3.2;
          ctx.rotate(animTime * 0.25 + pr.tx);
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, TWO_PI);
          ctx.stroke();
          ctx.strokeStyle = pal.trimLight;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.rotate(-animTime * 0.55);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 22, 9, 0.35, 0, TWO_PI);
          ctx.stroke();
          ctx.fillStyle = pal.glowColor;
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, TWO_PI);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'gear': {
          const spd = pr.tx % 2 === 0 ? 0.5 : -0.42;
          ctx.save();
          ctx.rotate(animTime * spd);
          this.drawBgCog(
            ctx,
            0,
            0,
            18,
            8,
            0,
            rgbTint(pal.trimDark, 0.8),
            rgbTint(pal.trimLight, 0.65)
          );
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.fillStyle = pal.trimBase;
          ctx.beginPath();
          ctx.arc(0, 0, 5.2, 0, TWO_PI);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'water_column': {
          ctx.fillStyle = 'rgba(110, 232, 220, 0.18)';
          ctx.fillRect(-10, -28, 20, 56);
          ctx.fillStyle = 'rgba(218, 255, 250, 0.34)';
          for (let k = 0; k < 4; k++) {
            const sy = -28 + ((k * 16 + animTime * 48) % 52);
            ctx.fillRect(-6 + k * 4, sy, 2, 12);
          }
          ctx.fillStyle = 'rgba(215, 255, 250, 0.25)';
          const r = 8 + Math.sin(animTime * 4.5 + pr.tx) * 2.5;
          ctx.beginPath();
          ctx.ellipse(0, 26, r, 3, 0, 0, TWO_PI);
          ctx.fill();
          break;
        }
        case 'statue': {
          const base = localFloorOff;
          ctx.fillStyle = pal.tileDark;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.fillRect(-14, base - 8, 28, 8);
          ctx.strokeRect(-14, base - 8, 28, 8);
          ctx.fillStyle = pal.tileBase;
          ctx.beginPath();
          ctx.moveTo(-11, base - 8);
          ctx.lineTo(-9, base - 34);
          ctx.lineTo(0, base - 46);
          ctx.lineTo(9, base - 34);
          ctx.lineTo(11, base - 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          drawCrossHatchRect(ctx, 1, base - 42, 10, 34, 4, pal.hatchColor);
          ctx.fillStyle = rgbTint(pal.accent, 0.45 + 0.25 * Math.sin(rawTime * 2 + pr.tx));
          ctx.fillRect(-4, base - 35, 2, 2);
          ctx.fillRect(2, base - 35, 2, 2);
          break;
        }
        case 'astrolabe': {
          const base = localFloorOff;
          // Grounded brass stand so the astrolabe never hovers inexplicably
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, 10);
          ctx.lineTo(0, base);
          ctx.moveTo(-9, base);
          ctx.lineTo(9, base);
          ctx.stroke();
          ctx.strokeStyle = pal.trimBase;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.save();
          ctx.rotate(animTime * 0.55 + pr.tx);
          ctx.strokeStyle = pal.trimLight;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 17, 6.5, 0, 0, TWO_PI);
          ctx.stroke();
          ctx.restore();
          ctx.save();
          ctx.rotate(-animTime * 0.8 + pr.ty);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 5.5, 0.8, 0, TWO_PI);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = pal.glowColor;
          ctx.beginPath();
          ctx.arc(0, 0, 3.6, 0, TWO_PI);
          ctx.fill();
          break;
        }
        case 'inscription': {
          const base = localFloorOff;
          ctx.fillStyle = pal.tileDark;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-11, base - 36, 22, 36, 4);
          ctx.fill();
          ctx.stroke();
          const p = 0.48 + 0.42 * Math.sin(rawTime * 2.1 + pr.tx);
          ctx.fillStyle = rgbTint(pal.glowColor, p * 0.82);
          ctx.fillRect(-5, base - 29, 10, 2);
          ctx.fillRect(-2, base - 24, 4, 14);
          ctx.fillRect(-6, base - 20, 12, 2);
          ctx.fillRect(-4, base - 8, 8, 2);
          break;
        }
        case 'root': {
          const sway = Math.sin(animTime * 1.1 + pr.tx) * 1.8 + wind.wx * 6;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(-4, -22);
          ctx.quadraticCurveTo(-8, 0, -2 + sway, 22);
          ctx.moveTo(5, -22);
          ctx.quadraticCurveTo(10, -4, 4 + sway, 16);
          ctx.stroke();
          ctx.strokeStyle = pal.tileDark;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          if (pal.moss) {
            ctx.fillStyle = rgbTint(pal.moss, 0.72);
            ctx.fillRect(-6, -8, 4, 3);
            ctx.fillRect(3, 2, 4, 3);
          }
          break;
        }
        case 'crystal': {
          const base = localFloorOff;
          const pulse = 0.65 + 0.35 * Math.sin(rawTime * 2.5 + pr.tx * 1.4);
          const cg = ctx.createRadialGradient(0, base - 14, 2, 0, base - 14, 24);
          cg.addColorStop(0, rgbTint(pal.glowColor, 0.24 * pulse));
          cg.addColorStop(1, rgbTint(pal.glowColor, 0));
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, base - 14, 24, 0, TWO_PI);
          ctx.fill();

          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.fillStyle = rgbTint(pal.accent, 0.88);
          drawDiamondPath(ctx, 0, base - 14, 6.5, 13);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = rgbTint(pal.glowColor, 0.7);
          drawDiamondPath(ctx, -7, base - 8, 4, 8);
          ctx.fill();
          ctx.stroke();
          drawDiamondPath(ctx, 7, base - 7, 3.6, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          drawDiamondPath(ctx, -1.5, base - 17, 1.8, 5);
          ctx.fill();
          break;
        }
        case 'telescope': {
          const base = localFloorOff;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, base - 16);
          ctx.lineTo(-10, base);
          ctx.moveTo(0, base - 16);
          ctx.lineTo(10, base);
          ctx.stroke();
          ctx.strokeStyle = pal.trimDark;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.save();
          ctx.translate(0, base - 19);
          ctx.rotate(-0.52);
          ctx.fillStyle = pal.trimBase;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.fillRect(-14, -4, 28, 8);
          ctx.strokeRect(-14, -4, 28, 8);
          ctx.fillStyle = pal.trimLight;
          ctx.fillRect(-14, -4, 4, 8);
          ctx.fillRect(10, -5, 5, 10);
          ctx.strokeRect(10, -5, 5, 10);
          ctx.restore();
          break;
        }
      }

      ctx.restore();
    }
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 4. Baked Autotile Static Terrain Cache & Readable Crumble FX             */
  /* ──────────────────────────────────────────────────────────────────────── */

  private rebuildTerrainCache(
    room: RoomDef,
    tiles: TileKind[][],
    pal: BiomePalette,
    worldW: number,
    worldH: number
  ): void {
    this.masonry.width = worldW;
    this.masonry.height = worldH;
    const tctx = this.masonryCtx;
    tctx.imageSmoothingEnabled = false;
    tctx.clearRect(0, 0, worldW, worldH);

    this.dynamicTiles.length = 0;
    this.staticSpikes.length = 0;
    this.keyTilePairMap.clear();
    if (room.keyTiles) {
      for (let i = 0; i < room.keyTiles.length; i++) {
        const kt = room.keyTiles[i];
        this.keyTilePairMap.set(`${kt.tx},${kt.ty}`, kt.pair);
      }
    }

    const cols = room.cols;
    const rows = room.rows;
    const exits = room.exits;
    const isSolidNeighbor = (nx: number, ny: number): boolean => {
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
        return !isExitCell(exits, cols, rows, nx, ny);
      }
      return isStructuralTile(tiles[ny][nx]);
    };

    const aoEntries: Array<[number, number, number]> = [];

    for (let ty = 0; ty < rows; ty++) {
      const row = tiles[ty];
      for (let tx = 0; tx < cols; tx++) {
        const tile = row[tx];
        if (tile === 'empty') continue;

        const x = tx * TILE_PX;
        const y = ty * TILE_PX;

        if (tile === 'solid') {
          let mask = 0;
          if (isSolidNeighbor(tx, ty - 1)) mask |= MASK_N;
          if (isSolidNeighbor(tx + 1, ty)) mask |= MASK_E;
          if (isSolidNeighbor(tx, ty + 1)) mask |= MASK_S;
          if (isSolidNeighbor(tx - 1, ty)) mask |= MASK_W;
          const variant = Math.floor(hash2d(tx, ty, 7) * 6);
          tctx.drawImage(this.tileset.getSolidTile(room.biome, mask, variant), x, y);
          aoEntries.push([tx, ty, mask]);
        } else if (tile === 'trim') {
          let mask = 0;
          if (isSolidNeighbor(tx, ty - 1)) mask |= MASK_N;
          if (isSolidNeighbor(tx + 1, ty)) mask |= MASK_E;
          if (isSolidNeighbor(tx, ty + 1)) mask |= MASK_S;
          if (isSolidNeighbor(tx - 1, ty)) mask |= MASK_W;
          tctx.drawImage(this.tileset.getTrimTile(room.biome, mask), x, y);
          aoEntries.push([tx, ty, mask]);
        } else if (tile === 'crate') {
          tctx.drawImage(this.tileset.getCrateTile(room.biome), x, y);
        } else if (tile === 'arch') {
          tctx.drawImage(this.tileset.getArchTile(room.biome), x, y);
        } else if (isStaticSpike(tile)) {
          this.staticSpikes.push([tx, ty, tile]);
        } else {
          this.dynamicTiles.push([tx, ty, tile]);
        }
      }
    }

    for (let i = 0; i < aoEntries.length; i++) {
      const [tx, ty, mask] = aoEntries[i];
      this.tileset.drawContactAO(tctx, tx, ty, mask);
    }

    for (let i = 0; i < this.staticSpikes.length; i++) {
      const [tx, ty, kind] = this.staticSpikes[i];
      this.tileset.drawSpikeTile(tctx, tx * TILE_PX, ty * TILE_PX, kind, pal);
    }

    // Cache the soft contact shadow with the inked silhouette, behind solid tiles only.
    tctx.save();
    tctx.globalCompositeOperation = 'destination-over';
    tctx.shadowColor = 'rgba(18,13,26,.46)';
    tctx.shadowBlur = 12;
    tctx.shadowOffsetX = -4;
    tctx.shadowOffsetY = 7;
    tctx.drawImage(this.masonry, 0, 0);
    tctx.restore();
    this.probe = tiles.flat().findIndex(t=>t==='solid');
    this.terrainRoom = room;
  }

  private drawDynamicTiles(
    ctx: CanvasRenderingContext2D,
    room: RoomDef,
    tiles: TileKind[][],
    pal: BiomePalette,
    save: SaveData,
    crumbleState: Map<string, { timer: number; broken: boolean }>,
    time: number,
    reducedMotion: boolean
  ): void {
    const t = reducedMotion ? 0 : time;
    for (let i = 0; i < this.dynamicTiles.length; i++) {
      const [tx, ty, kind] = this.dynamicTiles[i];
      const x = tx * TILE_PX;
      const y = ty * TILE_PX;

      if (kind === 'crumble') {
        const key = `${tx},${ty}`;
        const st = crumbleState.get(key);
        const broken = st ? st.broken : false;
        const warnRatio = st && !broken ? Math.min(1, st.timer / PHYSICS.CRUMBLE_WARN) : 0;

        if (broken) {
          // Faint hairline dotted memory outline + tiny stone edge crumbs on neighboring walls
          ctx.save();
          ctx.strokeStyle = rgbTint(pal.tileEdge, 0.34);
          ctx.lineWidth = 1;
          ctx.setLineDash([2.5, 4.5]);
          ctx.strokeRect(x + 2.5, y + 2.5, TILE_PX - 5, TILE_PX - 5);
          ctx.setLineDash([]);

          // Tiny remaining edge crumbs clinging to adjacent masonry
          ctx.fillStyle = pal.tileDark;
          if (tx > 0 && isStructuralTile(tiles[ty][tx - 1])) {
            ctx.fillRect(x, y + 4, 2.5, 5);
            ctx.fillRect(x, y + 21, 2, 4);
          }
          if (tx < room.cols - 1 && isStructuralTile(tiles[ty][tx + 1])) {
            ctx.fillRect(x + TILE_PX - 2.5, y + 6, 2.5, 4);
            ctx.fillRect(x + TILE_PX - 2, y + 19, 2, 5);
          }
          ctx.restore();
        } else {
          const jx = !reducedMotion && warnRatio > 0 ? Math.sin(time * 58 + tx * 7) * warnRatio * 1.9 : 0;
          const jy = !reducedMotion && warnRatio > 0 ? Math.cos(time * 64 + ty * 11) * warnRatio * 1.1 : 0;
          this.tileset.drawCrumbleTile(ctx, x + jx, y + jy, room.biome, warnRatio, false, t);
          if (warnRatio > 0 && !reducedMotion) {
            // Subtle shedding dust motes warning of imminent fracture
            ctx.save();
            ctx.fillStyle = rgbTint(pal.tileEdge, 0.65);
            for (let d = 0; d < 3; d++) {
              const frac = (time * 3.4 + d * 0.33 + tx * 0.19) % 1;
              const dx = x + 6 + d * 9 + Math.sin(time * 8 + d) * 1.5;
              const dy = y + TILE_PX + frac * 14;
              ctx.globalAlpha = (1 - frac) * 0.7;
              ctx.fillRect(dx, dy, 2, 2);
            }
            ctx.restore();
          }
        }
      } else if (kind === 'keyblock') {
        const pair = this.keyTilePairMap.get(`${tx},${ty}`);
        if (pair && save.unlockedGates.includes(pair)) continue;
        this.tileset.drawKeyBlock(ctx, x, y, room.biome, t);
      } else if (isArrowTile(kind)) {
        this.tileset.drawArrowTile(ctx, x, y, kind, t);
      } else if (kind === 'bounce') {
        this.tileset.drawBounceTile(ctx, x, y, t);
      } else if (isWedgeTile(kind)) {
        this.tileset.drawWedgeTile(ctx, x, y, kind, t);
      }
    }
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 5. Readable Doorway Lighting & Exit Indicators                           */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawExitIndicators(
    ctx: CanvasRenderingContext2D,
    room: RoomDef,
    pal: BiomePalette,
    w: number,
    h: number,
    time: number,
    reducedMotion: boolean,
    state: RenderState
  ): void {
    const exits = room.exits;
    if (!exits.length) return;

    const pulse = reducedMotion ? 0.6 : 0.45 + 0.32 * Math.sin(time * 2.9);
    const nudge = reducedMotion ? 0 : Math.sin(time * 3.6) * 2.6;


    for (let i = 0; i < exits.length; i++) {
      const e = exits[i];
      const destination = ROOM_MAP[e.targetRoom];
      const spillColor = BIOME_PALETTES[destination.biome].glowColor;
      const spanMin = e.from * TILE_PX;
      const spanMax = (e.to + 1) * TILE_PX;
      const spanMid = (spanMin + spanMax) * 0.5;
      const spanLen = Math.max(TILE_PX, spanMax - spanMin);

      ctx.save();
      let grad: CanvasGradient;
      if (e.dir === 'left') {
        grad = ctx.createLinearGradient(0, 0, 58, 0);
        grad.addColorStop(0, rgbTint(spillColor, 0.22 * pulse + 0.08));
        grad.addColorStop(1, rgbTint(spillColor, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(0, spanMin - 6, 58, spanLen + 12);
        this.drawDoubleChevron(ctx, 18 - nudge, spanMid, Math.PI, spillColor, pulse);
      } else if (e.dir === 'right') {
        grad = ctx.createLinearGradient(w, 0, w - 58, 0);
        grad.addColorStop(0, rgbTint(spillColor, 0.22 * pulse + 0.08));
        grad.addColorStop(1, rgbTint(spillColor, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(w - 58, spanMin - 6, 58, spanLen + 12);
        this.drawDoubleChevron(ctx, w - 18 + nudge, spanMid, 0, spillColor, pulse);
      } else if (e.dir === 'up') {
        grad = ctx.createLinearGradient(0, 0, 0, 58);
        grad.addColorStop(0, rgbTint(spillColor, 0.22 * pulse + 0.08));
        grad.addColorStop(1, rgbTint(spillColor, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(spanMin - 6, 0, spanLen + 12, 58);
        this.drawDoubleChevron(ctx, spanMid, 18 - nudge, -Math.PI * 0.5, spillColor, pulse);
      } else {
        grad = ctx.createLinearGradient(0, h, 0, h - 58);
        grad.addColorStop(0, rgbTint(spillColor, 0.22 * pulse + 0.08));
        grad.addColorStop(1, rgbTint(spillColor, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(spanMin - 6, h - 58, spanLen + 12, 58);
        this.drawDoubleChevron(ctx, spanMid, h - 18 + nudge, Math.PI * 0.5, spillColor, pulse);
      }
      // Print the destination on adjacent stone, never across the flight path.
      const vertical = e.dir === 'left' || e.dir === 'right';
      const dx = e.dir === 'left' ? 0 : e.dir === 'right' ? w : spanMid;
      const dy = e.dir === 'up' ? 0 : e.dir === 'down' ? h : spanMid;
      const distance = Math.hypot(dx - state.px, dy - state.py);
      if (distance < 200 && !state.nearPrompt) {
        const label = destination.name;
        ctx.translate(vertical ? (dx === 0 ? 16 : w - 16) : spanMid,
          vertical ? spanMid : (dy === 0 ? 16 : h - 16));
        if (vertical) ctx.rotate(dx === 0 ? -Math.PI / 2 : Math.PI / 2);
        ctx.globalAlpha = Math.min(1, (200 - distance) / 50);
        ctx.font = '600 10px "DM Sans Variable", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        const labelWidth = Math.ceil(ctx.measureText(label).width) + 16;
        const forward = vertical ? (dx === 0 ? spanMin : h - spanMax) : w - spanMax;
        const sign = forward >= labelWidth + 6 ? 1 : -1;
        const center = sign * (spanLen / 2 + labelWidth / 2 + 6);
        ctx.fillStyle = '#191923e8';
        ctx.beginPath();ctx.roundRect(center-labelWidth/2,-8,labelWidth,16,4);ctx.fill();
        ctx.fillStyle = spillColor;
        ctx.fillRect(center - labelWidth / 2, -5, 2, 10);
        ctx.fillStyle = '#fff8e6';
        ctx.fillText(label, center, 1);
      }
      ctx.restore();
    }
  }

  private drawDoubleChevron(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    color: string,
    pulse: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(1, -10);
    ctx.lineTo(11, 0);
    ctx.lineTo(1, 10);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fillStyle = '#161625bb';
    ctx.fill();
    ctx.strokeStyle = rgbTint(color, 0.78 + pulse * 0.24);
    ctx.beginPath();
    ctx.moveTo(-6, -5.5);
    ctx.lineTo(0, 0);
    ctx.lineTo(-6, 5.5);
    ctx.stroke();

    ctx.strokeStyle = rgbTint('#fff8e6', 0.45 + pulse * 0.45);
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 5.5);
    ctx.stroke();
    ctx.restore();
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 6. Entities & Unified Waystone Memory Spires                             */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawUnifiedWaystone(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    floorY: number,
    time: number,
    awakened: boolean,
    pal: BiomePalette
  ): void {
    const ext = this.atlas as ExtendedSpriteAtlas;
    if (typeof ext.drawWaystone === 'function') {
      ext.drawWaystone(ctx, cx, floorY - HALF_TILE, time, awakened, pal);
      return;
    }

    // Museum-grade inline fallback if sprites.ts drawWaystone isn't linked yet
    const base = floorY;
    const pulse = 0.65 + 0.35 * Math.sin(time * (awakened ? 2.6 : 1.5));
    const ink = pal.inkColor;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (awakened) {
      // Soft concentric golden-pearl ripple ring
      const rp = (time * 0.55) % 1;
      ctx.strokeStyle = rgbTint('#f5dc93', (1 - rp) * 0.48);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx, base - 24, 10 + rp * 26, 6 + rp * 16, 0, 0, TWO_PI);
      ctx.stroke();
    }

    // Grounded carved obsidian plinth anchored flush onto floor
    ctx.fillStyle = pal.tileDark;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 14, base);
    ctx.lineTo(cx - 10, base - 8);
    ctx.lineTo(cx + 10, base - 8);
    ctx.lineTo(cx + 14, base);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass collar band
    ctx.fillStyle = awakened ? pal.trimLight : pal.trimBase;
    ctx.fillRect(cx - 8, base - 11, 16, 3);
    ctx.strokeRect(cx - 8, base - 11, 16, 3);

    // Tall curved blossom-lantern spire
    ctx.fillStyle = awakened ? '#2f293b' : '#252130';
    ctx.beginPath();
    ctx.moveTo(cx - 7, base - 11);
    ctx.quadraticCurveTo(cx - 9, base - 26, cx, base - 40);
    ctx.quadraticCurveTo(cx + 9, base - 26, cx + 7, base - 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Luminous blossom petals & pearl core
    if (awakened) {
      const g = ctx.createRadialGradient(cx, base - 25, 2, cx, base - 25, 28);
      g.addColorStop(0, 'rgba(255, 240, 186, 0.42)');
      g.addColorStop(1, 'rgba(245, 212, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, base - 25, 28, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#f8e6a8';
      drawDiamondPath(ctx, cx, base - 25, 5.2 * (0.9 + pulse * 0.1), 8.2 * (0.9 + pulse * 0.1));
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Tiny orbiting pearl motes
      for (let m = 0; m < 3; m++) {
        const a = time * 1.4 + (m * TWO_PI) / 3;
        ctx.fillStyle = '#fff5d4';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 12, base - 25 + Math.sin(a) * 5, 1.5, 0, TWO_PI);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = rgbTint(pal.glowColor, 0.35 + pulse * 0.25);
      ctx.lineWidth = 1.2;
      drawDiamondPath(ctx, cx, base - 25, 3.6, 6.2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawEntitiesLayer(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    tiles: TileKind[][],
    pal: BiomePalette,
    time: number
  ): void {
    const { room, save } = state;
    const entities = room.entities;

    // Pass 1: Ornamental trees behind gameplay entities
    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      if (ent.kind !== 'tree') continue;
      this.atlas.drawTree(ctx, ent.tx * TILE_PX + HALF_TILE, ent.ty * TILE_PX + HALF_TILE, room.biome, time);
    }

    // Pass 2: Architecture, unified Waystones, shrines, runes, NPCs, collectibles, saws
    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      if (ent.kind === 'tree') continue;
      const cx = ent.tx * TILE_PX + HALF_TILE;
      const cy = ent.ty * TILE_PX + HALF_TILE;

      if (isWaystoneKind(ent.kind)) {
        const awakened = save.unlockedGates.includes(ent.id) || save.litLanterns.includes(ent.id);
        const floorY = findFloorAnchorY(tiles, ent.tx, ent.ty);
        this.drawUnifiedWaystone(ctx, cx, cy, floorY, time, awakened, pal);
        continue;
      }

      switch (ent.kind) {
        case 'pedestal': {
          const coreId = ent.coreId ?? 'tide';
          const placed = save.placedCores.includes(coreId);
          this.atlas.drawPedestal(ctx, cx, cy, coreId, placed, time);
          break;
        }
        case 'shrine_turn': {
          this.atlas.drawShrineTurn(ctx, cx, cy, save.hasMidAirTurn, time);
          break;
        }
        case 'rune_red':
          this.atlas.drawRune(ctx, cx, cy, 'red', time);
          break;
        case 'rune_jade':
          this.atlas.drawRune(ctx, cx, cy, 'jade', time);
          break;
        case 'key':
          if (!save.keys.includes(ent.pair ?? ent.id) && !save.unlockedGates.includes(ent.pair ?? ent.id)) {
            this.atlas.drawKey(ctx, cx, cy, time);
          }
          break;
        case 'coin':
          if (!save.coins.includes(ent.id)) {
            this.atlas.drawCoin(ctx, cx, cy, time, ent.tx * 1.7 + ent.ty * 2.3);
          }
          break;
        case 'relic':
          if (!save.relics.includes(ent.id)) {
            this.atlas.drawRelic(ctx, cx, cy, time);
          }
          break;
        case 'core': {
          const coreId = ent.coreId ?? 'tide';
          if (!save.cores.includes(coreId) && !save.placedCores.includes(coreId)) {
            this.atlas.drawCore(ctx, cx, cy, coreId, time);
          }
          break;
        }
        case 'saw': {
          const rangePx = (ent.range ?? 0) * TILE_PX;
          if (rangePx > 0) {
            const tx0 = cx - (ent.dx ?? 0) * rangePx;
            const ty0 = cy - (ent.dy ?? 0) * rangePx;
            const tx1 = cx + (ent.dx ?? 0) * rangePx;
            const ty1 = cy + (ent.dy ?? 0) * rangePx;
            ctx.save();
            ctx.strokeStyle = rgbTint(pal.tileEdge, 0.28);
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 5]);
            ctx.beginPath();
            ctx.moveTo(tx0, ty0);
            ctx.lineTo(tx1, ty1);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = rgbTint(pal.trimBase, 0.65);
            ctx.beginPath();
            ctx.arc(tx0, ty0, 2.5, 0, TWO_PI);
            ctx.arc(tx1, ty1, 2.5, 0, TWO_PI);
            ctx.fill();
            ctx.restore();
          }
          const [sx, sy] = sawWorldPos(ent, time);
          this.atlas.drawSaw(ctx, sx, sy, time);
          break;
        }
        default: {
          if (NPC_KINDS.has(ent.kind)) {
            const visited = (save.npcVisits[ent.id] ?? 0) > 0;
            this.atlas.drawNpc(ctx, ent.kind as NpcKind, cx, cy, time, visited);
          }
          break;
        }
      }
    }

    // Pass 3: Runtime traps & active hazards
    for (let i = 0; i < state.retractTraps.length; i++) {
      const tr = state.retractTraps[i];
      const tx = tr.ent.tx * TILE_PX + HALF_TILE;
      const ty = tr.ent.ty * TILE_PX + HALF_TILE;
      const anchor = tr.ent.side ?? 'down';
      const pointDir: Dir =
        anchor === 'down' ? 'up' : anchor === 'up' ? 'down' : anchor === 'left' ? 'right' : 'left';
      if (tr.ent.kind === 'pressure_spike') {
        this.atlas.drawPressureTrap(ctx, tx, ty, pointDir, tr.state, tr.extension, time);
      } else {
        this.atlas.drawRetractTrap(ctx, tx, ty, pointDir, tr.state, tr.extension, time);
      }
    }

    for (let i = 0; i < state.lasers.length; i++) {
      const ls = state.lasers[i];
      const x0 = ls.ent.tx * TILE_PX + HALF_TILE;
      const y0 = ls.ent.ty * TILE_PX + HALF_TILE;
      const x1 = (ls.ent.endTx ?? ls.ent.tx) * TILE_PX + HALF_TILE;
      const y1 = (ls.ent.endTy ?? ls.ent.ty) * TILE_PX + HALF_TILE;
      this.atlas.drawLaserEmitter(ctx, x0, y0, x1, y1, ls.state, ls.intensity, time);
    }

    for (let i = 0; i < state.sentries.length; i++) {
      const sn = state.sentries[i];
      const sx = sn.ent.tx * TILE_PX + HALF_TILE;
      const sy = sn.ent.ty * TILE_PX + HALF_TILE;
      this.atlas.drawSentry(ctx, sx, sy, sn.ent.side ?? 'up', sn.state, time);
    }

    for (let i = 0; i < state.wisps.length; i++) {
      const wp = state.wisps[i];
      if(wp.active){
        ctx.save();
        ctx.translate(wp.x,wp.y);
        ctx.strokeStyle='#81f6ff';
        if(wp.delay>0){
          ctx.beginPath();ctx.arc(0,0,16+10*wp.delay,0,Math.PI*2);ctx.stroke();
        }else{
          ctx.rotate(Math.atan2(wp.vy,wp.vx));
          const len=Math.hypot(wp.vx,wp.vy)*.24;
          ctx.fillStyle='#5eeeff70';
          ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-len,0);ctx.lineTo(0,6);ctx.fill();
        }
        ctx.restore();
      }
      this.atlas.drawWisp(ctx, wp.x, wp.y, wp.active, time);
    }

    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      if (!p.active) continue;
      this.atlas.drawProjectile(ctx, p.x, p.y, p.vx, p.vy, time);
    }
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 7. VESP Tendrils, Watercolor Smear Trails & Character                    */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawPlayerLayer(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    pal: BiomePalette,
    time: number
  ): void {
    // Sleek cyan/ivory watercolor-ink smear trail connecting flight afterimages
    if (!state.reducedMotion && state.afterimages.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < state.afterimages.length; i++) {
        const a0 = state.afterimages[i - 1];
        const a1 = state.afterimages[i];
        if (a0.life <= 0 || a1.life <= 0) continue;
        // Skip teleport discontinuity jumps
        if (Math.hypot(a1.x - a0.x, a1.y - a0.y) > 72) continue;
        const t = Math.max(0, Math.min(1, a1.life / a1.maxLife));
        ctx.strokeStyle = a1.turnFlash
          ? rgbTint('#f5dc93', t * 0.42)
          : rgbTint('#7df7ff', t * 0.28);
        ctx.lineWidth = 2 + t * 9;
        ctx.beginPath();
        ctx.moveTo(a0.x, a0.y);
        ctx.lineTo(a1.x, a1.y);
        ctx.stroke();

        // Crisp slender ink contour along smear edge
        ctx.strokeStyle = rgbTint(pal.inkColor, t * 0.16);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Translucent flight / turn afterimages
    for (let i = 0; i < state.afterimages.length; i++) {
      const img = state.afterimages[i];
      if (img.life <= 0 || img.maxLife <= 0) continue;
      const a = Math.max(0, Math.min(1, img.life / img.maxLife)) * 0.4;
      this.atlas.drawPlayer(ctx, {
        x: img.x,
        y: img.y,
        size: 30,
        attach: img.attach,
        dashDir: img.dir,
        facingRight: img.facingRight,
        midAirReady: false,
        hasMidAirTurn: false,
        animState: img.turnFlash ? 'midair_turn' : 'fly',
        animTimer: 0,
        time,
        alpha: a,
        turnFlash: img.turnFlash,
      });
    }

    // Soft restrained watercolor aura around VESP during charged flight
    if (!state.dying && state.dashDir && state.midAirReady && state.save.hasMidAirTurn) {
      ctx.save();
      const pulse = 0.8 + 0.2 * Math.sin(time * 14);
      const g = ctx.createRadialGradient(state.px, state.py, 4, state.px, state.py, 22 * pulse);
      g.addColorStop(0, 'rgba(125, 247, 255, 0.24)');
      g.addColorStop(1, 'rgba(125, 247, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(state.px, state.py, 22 * pulse, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }

    // Fade smoothly in late dying phase
    let playerAlpha = 1;
    let drawAnim: PlayerAnimState = state.animState;
    let drawTimer = state.animTimer;
    if (state.dying) {
      drawAnim = 'dead';
      drawTimer = state.deathProgress * PHYSICS.DEATH_DURATION;
      if (state.deathProgress > 0.86) {
        playerAlpha = Math.max(0, (1 - state.deathProgress) / 0.14);
      }
    } else if (state.respawnProgress > 0 && state.respawnProgress < 1) {
      drawAnim = 'respawn';
      drawTimer = state.respawnProgress * PHYSICS.RESPAWN_ANIM;
    }

    if (playerAlpha > 0.01) {
      const opts: ExtendedPlayerDrawOpts = {
        x: state.px,
        y: state.py,
        size: 32,
        attach: state.attach,
        dashDir: state.dashDir,
        facingRight: state.facingRight,
        midAirReady: state.midAirReady,
        hasMidAirTurn: state.save.hasMidAirTurn,
        animState: drawAnim,
        animTimer: drawTimer,
        time,
        alpha: playerAlpha,
        scarf: state.dying ? undefined : state.scarf,
        tendrils: state.dying ? undefined : state.tendrils,
        turnFlash: state.turnFlash,
        squashX: state.squashX,
        squashY: state.squashY,
      };
      this.atlas.drawPlayer(ctx, opts);
    }
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 8. Pooled Particles                                                      */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active || p.life <= 0 || p.maxLife <= 0) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      if (p.rot !== 0) ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      switch (p.shape) {
        case 'circ':
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TWO_PI);
          ctx.fill();
          break;
        case 'ray':
          ctx.fillRect(-p.size * 2.4, -1, p.size * 4.8, 2);
          break;
        case 'spark':
          drawDiamondPath(ctx, 0, 0, p.size * 1.45, p.size * 0.6);
          ctx.fill();
          break;
        case 'petal':
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, TWO_PI);
          ctx.fill();
          break;
        case 'ink':
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.9, 0, TWO_PI);
          ctx.fill();
          break;
        case 'chip':
          ctx.fillRect(-p.size * 0.65, -p.size * 0.5, p.size * 1.3, p.size);
          ctx.strokeStyle = 'rgba(23, 20, 31, 0.55)';
          ctx.lineWidth = 0.7;
          ctx.strokeRect(-p.size * 0.65, -p.size * 0.5, p.size * 1.3, p.size);
          break;
        case 'shard':
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.72, 0);
          ctx.lineTo(-p.size * 0.15, p.size);
          ctx.lineTo(-p.size * 0.7, -p.size * 0.18);
          ctx.closePath();
          ctx.fill();
          break;
        default: {
          const half = p.size * 0.5;
          ctx.fillRect(-half, -half, p.size, p.size);
          break;
        }
      }
      ctx.restore();
    }
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 9. Subtle Foreground Corner Framing Silhouettes                          */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawForegroundFraming(
    ctx: CanvasRenderingContext2D,
    room: RoomDef,
    pal: BiomePalette,
    w: number,
    h: number,
    px: number,
    py: number,
    animTime: number,
    windImpulses: WindImpulse[] | undefined
  ): void {
    const fgColor = rgbTint(pal.inkColor, 0.32);
    const shiftX = px * 10;
    const shiftY = py * 4;
    const hasLeftExit = room.exits.some((e) => e.dir === 'left');
    const hasRightExit = room.exits.some((e) => e.dir === 'right');

    ctx.save();
    // Delicate upper-left corner arch spandrel silhouette (never covers gameplay lanes)
    if (!hasLeftExit) {
      ctx.fillStyle = fgColor;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(54 + shiftX * 0.4, 0);
      ctx.quadraticCurveTo(18 + shiftX * 0.25, 16 + shiftY * 0.2, 0, 56 + shiftY * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    // Delicate upper-right corner arch spandrel silhouette
    if (!hasRightExit) {
      ctx.fillStyle = fgColor;
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w - 54 + shiftX * 0.4, 0);
      ctx.quadraticCurveTo(w - 18 + shiftX * 0.25, 16 + shiftY * 0.2, w, 56 + shiftY * 0.4);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle trailing foreground corner tendril/vine near top corners
    const wLeft = this.windScratch;
    sampleWind(28, 20, windImpulses, wLeft);
    ctx.strokeStyle = rgbTint(pal.inkColor, 0.45);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(18 + Math.sin(animTime * 1.4) * 2 + wLeft.wx * 10, 16, 22 + wLeft.wx * 14, 30);
    ctx.stroke();

    sampleWind(w - 28, 20, windImpulses, wLeft);
    ctx.beginPath();
    ctx.moveTo(w - 18, 0);
    ctx.quadraticCurveTo(w - 20 + Math.sin(animTime * 1.2 + 2) * 2 + wLeft.wx * 10, 18, w - 24 + wLeft.wx * 14, 32);
    ctx.stroke();
    ctx.restore();
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 10. Volumetric Light Shafts & Restrained Local Watercolor Lighting       */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawVolumetricShafts(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    biome: BiomeId,
    w: number,
    h: number,
    animTime: number
  ): void {
    const shaftCount = biome === 'vault' || biome === 'gate' ? 4 : 3;
    const baseAlpha = biome === 'fracture' ? 0.048 : 0.072;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < shaftCount; i++) {
      const rx = ((i * (w / shaftCount) * 1.15 + animTime * 6) % (w + 260)) - 130;
      const sw = 68 + (i % 2) * 28;
      const grad = ctx.createLinearGradient(rx, 0, rx - 140, h);
      grad.addColorStop(0, rgbTint(pal.glowColor, baseAlpha));
      grad.addColorStop(0.65, rgbTint(pal.glowColor, baseAlpha * 0.35));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + sw, 0);
      ctx.lineTo(rx + sw - 155, h);
      ctx.lineTo(rx - 155, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLocalLighting(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    pal: BiomePalette,
    w: number,
    h: number,
    time: number
  ): void {
    const { room, save, reducedMotion } = state;
    const flicker = reducedMotion ? 1 : 0.95 + 0.05 * Math.sin(time * 6.4);

    const pts = this.lightPts;
    pts.length = 0;

    // VESP soft warm-ivory & tendril cyan local visibility pool
    pts.push({
      x: state.px,
      y: state.py,
      r: state.dashDir ? 114 : 100,
      a: 0.92,
      color: state.turnFlash
        ? '#f5dc93'
        : state.midAirReady && save.hasMidAirTurn
          ? '#7df7ff'
          : '#f4ead6',
      bloom: true,
    });

    // Room focal entities (restrained watercolor warmth, never neon blowouts!)
    const ents = room.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      const cx = e.tx * TILE_PX + HALF_TILE;
      const cy = e.ty * TILE_PX + HALF_TILE;
      if (isWaystoneKind(e.kind)) {
        const awakened = save.unlockedGates.includes(e.id) || save.litLanterns.includes(e.id);
        pts.push({
          x: cx,
          y: cy - 4,
          r: (awakened ? 110 : 52) * flicker,
          a: awakened ? 0.92 : 0.45,
          color: awakened ? '#f5dc93' : pal.glowColor,
          bloom: awakened,
        });
      } else if (e.kind === 'core' && e.coreId && !save.cores.includes(e.coreId) && !save.placedCores.includes(e.coreId)) {
        const col = e.coreId === 'tide' ? '#70e8d6' : e.coreId === 'lunar' ? '#c8baff' : '#f5d87a';
        pts.push({ x: cx, y: cy, r: 96, a: 0.88, color: col, bloom: true });
      } else if (e.kind === 'pedestal' && e.coreId && save.placedCores.includes(e.coreId)) {
        const col = e.coreId === 'tide' ? '#70e8d6' : e.coreId === 'lunar' ? '#c8baff' : '#f5d87a';
        pts.push({ x: cx, y: cy - 4, r: 108, a: 0.92, color: col, bloom: true });
      } else if (e.kind === 'shrine_turn') {
        pts.push({
          x: cx,
          y: cy - 4,
          r: save.hasMidAirTurn ? 64 : 94,
          a: 0.84,
          color: '#7df7ff',
          bloom: !save.hasMidAirTurn,
        });
      } else if (e.kind === 'relic' && !save.relics.includes(e.id)) {
        pts.push({ x: cx, y: cy, r: 62, a: 0.72, color: '#f5d888', bloom: true });
      }
    }

    // Warm light props
    if (room.props) {
      for (let i = 0; i < room.props.length; i++) {
        const pr = room.props[i];
        if (
          pr.kind === 'crystal' ||
          pr.kind === 'lantern_deco' ||
          pr.kind === 'lantern_hanging' ||
          pr.kind === 'hearth' ||
          pr.kind === 'astrolabe'
        ) {
          pts.push({
            x: pr.tx * TILE_PX + HALF_TILE,
            y: pr.ty * TILE_PX + HALF_TILE,
            r: pr.kind === 'hearth' ? 78 : pr.kind === 'crystal' ? 66 : 56,
            a: pr.kind === 'hearth' ? 0.78 : 0.62,
            color: pr.kind === 'hearth' ? '#f5a96b' : pal.glowColor,
            bloom: pr.kind === 'hearth',
          });
        }
      }
    }

    // Open exits
    for (let i = 0; i < room.exits.length; i++) {
      const ex = room.exits[i];
      const mid = (ex.from + ex.to + 1) * TILE_PX * 0.5;
      const exX = ex.dir === 'left' ? 0 : ex.dir === 'right' ? w : mid;
      const exY = ex.dir === 'up' ? 0 : ex.dir === 'down' ? h : mid;
      pts.push({ x: exX, y: exY, r: 84, a: 0.68, color: pal.accent, bloom: false });
    }

    // Active laser beams
    for (let i = 0; i < state.lasers.length; i++) {
      const ls = state.lasers[i];
      if (ls.state === 'active' || ls.intensity > 0.1) {
        const x0 = ls.ent.tx * TILE_PX + HALF_TILE;
        const y0 = ls.ent.ty * TILE_PX + HALF_TILE;
        const x1 = (ls.ent.endTx ?? ls.ent.tx) * TILE_PX + HALF_TILE;
        const y1 = (ls.ent.endTy ?? ls.ent.ty) * TILE_PX + HALF_TILE;
        pts.push({
          x: (x0 + x1) * 0.5,
          y: (y0 + y1) * 0.5,
          r: 86,
          a: 0.8 * ls.intensity,
          color: '#f2725c',
          bloom: true,
        });
      }
    }

    const lctx = this.lightCtx;
    const ambientStr = Math.min(0.24, pal.ambientAlpha * 0.82);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, LIGHT_W, LIGHT_H);
    lctx.fillStyle = rgbTint(pal.ambientLight, ambientStr);
    lctx.fillRect(0, 0, LIGHT_W, LIGHT_H);

    // Gentle paper-edge watercolor vignette baked into lightmap
    const vig = lctx.createRadialGradient(
      LIGHT_W * 0.5,
      LIGHT_H * 0.5,
      LIGHT_H * 0.4,
      LIGHT_W * 0.5,
      LIGHT_H * 0.5,
      LIGHT_W * 0.66
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, rgbTint(pal.ambientLight, 0.34));
    lctx.fillStyle = vig;
    lctx.fillRect(0, 0, LIGHT_W, LIGHT_H);

    lctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < pts.length; i++) {
      const lp = pts[i];
      const lx = lp.x * LIGHT_SCALE;
      const ly = lp.y * LIGHT_SCALE;
      const lr = lp.r * LIGHT_SCALE;
      const g = lctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      g.addColorStop(0, `rgba(0,0,0,${lp.a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${lp.a * 0.42})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(lx, ly, lr, 0, TWO_PI);
      lctx.fill();
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.lightCanvas, 0, 0, w, h);

    // Restrained local watercolor-tinted glow blooms (subtle!)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < pts.length; i++) {
      const lp = pts[i];
      if (!lp.bloom) continue;
      const br = lp.r * 0.52;
      const g = ctx.createRadialGradient(lp.x, lp.y, 2, lp.x, lp.y, br);
      g.addColorStop(0, rgbTint(lp.color, i === 0 ? 0.06 : 0.11));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, br, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSimpleVignette(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    biome: BiomeId,
    w: number,
    h: number
  ): void {
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.36, w * 0.5, h * 0.5, w * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, biome === 'foundry' ? 'rgba(34,12,6,0.26)' : rgbTint(pal.ambientLight, 0.22));
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 12. Ambient Region Motes (drift downward gently after Victory!)          */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawAmbientMotes(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    w: number,
    h: number,
    animTime: number,
    lowPower: boolean,
    reducedMotion: boolean,
    victory: boolean,
    windImpulses: WindImpulse[] | undefined
  ): void {
    const count = lowPower ? 7 : MOTE_SEEDS.length;
    const wind = this.windScratch;

    ctx.save();
    ctx.fillStyle = victory ? 'rgba(255, 244, 210, 0.72)' : pal.moteColor;

    for (let i = 0; i < count; i++) {
      const m = MOTE_SEEDS[i];
      let x = m.x;
      let y = m.y;

      if (!reducedMotion) {
        if (victory) {
          // Emotional climax fulfilled: dust & petals gently drift downward for the first time!
          x = (m.x + Math.sin(animTime * 0.65 + m.phase) * m.amp * 1.1 + w * 100) % w;
          y = (m.y + animTime * (12 + m.vy * 0.85)) % h;
        } else if (pal.moteKind === 'ember' || pal.moteKind === 'spark') {
          x = (m.x + Math.sin(animTime * 0.9 + m.phase) * m.amp + w) % w;
          y = (m.y - animTime * m.vy * 1.1 + h * 100) % h;
        } else if (pal.moteKind === 'petal') {
          x = (m.x + animTime * 15 + Math.sin(animTime * 1.4 + m.phase) * m.amp + w * 100) % w;
          y = (m.y + animTime * m.vy * 1.25) % h;
        } else if (pal.moteKind === 'mist') {
          x = (m.x + animTime * (m.vx * 0.5 + 8) + w * 100) % w;
          y = (m.y + Math.sin(animTime * 0.5 + m.phase) * 8 + h) % h;
        } else if (pal.moteKind === 'spore') {
          x = (m.x + Math.sin(animTime * 0.75 + m.phase) * m.amp + w) % w;
          y = (m.y + Math.cos(animTime * 0.5 + m.phase) * 18 + h) % h;
        } else {
          // Zero-gravity floating stillness before victory
          x = (m.x + Math.sin(animTime * 0.45 + m.phase) * m.amp + w) % w;
          y = (m.y + Math.cos(animTime * 0.35 + m.phase * 1.3) * 11 + h) % h;
        }

        // Physical wind flutter when VESP dashes near motes/spores
        sampleWind(x, y, windImpulses, wind);
        x = (x + wind.wx * 14 + w) % w;
        y = (y + wind.wy * 10 + h) % h;
      }

      if (victory || pal.moteKind === 'petal') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(animTime * 1.3 + m.phase);
        ctx.beginPath();
        ctx.ellipse(0, 0, m.size * 1.35, m.size * 0.65, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      } else if (pal.moteKind === 'mist') {
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.ellipse(x, y, m.size * 4.5, m.size * 1.6, 0, 0, TWO_PI);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (pal.moteKind === 'star' || pal.moteKind === 'spark') {
        const tw = reducedMotion ? 0.7 : 0.45 + 0.55 * Math.sin(animTime * 2.6 + m.phase);
        ctx.globalAlpha = tw;
        drawDiamondPath(ctx, x, y, m.size * 0.9, m.size * 1.2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (pal.moteKind === 'shard') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(animTime * 0.8 + m.phase);
        ctx.fillRect(-m.size * 0.45, -m.size * 1.05, m.size * 0.9, m.size * 2.1);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, m.size * 0.75, 0, TWO_PI);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 13. Contextual Interact Prompt (Editorial Hairline Style)                */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawInteractPrompt(
    ctx: CanvasRenderingContext2D,
    prompt: { x: number; y: number; text: string },
    pal: BiomePalette,
    w: number,
    h: number,
    time: number,
    reducedMotion: boolean
  ): void {
    const bob = reducedMotion ? 0 : Math.sin(time * 4.2) * 2.0;
    ctx.save();
    ctx.font = '600 14px "DM Sans Variable", ui-sans-serif, system-ui, sans-serif';
    const textW = ctx.measureText(prompt.text).width;
    const bw = textW + 20;
    const bh = 26;
    const bx = Math.max(6, Math.min(w - bw - 6, prompt.x - bw * 0.5));
    const by = Math.max(6, Math.min(h - bh - 10, prompt.y - 52 + bob));
    const ptrX = Math.max(bx + 8, Math.min(bx + bw - 8, prompt.x));

    ctx.fillStyle = 'rgba(18, 15, 24, 0.86)';
    ctx.strokeStyle = rgbTint(pal.plaqueBorder, 0.85);
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

    ctx.fillStyle = pal.plaqueBorder;
    drawDiamondPath(ctx, ptrX, by + bh + 1, 2.8, 2.8);
    ctx.fill();

    ctx.fillStyle = '#f4ecdc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(prompt.text, bx + bw * 0.5, by + bh * 0.5 + 0.5);
    ctx.restore();
  }

  /* ──────────────────────────────────────────────────────────────────────── */
  /* 14. Dev-Only Debug Overlay (F3)                                          */
  /* ──────────────────────────────────────────────────────────────────────── */

  private drawDebugOverlay(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    w: number,
    h: number
  ): void {
    const { room, tiles, time } = state;
    ctx.save();

    if (state.debugShowCoords) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      for (let tx = 0; tx <= ROOM_COLS; tx++) {
        ctx.beginPath();
        ctx.moveTo(tx * TILE_PX + 0.5, 0);
        ctx.lineTo(tx * TILE_PX + 0.5, h);
        ctx.stroke();
      }
      for (let ty = 0; ty <= ROOM_ROWS; ty++) {
        ctx.beginPath();
        ctx.moveTo(0, ty * TILE_PX + 0.5);
        ctx.lineTo(w, ty * TILE_PX + 0.5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.font = '8px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let tx = 0; tx < ROOM_COLS; tx += 2) {
        ctx.fillText(String(tx), tx * TILE_PX + 2, 2);
      }
      for (let ty = 1; ty < ROOM_ROWS; ty += 2) {
        ctx.fillText(String(ty), 2, ty * TILE_PX + 2);
      }
    }

    if (state.debugShowHitboxes) {
      // Solid / crumble / special tile outlines
      ctx.lineWidth = 1;
      for (let ty = 0; ty < tiles.length; ty++) {
        const row = tiles[ty];
        for (let tx = 0; tx < row.length; tx++) {
          const t = row[tx];
          if (t === 'empty' || t === 'arch' || isStaticSpike(t)) continue;
          if (t === 'crumble') {
            ctx.strokeStyle = 'rgba(255, 196, 84, 0.65)';
            ctx.strokeRect(tx * TILE_PX + 1, ty * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
          } else if (isWedgeTile(t) || t === 'bounce' || isArrowTile(t)) {
            ctx.strokeStyle = 'rgba(130, 232, 255, 0.6)';
            ctx.strokeRect(tx * TILE_PX + 1, ty * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
          }
        }
      }

      // Yellow exit trigger edges
      ctx.fillStyle = 'rgba(255, 232, 74, 0.25)';
      ctx.strokeStyle = '#ffe84a';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < room.exits.length; i++) {
        const e = room.exits[i];
        const min = e.from * TILE_PX;
        const len = (e.to - e.from + 1) * TILE_PX;
        const rx = e.dir === 'right' ? w - PHYSICS.EXIT_TRIGGER_PX : e.dir === 'left' ? 0 : min;
        const ry = e.dir === 'down' ? h - PHYSICS.EXIT_TRIGGER_PX : e.dir === 'up' ? 0 : min;
        const rw = e.dir === 'left' || e.dir === 'right' ? PHYSICS.EXIT_TRIGGER_PX : len;
        const rh = e.dir === 'up' || e.dir === 'down' ? PHYSICS.EXIT_TRIGGER_PX : len;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      }

      // Red static spike bounds
      ctx.strokeStyle = '#ff4b52';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < this.staticSpikes.length; i++) {
        const [tx, ty] = this.staticSpikes[i];
        ctx.strokeRect(tx * TILE_PX + 3, ty * TILE_PX + 3, TILE_PX - 6, TILE_PX - 6);
      }

      // Waystones (gold), pickups (green), saws (red)
      for (let i = 0; i < room.entities.length; i++) {
        const e = room.entities[i];
        const cx = e.tx * TILE_PX + HALF_TILE;
        const cy = e.ty * TILE_PX + HALF_TILE;
        if (isWaystoneKind(e.kind)) {
          ctx.strokeStyle = '#f5dc93';
          ctx.beginPath();
          ctx.arc(cx, cy, PHYSICS.INTERACT_RADIUS, 0, TWO_PI);
          ctx.stroke();
          ctx.strokeRect(cx - 12, cy - 16, 24, 32);
        } else if (e.kind === 'saw') {
          const [sx, sy] = sawWorldPos(e, time);
          ctx.strokeStyle = '#ff4b52';
          ctx.beginPath();
          ctx.arc(sx, sy, PHYSICS.SAW_HIT_RADIUS, 0, TWO_PI);
          ctx.stroke();
        } else if (e.kind === 'coin' || e.kind === 'relic' || e.kind === 'core' || e.kind === 'key') {
          ctx.strokeStyle = '#4bff8c';
          ctx.beginPath();
          ctx.arc(cx, cy, PHYSICS.PICKUP_RADIUS, 0, TWO_PI);
          ctx.stroke();
        }
      }

      // Red runtime traps / lasers / wisps / projectiles
      ctx.strokeStyle = '#ff4b52';
      for (let i = 0; i < state.retractTraps.length; i++) {
        const tr = state.retractTraps[i];
        if (tr.state === 'active') {
          ctx.strokeRect(tr.ent.tx * TILE_PX + 2, tr.ent.ty * TILE_PX + 2, TILE_PX - 4, TILE_PX - 4);
        }
      }
      for (let i = 0; i < state.lasers.length; i++) {
        const ls = state.lasers[i];
        if (ls.state === 'active') {
          ctx.beginPath();
          ctx.moveTo(ls.ent.tx * TILE_PX + HALF_TILE, ls.ent.ty * TILE_PX + HALF_TILE);
          ctx.lineTo((ls.ent.endTx ?? ls.ent.tx) * TILE_PX + HALF_TILE, (ls.ent.endTy ?? ls.ent.ty) * TILE_PX + HALF_TILE);
          ctx.stroke();
        }
      }
      for (let i = 0; i < state.wisps.length; i++) {
        const wp = state.wisps[i];
        if (wp.active) {
          ctx.beginPath();
          ctx.arc(wp.x, wp.y, 11, 0, TWO_PI);
          ctx.stroke();
        }
      }
      for (let i = 0; i < state.projectiles.length; i++) {
        const p = state.projectiles[i];
        if (p.active) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, TWO_PI);
          ctx.stroke();
        }
      }

      // Cyan VESP hitbox (±PLAYER_HALF) + subtle state tint for vestibule/crumble fall
      const ph = PHYSICS.PLAYER_HALF;
      ctx.strokeStyle = state.crumbleFalling ? '#ff9d52' : state.vestibuleActive ? '#ffe88a' : '#4ff4ff';
      ctx.fillStyle = state.crumbleFalling
        ? 'rgba(255, 157, 82, 0.18)'
        : state.vestibuleActive
          ? 'rgba(255, 232, 138, 0.16)'
          : 'rgba(79, 244, 255, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(state.px - ph, state.py - ph, ph * 2, ph * 2);
      ctx.strokeRect(state.px - ph, state.py - ph, ph * 2, ph * 2);
    }

    ctx.restore();
  }
}
