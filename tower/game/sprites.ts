import type {
  BiomeId,
  Dir,
  HazardState,
  PlayerAnimState,
  PortraitKind,
  ScarfNode,
  TendrilStrand,
} from './types';
import { PHYSICS, TILE_PX } from './types';
import { BIOME_PALETTES, type BiomePalette } from './palettes';

export { TILE_PX } from './types';

const INK = '#17141f';
const CREAM_RIM = '#f8f0dc';
const TENDRIL_CYAN = '#7df7ff';
const TENDRIL_CYAN_DEEP = '#2da8bd';
const TENDRIL_GOLD = '#fff1b5';
const TENDRIL_SPENT = '#696682';
const TENDRIL_SPENT_DARK = '#3e3b52';

export interface PlayerDrawOpts {
  x: number;
  y: number;
  size?: number;
  attach: Dir;
  dashDir: Dir | null;
  facingRight: boolean;
  midAirReady: boolean;
  hasMidAirTurn: boolean;
  animState: PlayerAnimState;
  animTimer: number;
  time: number;
  alpha?: number;
  scarf?: ScarfNode[];
  tendrils?: TendrilStrand[];
  gazeX?: number;
  gazeY?: number;
  turnFlash?: boolean;
  squashX?: number;
  squashY?: number;
}

export interface TendrilDrawOpts {
  alpha?: number;
  midAirReady?: boolean;
  hasMidAirTurn?: boolean;
  turnFlash?: boolean;
  time?: number;
  inkColor?: string;
}

export type NpcKind =
  | 'npc_keeper'
  | 'npc_carto'
  | 'npc_mechanic'
  | 'npc_courier'
  | 'npc_guardian';

function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  return [c, ctx];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sideAngle(side: Dir): number {
  if (side === 'right') return Math.PI / 2;
  if (side === 'down') return Math.PI;
  if (side === 'left') return -Math.PI / 2;
  return 0; // 'up' (mounted below, pointing up)
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.lineTo(x - rx, y);
  ctx.closePath();
}

function drawSoftWash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  rxScale = 1.25,
  ryScale = 0.85,
  rot = 0
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(rxScale, ryScale);
  const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(0.62, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrossHatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing: number,
  color: string,
  lineWidth = 1,
  double = false
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += spacing) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h * 0.65, y + h);
  }
  if (double) {
    for (let d = -h; d < w + h; d += spacing * 1.4) {
      ctx.moveTo(x + d, y + h);
      ctx.lineTo(x + d - h * 0.55, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawMeander(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  ctx.strokeRect(x + 4.5, y + 4.5, s - 9, s - 9);
  ctx.fillStyle = color;
  ctx.fillRect(x + Math.floor(s / 2) - 1, y + Math.floor(s / 2) - 1, 2, 2);
}

/**
 * Sample a point and tangent along a quadratic-smoothed polyline of nodes.
 */
function sampleChain(nodes: ScarfNode[], t: number): { x: number; y: number; tx: number; ty: number } {
  const n = nodes.length;
  if (n === 0) return { x: 0, y: 0, tx: 1, ty: 0 };
  if (n === 1) return { x: nodes[0].x, y: nodes[0].y, tx: 1, ty: 0 };
  const f = clamp01(t) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  const u = f - i;
  const a = nodes[i];
  const b = nodes[i + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: a.x + dx * u,
    y: a.y + dy * u,
    tx: dx / len,
    ty: dy / len,
  };
}

/**
 * Builds left/right tapered ribbon contours around Verlet tendril nodes.
 */
const ribbonScratch: Record<string, number[]> = { lx: [], ly: [], rx: [], ry: [] };
function traceTaperedTendril(
  ctx: CanvasRenderingContext2D,
  nodes: ScarfNode[],
  baseWidth: number,
  inflate = 0
) {
  const n = nodes.length;
  if (n < 2) return;
  const {lx, ly, rx, ry} = ribbonScratch;

  for (let i = 0; i < n; i++) {
    const p = nodes[i];
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(n - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;

    const t = i / (n - 1);
    // Graceful organic silhouette: slightly full near root, silky taper to fine tip
    const taper = Math.pow(1 - t, 0.72) * 0.88 + 0.12;
    const hw = baseWidth * taper * 0.5 + inflate;
    lx[i] = p.x + nx * hw;
    ly[i] = p.y + ny * hw;
    rx[i] = p.x - nx * hw;
    ry[i] = p.y - ny * hw;
  }

  ctx.beginPath();
  ctx.moveTo(lx[0], ly[0]);
  for (let i = 1; i < n - 1; i++) {
    const mx = (lx[i] + lx[i + 1]) * 0.5;
    const my = (ly[i] + ly[i + 1]) * 0.5;
    ctx.quadraticCurveTo(lx[i], ly[i], mx, my);
  }
  ctx.lineTo(lx[n - 1], ly[n - 1]);

  // Pointed delicate tip
  const tail = nodes[n - 1];
  const prev = nodes[n - 2];
  const tdx = tail.x - prev.x;
  const tdy = tail.y - prev.y;
  const tlen = Math.hypot(tdx, tdy) || 1;
  ctx.lineTo(tail.x + (tdx / tlen) * (1.8 + inflate), tail.y + (tdy / tlen) * (1.8 + inflate));

  ctx.lineTo(rx[n - 1], ry[n - 1]);
  for (let i = n - 2; i >= 1; i--) {
    const mx = (rx[i] + rx[i - 1]) * 0.5;
    const my = (ry[i] + ry[i - 1]) * 0.5;
    ctx.quadraticCurveTo(rx[i], ry[i], mx, my);
  }
  ctx.lineTo(rx[0], ry[0]);
  ctx.closePath();
}

/**
 * Draw 6 procedural Verlet/IK living fiber-optic hair-tendrils for VESP.
 * Each strand renders a crisp dark-ink outer silhouette, soft ivory/cyan rim halo,
 * luminous inner fiber core (cyan when charged, ivory-gold flash on Mid-Air Turn,
 * softly dimmed slate-violet when spent), traveling pearl charge nodes, and
 * delicate splayed latch flares when gripping stone surfaces.
 */
export function drawTendrils(
  ctx: CanvasRenderingContext2D,
  tendrils: TendrilStrand[],
  opts: TendrilDrawOpts = {}
) {
  if (!tendrils || tendrils.length === 0) return;
  const {
    alpha = 1,
    midAirReady = true,
    hasMidAirTurn = true,
    turnFlash = false,
    time = 0,
    inkColor = INK,
  } = opts;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let s = 0; s < tendrils.length; s++) {
    const strand = tendrils[s];
    const nodes = strand.nodes;
    if (!nodes || nodes.length < 2) continue;

    const w = Math.max(1.8, strand.width || 3.2) * (s % 3 === 1 ? 1.3 : .82);
    const first = nodes[0];
    const last = nodes[nodes.length - 1];

    // 1. Subtle luminous aura around charged / bursting tendrils
    if (turnFlash || midAirReady) {
      traceTaperedTendril(ctx, nodes, w, turnFlash ? 2.4 : 1.5);
      ctx.fillStyle = turnFlash
        ? 'rgba(255, 240, 170, 0.34)'
        : 'rgba(125, 247, 255, 0.16)';
      ctx.fill();
    }

    // 2. Crisp dark-ink ligne-claire outer silhouette
    traceTaperedTendril(ctx, nodes, w, .64);
    ctx.fillStyle = inkColor;
    ctx.fill();

    // 3. Luminous fiber-optic core ribbon
    traceTaperedTendril(ctx, nodes, w * 0.72, 0);
    const coreGrad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
    if (turnFlash) {
      coreGrad.addColorStop(0, '#fff9db');
      coreGrad.addColorStop(0.45, TENDRIL_GOLD);
      coreGrad.addColorStop(1, TENDRIL_CYAN);
    } else if (midAirReady) {
      coreGrad.addColorStop(0, '#d8fcff');
      coreGrad.addColorStop(0.38, strand.tint || TENDRIL_CYAN);
      coreGrad.addColorStop(1, TENDRIL_CYAN_DEEP);
    } else {
      coreGrad.addColorStop(0, '#8e8ba8');
      coreGrad.addColorStop(0.55, TENDRIL_SPENT);
      coreGrad.addColorStop(1, TENDRIL_SPENT_DARK);
    }
    ctx.fillStyle = coreGrad;
    ctx.fill();

    // 4. Crisp inner fiber filament spine
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length - 1; i++) {
      const mx = (nodes[i].x + nodes[i + 1].x) * 0.5;
      const my = (nodes[i].y + nodes[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
    }
    ctx.lineTo(last.x, last.y);
    ctx.strokeStyle = turnFlash
      ? 'rgba(255, 255, 245, 0.92)'
      : midAirReady
      ? 'rgba(235, 254, 255, 0.78)'
      : 'rgba(182, 180, 210, 0.36)';
    ctx.lineWidth = Math.max(0.7, w * 0.24);
    ctx.stroke();

    // 5. Traveling shimmering pearl charge node when Mid-Air Turn is ready
    if (hasMidAirTurn && (midAirReady || turnFlash)) {
      const pt = ((time * (turnFlash ? 2.4 : 0.85) + strand.phase * 0.19 + s * 0.17) % 1 + 1) % 1;
      const samp = sampleChain(nodes, 0.15 + pt * 0.72);
      const pr = (turnFlash ? 2.3 : 1.65) * (1 - pt * 0.25);
      ctx.fillStyle = turnFlash ? 'rgba(255, 248, 200, 0.55)' : 'rgba(125, 247, 255, 0.4)';
      ctx.beginPath();
      ctx.arc(samp.x, samp.y, pr * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.arc(samp.x, samp.y, pr * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Delicate splayed fiber-tip latch flare when physically gripping stone
    if (strand.gripping) {
      const gx = Number.isFinite(strand.gripX) ? strand.gripX : last.x;
      const gy = Number.isFinite(strand.gripY) ? strand.gripY : last.y;
      const prev = nodes[nodes.length - 2];
      const baseAng = Math.atan2(gy - prev.y, gx - prev.x);

      ctx.save();
      ctx.translate(gx, gy);
      // Soft contact halo
      ctx.fillStyle = midAirReady
        ? 'rgba(125, 247, 255, 0.34)'
        : 'rgba(155, 152, 184, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();

      // Three splayed grip cilia
      for (const spread of [-0.95, 0, 0.95]) {
        const a = baseAng + spread * 0.75;
        const len = spread === 0 ? 4.8 : 4.2;
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();

        ctx.strokeStyle = turnFlash ? TENDRIL_GOLD : midAirReady ? '#d6fdff' : '#9c99b8';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (len - 0.3), Math.sin(a) * (len - 0.3));
        ctx.stroke();
      }
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.arc(0, 0, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Legacy scarf export gracefully upgraded into a single silk-fiber tendril ribbon.
 */
export function drawScarf(
  ctx: CanvasRenderingContext2D,
  nodes: ScarfNode[],
  alpha = 1,
  bright = false
) {
  if (!nodes || nodes.length < 2) return;
  drawTendrils(
    ctx,
    [
      {
        nodes,
        gripX: nodes[nodes.length - 1].x,
        gripY: nodes[nodes.length - 1].y,
        gripping: false,
        lengthScale: 1,
        width: 5.0,
        tint: bright ? TENDRIL_GOLD : TENDRIL_CYAN,
        phase: 0,
      },
    ],
    {
      alpha,
      midAirReady: true,
      hasMidAirTurn: true,
      turnFlash: bright,
      time: 0,
    }
  );
}

/**
 * Synthesize 6 graceful fallback tendrils around VESP when full Verlet simulation
 * arrays aren't passed (title vista, preview vignette, static portraits).
 */
function buildFallbackTendrils(
  x: number,
  y: number,
  scaleFactor: number,
  attach: Dir,
  dashDir: Dir | null,
  facingRight: boolean,
  time: number
): TendrilStrand[] {
  const dirSign = facingRight ? 1 : -1;
  let vx = -dirSign;
  let vy = 0.08;
  if (dashDir === 'right') {
    vx = -1;
    vy = 0;
  } else if (dashDir === 'left') {
    vx = 1;
    vy = 0;
  } else if (dashDir === 'up') {
    vx = 0;
    vy = 1;
  } else if (dashDir === 'down') {
    vx = 0;
    vy = -1;
  } else if (attach === 'up') {
    vy = 0.35;
  } else if (attach === 'left') {
    vx = 0.55;
    vy = 0.35;
  } else if (attach === 'right') {
    vx = -0.55;
    vy = 0.35;
  }

  const lenNorm = Math.hypot(vx, vy) || 1;
  vx /= lenNorm;
  vy /= lenNorm;
  const nx = -vy;
  const ny = vx;

  const strands: TendrilStrand[] = [];
  const offsets = [-1.0, -0.62, -0.22, 0.22, 0.62, 1.0];
  const baseLengths = [24, 30, 34, 31, 26, 20];
  const widths = [3.6, 4.4, 4.8, 4.2, 3.8, 3.1];
  const tints = ['#7df7ff', '#9bf8ff', '#6ee8fa', '#84f3ff', '#b2ecff', '#7df7ff'];

  for (let i = 0; i < 6; i++) {
    const spread = offsets[i];
    const segLen = (baseLengths[i] / 5) * scaleFactor;
    const nodes: ScarfNode[] = [];
    const gripIdx = !dashDir && (i === 0 || i === 5);

    const rootX = x + (nx * spread * 5.2 - vx * 2.5) * scaleFactor;
    const rootY = y + (ny * spread * 5.2 - 6.8) * scaleFactor;
    for (let j = 0; j < 6; j++) {
      const t = j / 5;
      const wave =
        Math.sin(time * (dashDir ? 18 : 2.9) - j * 0.72 + i * 1.15) *
        (dashDir ? 1.8 : 2.6 + t * 3.8) *
        scaleFactor;
      const fan = spread * (dashDir ? 3.5 : 10.5) * t * scaleFactor;
      let px = rootX + vx * j * segLen + nx * (wave + fan);
      let py = rootY + vy * j * segLen + ny * (wave * 0.8 + fan * 0.65);

      if (gripIdx && attach === 'down' && j >= 4) {
        const gt = (j - 3) / 2;
        px = rootX + (i === 0 ? -1 : 1) * (10 + gt * 5) * scaleFactor;
        py = y + (8 + gt * 6.5) * scaleFactor;
      }
      nodes.push({ x: px, y: py, ox: px, oy: py });
    }
    const last = nodes[5];
    strands.push({
      nodes,
      gripX: last.x,
      gripY: last.y,
      gripping: gripIdx && attach === 'down',
      lengthScale: baseLengths[i] / 28,
      width: widths[i] * Math.min(1.5, Math.max(0.85, scaleFactor * 0.92)),
      tint: tints[i],
      phase: i * 1.13,
    });
  }
  return strands;
}

// The flared shell and trailing sail share a single silhouette from HUD portrait
// to 22 px gameplay. Local origin is the hinge under the traveller's lens.
function paintCometMask(ctx: CanvasRenderingContext2D, accent: string, open: number,
                         lookX: number, lookY: number, plume: number) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.35;
  // Twin upright tips and golden square eyes echo the little gate runner.
  ctx.beginPath();
  ctx.moveTo(-9,-3);ctx.lineTo(-10,-15+plume*.25);
  ctx.lineTo(-7,-15+plume*.25);ctx.lineTo(-5,-10);
  ctx.lineTo(5,-10);ctx.lineTo(7,-15);ctx.lineTo(10,-15);
  ctx.lineTo(10,-4);ctx.quadraticCurveTo(9,2,0,2);
  ctx.quadraticCurveTo(-8,2,-9,-3);
  ctx.fillStyle='#fff1d2';ctx.fill();ctx.stroke();
  // Enamel ear inlays and hinged brass cheek guards.
  ctx.fillStyle='#ce372f';
  for(const d of [-1,1]){
    ctx.beginPath();ctx.moveTo(d*9,-13);ctx.lineTo(d*7,-10);ctx.lineTo(d*9,-8);ctx.fill();
  }
  ctx.fillStyle='#181425';
  ctx.beginPath();ctx.roundRect(-7,-9,16,10,3);ctx.fill();
  ctx.fillStyle='#ffdc51';
  const eyeH=.55+open*2.85;
  for (const sign of [-1,1]) ctx.fillRect(sign*3.2+lookX*.5,-4.3-eyeH*.5+lookY*.45,2.5,eyeH);
  ctx.fillStyle=accent;
  drawDiamond(ctx,.6,-10,1.7,2);ctx.fill();
  ctx.fillStyle='#e4442d';
  ctx.beginPath();ctx.moveTo(-7,.6);ctx.lineTo(7,1);ctx.lineTo(4,3);ctx.lineTo(-6,4);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#ffc259';ctx.fillRect(-5,1,2,2);
  ctx.fillStyle = '#ffbd57';
  drawDiamond(ctx,-8,-5,.8,1.3);
  ctx.fill();
  ctx.restore();
}

export function drawPlayer(ctx: CanvasRenderingContext2D, opts: PlayerDrawOpts) {
  const {
    x,
    y,
    size = 32,
    attach,
    dashDir,
    facingRight,
    midAirReady,
    hasMidAirTurn,
    animState,
    animTimer,
    time,
    alpha = 1,
    scarf,
    tendrils,
    gazeX,
    gazeY,
    turnFlash = false,
    squashX = 1,
    squashY = 1,
  } = opts;

  if (alpha <= 0.01) return;

  const isBurstState =
    turnFlash || animState === 'midair_turn' || animState === 'charge_restore';
  const isFlying = dashDir !== null || animState === 'fly' || animState === 'launch';
  const scaleFactor = size / 32;

  // Death fracture dissolve — porcelain mask splinters & fading cyan silk threads
  if (animState === 'dead') {
    const p = clamp01(animTimer / 0.48);
    ctx.save();
    ctx.globalAlpha = alpha * (1 - p);
    ctx.translate(x, y);
    ctx.scale(scaleFactor, scaleFactor);

    // Expanding ink + cyan watercolor ring
    ctx.strokeStyle = p < 0.35 ? TENDRIL_GOLD : TENDRIL_CYAN;
    ctx.lineWidth = Math.max(0.6, 3.0 * (1 - p));
    ctx.beginPath();
    ctx.arc(0, 0, 6 + p * 24, 0, Math.PI * 2);
    ctx.stroke();

    // Unraveling silk tendrils drifting outward
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + p * 0.6;
      const r0 = 3 + p * 8;
      const r1 = 10 + p * 26;
      ctx.strokeStyle = i % 2 === 0 ? TENDRIL_CYAN : CREAM_RIM;
      ctx.lineWidth = Math.max(0.7, 2.2 * (1 - p));
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.quadraticCurveTo(
        Math.cos(a + 0.3) * ((r0 + r1) * 0.5),
        Math.sin(a + 0.3) * ((r0 + r1) * 0.5),
        Math.cos(a - 0.1) * r1,
        Math.sin(a - 0.1) * r1
      );
      ctx.stroke();
    }

    const shards = [
      { ang: -2.3, d: 24, c: '#f6efe0', r: 4.2 },
      { ang: -1.1, d: 26, c: '#17141f', r: 3.6 },
      { ang: -0.2, d: 21, c: '#7df7ff', r: 3.2 },
      { ang: 0.7, d: 25, c: '#2e3854', r: 4.0 },
      { ang: 1.7, d: 20, c: '#d8b774', r: 2.8 },
      { ang: 2.6, d: 27, c: '#f6efe0', r: 3.4 },
    ];
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const dist = sh.d * (0.2 + p * 0.95);
      const sx = Math.cos(sh.ang + p * 0.7) * dist;
      const sy = Math.sin(sh.ang + p * 0.7) * dist;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p * (i % 2 === 0 ? 4.8 : -4.8));
      ctx.fillStyle = sh.c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      drawDiamond(ctx, 0, 0, sh.r, sh.r * 0.58);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // World-space living hair-tendrils rendered behind VESP's mask & cloak
  if (tendrils && tendrils.length > 0) {
    drawTendrils(ctx, tendrils, {
      alpha,
      midAirReady,
      hasMidAirTurn,
      turnFlash: isBurstState,
      time,
    });
  } else if (alpha >= .99 || !dashDir) {
    const fallback = buildFallbackTendrils(
      x,
      y,
      scaleFactor,
      attach,
      dashDir,
      facingRight,
      time
    );
    // If a legacy scarf array exists with motion, blend its gentle drift into strand 2
    if (scarf && scarf.length >= 2 && fallback[2]) {
      const len = Math.min(scarf.length, fallback[2].nodes.length);
      for (let i = 0; i < len; i++) {
        fallback[2].nodes[i] = { ...scarf[i] };
      }
    }
    drawTendrils(ctx, fallback, {
      alpha,
      midAirReady,
      hasMidAirTurn,
      turnFlash: isBurstState,
      time,
    });
  }

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);

  // Respawn silk coalescence ring
  let respawnScale = 1;
  if (animState === 'respawn') {
    const p = clamp01(animTimer / 0.28);
    respawnScale = 0.58 + p * 0.42 + Math.sin(p * Math.PI) * 0.08;
    ctx.save();
    ctx.globalAlpha *= 1 - p * 0.72;
    ctx.strokeStyle = TENDRIL_CYAN;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, (1 - p) * 20 + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Surface / flight orientation
  let angle = 0;
  if (attach === 'down') angle = 0;
  else if (attach === 'up') angle = Math.PI;
  else if (attach === 'right') angle = -Math.PI / 2;
  else if (attach === 'left') angle = Math.PI / 2;

  if (dashDir) {
    if (dashDir === 'right') angle = Math.PI / 2;
    else if (dashDir === 'left') angle = -Math.PI / 2;
    else if (dashDir === 'up') angle = 0;
    else if (dashDir === 'down') angle = Math.PI;
  }
  ctx.rotate(angle);

  // Grounded contact shadow on attachment stone
  if (!isFlying && animState !== 'victory' && animState !== 'collect' && animState !== 'unlock') {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 16, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, PHYSICS.PLAYER_HALF * scaleFactor, 7.4 * scaleFactor, 1.3 * scaleFactor, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (!facingRight && !dashDir) {
    ctx.scale(-1, 1);
  }

  // Pose squash, stretch, breathing bob, head tilt & eye gaze
  let poseSX = 1;
  let poseSY = 1;
  let bobY = 0;
  let headTilt = 0;
  let eyeOffX = 0;
  let eyeOffY = 0;

  switch (animState) {
    case 'idle_floor':
    case 'idle_ceil':
    case 'idle_left':
    case 'idle_right':
    case 'blink': {
      const b = Math.sin(time * 3.1);
      poseSX = 1 + b * 0.022;
      poseSY = 1 - b * 0.022;
      bobY = b * 0.55;
      break;
    }
    case 'look': {
      const l = Math.sin(time * 2.6);
      headTilt = l * 0.13;
      eyeOffX = l * 1.9;
      break;
    }
    case 'prep_dash': {
      poseSX = 1.16;
      poseSY = 0.84;
      bobY = 1.9;
      eyeOffY = -0.7;
      break;
    }
    case 'launch': {
      poseSX = 0.8;
      poseSY = 1.24;
      bobY = -1.2;
      eyeOffY = -1.2;
      break;
    }
    case 'fly':
    case 'room_enter':
    case 'room_exit': {
      poseSX = 0.86;
      poseSY = 1.16 + Math.sin(time * 28) * 0.02;
      eyeOffY = -1.0;
      break;
    }
    case 'midair_turn': {
      poseSX = 0.92;
      poseSY = 1.13;
      headTilt = Math.sin(animTimer * 38) * 0.12;
      break;
    }
    case 'impact': {
      poseSX = 1.2;
      poseSY = 0.8;
      bobY = 2.4;
      break;
    }
    case 'recover': {
      const r = Math.sin(clamp01(animTimer / 0.14) * Math.PI);
      poseSX = 1 - r * 0.07;
      poseSY = 1 + r * 0.07;
      break;
    }
    case 'crumble_fall': {
      poseSX = 0.9;
      poseSY = 1.12;
      headTilt = Math.sin(time * 16) * 0.14;
      eyeOffY = 1.1;
      break;
    }
    case 'charge_restore': {
      poseSX = 1.07;
      poseSY = 0.95;
      bobY = -0.8;
      break;
    }
    case 'talk': {
      bobY = -Math.abs(Math.sin(time * 6.5)) * 1.4;
      headTilt = Math.sin(time * 3.4) * 0.07;
      break;
    }
    case 'collect':
    case 'victory': {
      bobY = -2.4 - Math.sin(time * 4.8) * 1.3;
      poseSX = 0.96;
      poseSY = 1.04;
      break;
    }
    case 'unlock': {
      bobY = -1.8 + Math.sin(time * 3.8) * 0.9;
      break;
    }
    default:
      break;
  }

  if (typeof gazeX === 'number' && typeof gazeY === 'number') {
    const gl = Math.hypot(gazeX, gazeY);
    if (gl > 0.05) {
      eyeOffX += (gazeX / gl) * 1.2 * (facingRight || dashDir ? 1 : -1);
      eyeOffY += (gazeY / gl) * 0.8;
    }
  }

  // Anchor squash to the contact plane. Breathing belongs to the upper body.
  const grounded = !dashDir && animState !== 'victory' && animState !== 'unlock';
  const lift = grounded ? PHYSICS.PLAYER_HALF * (1 - respawnScale * poseSY * squashY) : bobY;
  ctx.translate(0, lift * scaleFactor);
  ctx.scale(
    scaleFactor * respawnScale * poseSX * squashX,
    scaleFactor * respawnScale * poseSY * squashY
  );

  // Subtle Mid-Air Turn / charge-restore harmonic ripple ring
  if (isBurstState) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 24);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 241, 181, ${0.55 + pulse * 0.38})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -1, 14.5 + pulse * 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 247, 255, ${0.42 + pulse * 0.28})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1, 18 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Delicate luminous slipstream wake behind feet during flight (NOT jet rockets!)
  if (isFlying) {
    const flick = 0.78 + 0.3 * Math.sin(time * 42);
    ctx.save();
    ctx.fillStyle = isBurstState
      ? 'rgba(255, 241, 181, 0.55)'
      : midAirReady
      ? 'rgba(125, 247, 255, 0.38)'
      : 'rgba(128, 124, 158, 0.28)';
    ctx.beginPath();
    ctx.moveTo(-6.2, 10.5);
    ctx.quadraticCurveTo(0, 12 + 12.5 * flick, 6.2, 10.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isBurstState ? '#fffbe0' : midAirReady ? '#c6fcff' : '#a8a5c4';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 10.5);
    ctx.lineTo(0, 10.5 + 8.5 * flick);
    ctx.stroke();
    ctx.restore();
  }

  const charged = hasMidAirTurn && midAirReady;
  const accent = isBurstState ? '#ffda76' : charged ? '#70ffff' : '#fff4d2';
  const drift = Math.sin(time * (isFlying ? 16 : 3.6));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  for (const side of [-1,1]) {
    const toe = side * (isFlying ? 2 : 3.7);
    ctx.beginPath();
    ctx.moveTo(side * 2.2,5);
    ctx.lineTo(toe, isFlying ? 10 + side * drift : 9.6);
    ctx.stroke();
  }
  // Split riding coat folds in against the body at speed.
  const hem = isFlying ? 4.5 : 7.1;
  ctx.beginPath();
  ctx.moveTo(-3,-2);
  ctx.lineTo(-hem + drift,8);
  ctx.lineTo(-1,6);
  ctx.lineTo(hem,7);
  ctx.lineTo(3,-2);
  ctx.closePath();
  ctx.strokeStyle = '#fff4cf';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#25243e';
  ctx.fill();
  ctx.fillStyle = '#ee4827';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6,0);
  ctx.lineTo(5,0);
  ctx.quadraticCurveTo(1,6,-6,3);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = accent;
  drawDiamond(ctx,0,4,1.6,2.1);
  ctx.fill();

  ctx.fillStyle='#ef422a';
  ctx.beginPath();ctx.moveTo(-5,1);ctx.lineTo(-13,2+drift*2);
  ctx.lineTo(-17,5+drift*2);ctx.lineTo(-12,5+drift*2);ctx.lineTo(-5,4);
  ctx.fill();ctx.fillRect(-6,1,12,2.6);
  const blink = Math.min(1,Math.abs((time+1.1)%3.7-1.85)*14);
  ctx.translate(0, grounded ? bobY*.45 : 0);
  ctx.rotate(headTilt + drift*(isFlying ? .025 : .065));
  paintCometMask(ctx, accent, animState === 'blink' ? 0 : isFlying ? .72 : blink,
    eyeOffX, eyeOffY, isFlying ? 9+drift : drift*1.5);
  ctx.restore(); // end player
}

/**
 * UNIFIED WAYSTONE (Memory Spire) — Anchored obsidian-and-brass celestial blossom lantern.
 * Dormant: quiet carved stone spire with softly pulsing hairline glyph.
 * Awakened: open brass petals cradling a golden-pearl bloom, concentric ripple ring & floating petal motes.
 */
export function drawWaystone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  awakened: boolean,
  palette?: BiomePalette
) {
  const glowCol = palette?.glowColor ?? '#f7d083';
  const inkCol = palette?.inkColor ?? INK;

  ctx.save();
  ctx.translate(x, y);

  // Soft watercolor light wash when awakened
  if (awakened) {
    const pulse = 0.82 + 0.18 * Math.sin(time * 2.4);
    drawSoftWash(ctx, 0, -4, 34 * pulse, 'rgba(255, 224, 146, 0.17)', 1, 1.08);
    drawSoftWash(ctx, 0, -4, 16 * pulse, 'rgba(255, 248, 214, 0.26)', 1, 1);

    // Gentle expanding concentric ripple ring
    const rp = (time * 0.42) % 1;
    ctx.strokeStyle = `rgba(255, 232, 168, ${(1 - rp) * 0.46})`;
    ctx.lineWidth = Math.max(0.6, 1.5 * (1 - rp));
    ctx.beginPath();
    ctx.arc(0, -6, 9 + rp * 20, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const dp = 0.45 + 0.35 * Math.sin(time * 1.9);
    drawSoftWash(ctx, 0, -5, 16, `rgba(176, 196, 228, ${0.1 * dp})`, 1, 1);
  }

  // Firmly anchored stepped obsidian plinth resting flush at y = +16
  ctx.fillStyle = '#2d2838';
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-13, 16);
  ctx.lineTo(-10, 10);
  ctx.lineTo(10, 10);
  ctx.lineTo(13, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cross-hatch grounding shadow on plinth base
  ctx.strokeStyle = 'rgba(23, 20, 31, 0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-10, 14.5);
  ctx.lineTo(10, 14.5);
  ctx.stroke();

  // Tapered carved obsidian stem spire
  ctx.fillStyle = awakened ? '#3b3348' : '#322f3d';
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(-5.8, 10);
  ctx.quadraticCurveTo(-4.0, 2, -2.8, -2);
  ctx.lineTo(2.8, -2);
  ctx.quadraticCurveTo(4.0, 2, 5.8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hairline inlaid brass rune along stem
  ctx.strokeStyle = awakened ? '#f0cf82' : 'rgba(182, 192, 212, 0.45)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(0, 8.2);
  ctx.lineTo(0, -0.5);
  ctx.stroke();
  drawDiamond(ctx, 0, 4.2, 2.0, 2.6);
  ctx.stroke();

  // Brass collar bezel under blossom
  ctx.fillStyle = awakened ? '#e0bc6c' : '#6c6878';
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, -1.8, 5.6, 2.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blossom petals cradling the lantern core (unfurl when awakened)
  const openSpread = awakened ? 0.52 + Math.sin(time * 1.8) * 0.04 : 0.16;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 2.2, -2.2);
    ctx.rotate(side * openSpread);
    ctx.fillStyle = awakened ? '#edd086' : '#585568';
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 5.2, -5.5, side * 1.6, -12.8);
    ctx.quadraticCurveTo(-side * 2.8, -7.2, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Central pearl-lantern core
  if (awakened) {
    const hover = Math.sin(time * 2.6) * 1.1;
    ctx.fillStyle = glowCol;
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 1.15;
    drawDiamond(ctx, 0, -9.2 + hover, 4.4, 6.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffdf2';
    drawDiamond(ctx, -0.5, -10.0 + hover, 2.1, 3.2);
    ctx.fill();

    // Floating delicate golden-pearl petal motes
    for (let i = 0; i < 4; i++) {
      const a = time * 1.2 + (i * Math.PI) / 2;
      const mx = Math.cos(a) * (10.5 + (i % 2) * 2.2);
      const my = -8.5 + Math.sin(a * 1.4) * 5.5 - ((time * 8 + i * 5) % 10) * 0.4;
      ctx.fillStyle = i % 2 === 0 ? '#fff6cf' : glowCol;
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(time * 3.1 + i * 1.7);
      drawDiamond(ctx, mx, my, 1.4, 2.1);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    const pulse = 0.35 + 0.35 * Math.sin(time * 2.2);
    ctx.fillStyle = `rgba(176, 194, 224, ${0.35 + pulse * 0.35})`;
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 1.1;
    drawDiamond(ctx, 0, -8.2, 3.0, 4.4);
    ctx.fill();
    ctx.stroke();
  }

  // Delicate curved back finial arch framing awakened Waystone
  ctx.strokeStyle = awakened ? '#f0d48f' : 'rgba(130, 128, 148, 0.5)';
  ctx.lineWidth = awakened ? 1.35 : 0.95;
  ctx.beginPath();
  ctx.arc(0, -8.2, 11.2, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  ctx.restore();
}

/**
 * Generates procedural ligne-claire + watercolor tile fallbacks and renders all
 * 100% original SLIPVAULT characters, portraits, Waystones, props, and hazards.
 */
export class SpriteAtlas {
  private tileCache = new Map<string, HTMLCanvasElement>();

  getSolidTile(biome: BiomeId, variant: number): HTMLCanvasElement {
    const key = `solid_${biome}_${variant % 4}`;
    const hit = this.tileCache.get(key);
    if (hit) return hit;

    const p = BIOME_PALETTES[biome];
    const [c, ctx] = mkCanvas(TILE_PX, TILE_PX);

    ctx.fillStyle = p.mortar;
    ctx.fillRect(0, 0, TILE_PX, TILE_PX);

    ctx.fillStyle = p.tileBase;
    ctx.fillRect(1, 1, TILE_PX - 2, TILE_PX - 2);

    // Soft matte watercolor mottle
    drawSoftWash(ctx, 8 + (variant % 3) * 6, 10, 12, p.tileLight, 1.3, 0.8);
    drawSoftWash(ctx, 22, 22, 11, p.tileDark, 1.1, 0.9);

    // Ligne-claire highlight & shadow bevels
    ctx.fillStyle = p.tileEdge;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(1, 1, TILE_PX - 2, 1.5);
    ctx.fillRect(1, 1, 1.5, TILE_PX - 2);
    ctx.globalAlpha = 1;

    // Subtle diagonal cross-hatching on lower corner recess
    drawCrossHatch(ctx, 1, 20, TILE_PX - 2, 11, 5, p.hatchColor, 0.85);

    const v = variant % 4;
    if (biome === 'vault') {
      ctx.strokeStyle = p.trimBase;
      ctx.lineWidth = 1;
      if (v === 0) {
        ctx.strokeRect(5.5, 5.5, 21, 21);
      } else if (v === 1) {
        drawDiamond(ctx, 16, 16, 11, 11);
        ctx.stroke();
      }
    } else if (biome === 'jade' && p.moss) {
      ctx.fillStyle = p.moss;
      ctx.beginPath();
      ctx.ellipse(9, 3, 7, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawMeander(ctx, 6, 6, 20, p.tileDark);
    }

    this.tileCache.set(key, c);
    return c;
  }

  getTrimTile(biome: BiomeId): HTMLCanvasElement {
    const key = `trim_${biome}`;
    const hit = this.tileCache.get(key);
    if (hit) return hit;

    const p = BIOME_PALETTES[biome];
    const [c, ctx] = mkCanvas(TILE_PX, TILE_PX);
    ctx.fillStyle = p.trimDark;
    ctx.fillRect(0, 0, TILE_PX, TILE_PX);
    ctx.fillStyle = p.trimBase;
    ctx.fillRect(1, 1, TILE_PX - 2, TILE_PX - 2);
    drawSoftWash(ctx, 12, 10, 14, p.trimLight);
    drawMeander(ctx, 5, 5, 22, p.trimDark);
    drawDiamond(ctx, 16, 16, 4.5, 4.5);
    ctx.fillStyle = p.trimLight;
    ctx.fill();
    this.tileCache.set(key, c);
    return c;
  }

  getCrateTile(): HTMLCanvasElement {
    const key = 'crate';
    const hit = this.tileCache.get(key);
    if (hit) return hit;

    const [c, ctx] = mkCanvas(TILE_PX, TILE_PX);
    ctx.fillStyle = '#241a15';
    ctx.fillRect(0, 0, TILE_PX, TILE_PX);
    ctx.fillStyle = '#7a593f';
    ctx.fillRect(2, 2, TILE_PX - 4, TILE_PX - 4);
    ctx.fillStyle = '#533925';
    ctx.fillRect(5, 5, TILE_PX - 10, TILE_PX - 10);
    ctx.strokeStyle = '#d4af64';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(5, 5);
    ctx.lineTo(27, 27);
    ctx.moveTo(27, 5);
    ctx.lineTo(5, 27);
    ctx.stroke();
    ctx.strokeRect(2.5, 2.5, 27, 27);
    this.tileCache.set(key, c);
    return c;
  }

  drawPlayer(ctx: CanvasRenderingContext2D, opts: PlayerDrawOpts) {
    drawPlayer(ctx, opts);
  }

  drawScarf(ctx: CanvasRenderingContext2D, nodes: ScarfNode[], alpha = 1, bright = false) {
    drawScarf(ctx, nodes, alpha, bright);
  }

  drawTendrils(ctx: CanvasRenderingContext2D, tendrils: TendrilStrand[], opts?: TendrilDrawOpts) {
    drawTendrils(ctx, tendrils, opts);
  }

  drawWaystone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    awakened: boolean,
    palette?: BiomePalette
  ) {
    drawWaystone(ctx, x, y, time, awakened, palette);
  }

  /**
   * Five deeply characterful, hand-illustrated organic NPCs (ZERO robots, ZERO boxes!).
   * - npc_keeper (Orin): weathered sage-linen mantle, reed-and-brass cowl, paper-bell staff
   * - npc_carto (Pell): avian-masked scholar, brass monocle, fluttering parchment scarf, quill
   * - npc_mechanic (Taro): hunched soot-aproned smith, horned cloth hood, apricot hearth-bell
   * - npc_courier (Mina): tiny winged-silk wanderer clutching glowing ceramic seed-parcel
   * - npc_guardian (The Pale Choir): serene antlered alabaster figure in translucent indigo silks
   */
  drawNpc(
    ctx: CanvasRenderingContext2D,
    kind: NpcKind,
    x: number,
    y: number,
    time: number,
    visited = false
  ) {
    ctx.save();
    ctx.translate(x, y);

    const breathe = Math.sin(time * 2.4);
    const wind = Math.sin(time * 1.9 + x * 0.04);

    // Grounded soft contact shadow
    ctx.fillStyle = 'rgba(20, 16, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 15.0, kind === 'npc_guardian' ? 12.5 : 10.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Quiet floating parchment diamond beckon for unmet caretakers
    if (!visited) {
      const p = 0.5 + 0.5 * Math.sin(time * 3.8);
      ctx.save();
      ctx.fillStyle = `rgba(248, 224, 156, ${0.42 + p * 0.48})`;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      drawDiamond(ctx, 0, (kind === 'npc_guardian' ? -30 : -24) - p * 2.8, 2.8, 4.0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (kind === 'npc_keeper') {
      // ORIN — The Drowsy Bell-Keeper
      ctx.translate(0, breathe * 0.55);

      // Draped weathered sage-linen mantle
      const cloakG = ctx.createLinearGradient(-10, -8, 10, 14);
      cloakG.addColorStop(0, '#7d8f79');
      cloakG.addColorStop(0.55, '#596b59');
      cloakG.addColorStop(1, '#39463b');
      ctx.fillStyle = cloakG;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10.5, 14.5);
      ctx.bezierCurveTo(-12.5, 3, -9.5, -7.5, -2.2, -10.2);
      ctx.bezierCurveTo(6.5, -10.5, 9.8, 1.5, 9.5 + wind * 0.4, 14.5);
      ctx.quadraticCurveTo(0, 15.6, -10.5, 14.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Draped watercolor linen fold & patched warm ochre hem
      ctx.strokeStyle = 'rgba(232, 220, 188, 0.32)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.quadraticCurveTo(-8, 4, -7.2, 13.5);
      ctx.moveTo(2, -5);
      ctx.quadraticCurveTo(5, 3, 5.8, 13.5);
      ctx.stroke();
      ctx.strokeStyle = '#d8b774';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-9.6, 12.6);
      ctx.quadraticCurveTo(0, 14.0, 8.8, 12.4);
      ctx.stroke();

      // Curved reed-and-brass cowl hood drooping cozily forward
      ctx.fillStyle = '#8b997a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-8.2, -4.5);
      ctx.bezierCurveTo(-9.5, -13.5, -3.5, -17.5, 3.8, -14.2);
      ctx.quadraticCurveTo(9.8, -12.0, 8.4, -7.5);
      ctx.quadraticCurveTo(4.0, -3.5, -8.2, -4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Deep shadowed face hollow + sleepy warm amber eye glint
      ctx.fillStyle = '#201e26';
      ctx.beginPath();
      ctx.ellipse(-0.4, -8.2, 5.2, 4.4, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8b774';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(-0.4, -9.2, 4.8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.fillStyle = '#f7c96d';
      ctx.beginPath();
      ctx.ellipse(-2.3, -8.2, 1.5, 0.72, 0.12, 0, Math.PI * 2);
      ctx.ellipse(1.5, -8.2, 1.5, 0.72, -0.12, 0, Math.PI * 2);
      ctx.fill();

      // Curved wooden crook staff + swaying warm paper-bell
      ctx.strokeStyle = '#573d2c';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(7.5, 14.8);
      ctx.lineTo(10.2, -9.5);
      ctx.quadraticCurveTo(11.8, -14.8, 15.8, -12.2);
      ctx.stroke();

      const bellSway = Math.sin(time * 2.1 + 0.4) * 2.1;
      const bx = 15.5 + bellSway;
      const by = -4.2;
      drawSoftWash(ctx, bx, by + 1, 9.5, 'rgba(255, 210, 128, 0.25)');
      ctx.strokeStyle = '#c94c3e';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(15.6, -12.0);
      ctx.lineTo(bx, by - 4.0);
      ctx.stroke();

      ctx.fillStyle = '#f2dfc0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx - 3.6, by + 2.5);
      ctx.quadraticCurveTo(bx - 3.8, by - 3.6, bx, by - 4.4);
      ctx.quadraticCurveTo(bx + 3.8, by - 3.6, bx + 3.6, by + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffca6b';
      ctx.beginPath();
      ctx.arc(bx, by + 2.8, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'npc_carto') {
      // PELL — The Moth-Ink Archivist
      ctx.translate(0, breathe * 0.5);

      // Rolled parchment scroll pack behind cloak
      ctx.save();
      ctx.translate(-7.5, -2.5);
      ctx.rotate(-0.48);
      ctx.fillStyle = '#efe3cb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-2.6, -8.5, 5.2, 16, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b84c42';
      ctx.fillRect(-2.6, -2, 5.2, 2.2);
      ctx.restore();

      // Fluttering parchment scarf ribbon
      ctx.fillStyle = '#ebe0c6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2, -3.5);
      ctx.quadraticCurveTo(-11, -1 + wind * 2.2, -16, 5.2 + wind * 3.0);
      ctx.lineTo(-14.5, 8.2 + wind * 3.2);
      ctx.quadraticCurveTo(-9.5, 2.5 + wind * 1.8, -1, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sleek layered avian-plum scholar cloak
      const capeG = ctx.createLinearGradient(-8, -6, 9, 14);
      capeG.addColorStop(0, '#5a6185');
      capeG.addColorStop(0.55, '#3b3e5c');
      capeG.addColorStop(1, '#23243b');
      ctx.fillStyle = capeG;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-7.8, 14.5);
      ctx.quadraticCurveTo(-9.2, 2, -5.2, -4.5);
      ctx.lineTo(5.2, -4.5);
      ctx.quadraticCurveTo(9.2, 3, 8.5, 14.5);
      ctx.quadraticCurveTo(0, 12.8, -7.8, 14.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Feathered moth-ink shoulder mantle
      ctx.fillStyle = '#d8d0e3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-7.4, -2.2);
      ctx.quadraticCurveTo(-4, 2.8, 0, 1.0);
      ctx.quadraticCurveTo(4, 2.8, 7.4, -2.2);
      ctx.quadraticCurveTo(0, -6.5, -7.4, -2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sleek curved avian porcelain mask (looking gently right)
      ctx.fillStyle = '#f6efe0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4.8, -5.0);
      ctx.bezierCurveTo(-6.2, -13.5, 0.2, -17.0, 5.2, -12.6);
      ctx.quadraticCurveTo(10.8, -9.8, 10.6, -7.0);
      ctx.quadraticCurveTo(5.2, -5.6, 2.2, -4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gleaming round brass monocle catching starlight
      ctx.fillStyle = '#8cecf2';
      ctx.strokeStyle = '#d9ad54';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(2.6, -9.4, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(1.7, -10.3, 0.9, 0, Math.PI * 2);
      ctx.fill();

      // Bobbing delicate feather quill
      ctx.save();
      ctx.translate(9.5, 2.5 + Math.sin(time * 3.2) * 1.4);
      ctx.rotate(0.42);
      ctx.fillStyle = '#f7f2e6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(3.4, -2, 0.2, -9.5);
      ctx.quadraticCurveTo(-2.8, -2, 0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (kind === 'npc_mechanic') {
      // TARO — The Ember-Tender (warm hunched organic smith, zero robot box!)
      ctx.translate(0, breathe * 0.45);

      // Warm hunched shoulders & soot-dusted apron
      ctx.fillStyle = '#47363d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10.2, 14.5);
      ctx.bezierCurveTo(-11.8, 3, -9.5, -5.8, -1.5, -6.6);
      ctx.bezierCurveTo(6.5, -6.8, 10.2, 2.5, 9.5, 14.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soot-aproned sienna canvas front
      ctx.fillStyle = '#9e5d3b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-5.5, -1.5);
      ctx.lineTo(5.5, -1.5);
      ctx.lineTo(7.2, 14.0);
      ctx.lineTo(-7.2, 14.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawSoftWash(ctx, 0, 10, 8, 'rgba(38, 24, 24, 0.36)');

      // Cozy terracotta shoulder scarf
      ctx.fillStyle = '#c46c49';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-0.5, -4.6, 8.2, 3.0, 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horned cloth smith's hood
      ctx.fillStyle = '#524045';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7.8, -5.2);
      ctx.bezierCurveTo(-8.8, -11.5, -10.2, -14.8, -7.2, -16.2);
      ctx.quadraticCurveTo(-4.0, -13.5, -1.5, -13.2);
      ctx.quadraticCurveTo(3.2, -14.5, 6.2, -16.5);
      ctx.bezierCurveTo(8.5, -13.5, 7.6, -9.2, 6.4, -5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm shadowed face + gentle squinting ember-lit smile eyes
      ctx.fillStyle = '#24191c';
      ctx.beginPath();
      ctx.ellipse(0, -8.5, 4.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffbe70';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-2.0, -8.4, 1.3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2.0, -8.4, 1.3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      // Glowing apricot bronze hearth-bell swaying in hand
      const bellSwing = Math.sin(time * 2.2) * 1.9;
      const hx = 10.5 + bellSwing;
      const hy = 3.2;
      drawSoftWash(ctx, hx, hy + 2, 11.5, 'rgba(255, 168, 96, 0.30)');
      ctx.strokeStyle = '#d49d56';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(8.5, -1.2);
      ctx.lineTo(hx, hy - 2.6);
      ctx.stroke();

      ctx.fillStyle = '#d98c4a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(hx - 4.4, hy + 4.4);
      ctx.quadraticCurveTo(hx - 3.6, hy - 2.8, hx, hy - 3.2);
      ctx.quadraticCurveTo(hx + 3.6, hy - 2.8, hx + 4.4, hy + 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffd59c';
      ctx.beginPath();
      ctx.arc(hx, hy + 3.8, 2.0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'npc_courier') {
      // MINA — The Seed Courier (tiny winged-silk wanderer with glowing ceramic seed-parcel)
      const flutter = Math.sin(time * 6.2) * 0.16;
      ctx.translate(0, 1.2 + breathe * 0.65);

      // Soft fluttering translucent moth-silk wings
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 3.8, -1.2);
        ctx.rotate(side * (0.28 + flutter));
        ctx.fillStyle = 'rgba(240, 232, 210, 0.85)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(side * 7.5, -7.5, side * 12.2, -1.5, side * 8.2, 4.2);
        ctx.quadraticCurveTo(side * 3.5, 6.2, 0, 2.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Delicate wing vein
        ctx.strokeStyle = 'rgba(182, 146, 98, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(side * 1.2, 0.6);
        ctx.quadraticCurveTo(side * 5.2, -1.2, side * 7.2, 0.8);
        ctx.stroke();
        ctx.restore();
      }

      // Petite flowing petrol-teal cloak
      ctx.fillStyle = '#38626e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6.2, 13.0);
      ctx.quadraticCurveTo(-7.2, 2.5, -4.4, -2.5);
      ctx.lineTo(4.4, -2.5);
      ctx.quadraticCurveTo(7.2, 2.5, 6.4, 13.0);
      ctx.quadraticCurveTo(0, 14.0, -6.2, 13.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hood + tiny silk moth-antenna curls
      ctx.fillStyle = '#4e7d87';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(0, -7.2, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#efe2c6';
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 2.5, -12.0);
        ctx.quadraticCurveTo(side * 6.0, -16.5, side * 4.5, -17.8);
        ctx.stroke();
      }

      // Gentle face & bright curious eyes
      ctx.fillStyle = '#201e2b';
      ctx.beginPath();
      ctx.ellipse(0.4, -6.8, 4.0, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#aefae6';
      ctx.beginPath();
      ctx.arc(-1.1, -6.8, 1.15, 0, Math.PI * 2);
      ctx.arc(1.9, -6.8, 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Glowing ceramic seed-parcel clutched in front with tiny sprouting jade leaf
      drawSoftWash(ctx, 1.5, 4.8, 9.5, 'rgba(182, 245, 212, 0.30)');
      ctx.fillStyle = '#f2e6cf';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.roundRect(-3.6, 1.8, 9.2, 6.8, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d15a4a';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(1.0, 1.8);
      ctx.lineTo(1.0, 8.6);
      ctx.stroke();
      // Sprouting leaf bud
      ctx.fillStyle = '#7de8b2';
      ctx.beginPath();
      ctx.ellipse(3.0, 0.6, 2.4, 1.2, -0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // THE PALE CHOIR — Serene tall antlered alabaster figure in translucent indigo silks
      ctx.translate(0, -1.8 + breathe * 0.8);

      // Orbiting antique-gold & pearl halo rings
      ctx.save();
      ctx.translate(0, -14.0);
      ctx.rotate(time * 0.35);
      ctx.strokeStyle = 'rgba(232, 206, 134, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13.5, 4.8, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = time * 1.1 + (i * Math.PI * 2) / 3;
        const px = Math.cos(a) * 13.5;
        const py = Math.sin(a) * 4.8;
        ctx.fillStyle = '#fff9e6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(px, py, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Translucent indigo flowing silks
      const silkG = ctx.createLinearGradient(-10, -8, 10, 17);
      silkG.addColorStop(0, 'rgba(72, 86, 138, 0.94)');
      silkG.addColorStop(0.5, 'rgba(42, 48, 86, 0.92)');
      silkG.addColorStop(1, 'rgba(24, 26, 52, 0.78)');
      ctx.fillStyle = silkG;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-10.5 + wind * 0.9, 16.5);
      ctx.bezierCurveTo(-9.5, 3, -6.5, -6, 0, -9.2);
      ctx.bezierCurveTo(6.5, -6, 9.5, 3, 10.5 + wind * 0.9, 16.5);
      ctx.quadraticCurveTo(0, 13.8, -10.5 + wind * 0.9, 16.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pale alabaster center stole
      ctx.fillStyle = 'rgba(244, 238, 224, 0.92)';
      ctx.beginPath();
      ctx.moveTo(-3.2, -7.2);
      ctx.lineTo(3.2, -7.2);
      ctx.lineTo(4.2 + wind * 0.5, 14.5);
      ctx.quadraticCurveTo(0, 16.0, -4.2 + wind * 0.5, 14.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d8b774';
      ctx.lineWidth = 0.95;
      ctx.stroke();

      // Tall graceful branched alabaster antlers
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 2.5, -17.5);
        ctx.bezierCurveTo(side * 6.5, -23.5, side * 11.5, -25.0, side * 12.2, -29.8);
        ctx.moveTo(side * 7.8, -23.4);
        ctx.lineTo(side * 8.2, -28.0);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f5eee0';
      ctx.lineWidth = 1.65;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 2.5, -17.5);
        ctx.bezierCurveTo(side * 6.5, -23.5, side * 11.5, -25.0, side * 12.2, -29.8);
        ctx.moveTo(side * 7.8, -23.4);
        ctx.lineTo(side * 8.2, -28.0);
        ctx.stroke();
      }

      // Sculpted serene teardrop alabaster mask
      ctx.fillStyle = '#faf5ea';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -8.0);
      ctx.bezierCurveTo(-5.4, -10.5, -5.6, -18.5, 0, -21.2);
      ctx.bezierCurveTo(5.6, -18.5, 5.4, -10.5, 0, -8.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Serene closed crescent eyes & hairline seam
      ctx.strokeStyle = 'rgba(23, 20, 31, 0.25)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -19.0);
      ctx.lineTo(0, -11.5);
      ctx.stroke();
      ctx.strokeStyle = '#242a42';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(-2.1, -14.8, 1.4, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2.1, -14.8, 1.4, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Six hand-illustrated watercolor + ligne-claire dialogue portraits (240×240 logical space).
   */
  drawPortrait(canvas: HTMLCanvasElement, kind: PortraitKind) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.scale(W / 240, H / 240);

    // Warm matte watercolor paper wash backing per character
    const washMap: Record<PortraitKind, [string, string, string]> = {
      player: ['#3a4866', '#21253b', 'rgba(125, 247, 255, 0.16)'],
      keeper: ['#5c5a4e', '#262426', 'rgba(247, 208, 131, 0.18)'],
      carto: ['#384c66', '#1c2033', 'rgba(162, 232, 240, 0.16)'],
      mechanic: ['#6b4236', '#261a1c', 'rgba(255, 174, 108, 0.22)'],
      courier: ['#2f5e69', '#162830', 'rgba(176, 245, 218, 0.18)'],
      guardian: ['#2a345c', '#12152a', 'rgba(240, 224, 168, 0.16)'],
    };
    const [c0, c1, accentWash] = washMap[kind];
    const bg = ctx.createRadialGradient(120, 104, 18, 120, 120, 140);
    bg.addColorStop(0, c0);
    bg.addColorStop(1, c1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 240, 240);

    drawSoftWash(ctx, 84, 72, 92, accentWash, 1.3, 0.9, -0.3);
    drawCrossHatch(ctx, 14, 168, 212, 64, 9, 'rgba(23, 20, 31, 0.18)', 1.0);

    // Delicate paper-edge inner frame ring
    ctx.strokeStyle = 'rgba(244, 236, 220, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(120, 120, 104, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (kind === 'player') {
      // VESP — Living cyan fiber hair-tendrils framing the comet shell
      for (const s of [
        { x0: 84, y0: 98, cx: 40, cy: 132, x1: 22, y1: 210, w: 12 },
        { x0: 92, y0: 82, cx: 54, cy: 120, x1: 42, y1: 226, w: 14 },
        { x0: 156, y0: 98, cx: 200, cy: 132, x1: 218, y1: 210, w: 12 },
        { x0: 148, y0: 82, cx: 186, cy: 120, x1: 198, y1: 226, w: 14 },
      ]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = s.w + 6;
        ctx.beginPath();
        ctx.moveTo(s.x0, s.y0);
        ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1);
        ctx.stroke();
        const tg = ctx.createLinearGradient(s.x0, s.y0, s.x1, s.y1);
        tg.addColorStop(0, '#d8fcff');
        tg.addColorStop(0.45, TENDRIL_CYAN);
        tg.addColorStop(1, TENDRIL_CYAN_DEEP);
        ctx.strokeStyle = tg;
        ctx.lineWidth = s.w;
        ctx.stroke();
      }

      // Star-silk cloak shoulders
      ctx.fillStyle = '#252b3d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(42, 244);
      ctx.quadraticCurveTo(62, 166, 120, 158);
      ctx.quadraticCurveTo(178, 166, 198, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ddd3be';
      ctx.beginPath();
      ctx.moveTo(96, 166);
      ctx.lineTo(144, 166);
      ctx.lineTo(156, 244);
      ctx.lineTo(84, 244);
      ctx.closePath();
      ctx.fill();

      // Brass clasp pearl
      ctx.fillStyle = '#d8b774';
      ctx.beginPath();
      ctx.arc(120, 192, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = TENDRIL_CYAN;
      drawDiamond(ctx, 120, 192, 8, 10);
      ctx.fill();

      ctx.save();
      ctx.translate(124,150);
      ctx.scale(8,8);
      paintCometMask(ctx, TENDRIL_CYAN, 1, 0, 0, 0);
      ctx.restore();
    } else if (kind === 'keeper') {
      // ORIN — Weathered sage-linen mantle, reed-and-brass cowl, paper-bell staff
      ctx.fillStyle = '#5c6e5b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, 244);
      ctx.bezierCurveTo(36, 134, 82, 72, 126, 66);
      ctx.bezierCurveTo(176, 70, 208, 134, 218, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#d8b774';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(64, 242);
      ctx.quadraticCurveTo(96, 162, 120, 152);
      ctx.quadraticCurveTo(148, 162, 178, 242);
      ctx.stroke();

      // Reed-and-brass cowl
      ctx.fillStyle = '#8b997a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(54, 146);
      ctx.bezierCurveTo(52, 68, 96, 30, 152, 54);
      ctx.quadraticCurveTo(192, 72, 180, 132);
      ctx.quadraticCurveTo(128, 166, 54, 146);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Face hollow + sleepy amber eye glint
      ctx.fillStyle = '#1f1d24';
      ctx.beginPath();
      ctx.ellipse(118, 118, 44, 38, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7ca72';
      ctx.beginPath();
      ctx.ellipse(100, 120, 14, 6.2, 0.12, 0, Math.PI * 2);
      ctx.ellipse(138, 120, 14, 6.2, -0.12, 0, Math.PI * 2);
      ctx.fill();

      // Swaying glowing paper-bell on right
      drawSoftWash(ctx, 190, 188, 46, 'rgba(255, 212, 130, 0.36)');
      ctx.strokeStyle = '#5c412f';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(198, 242);
      ctx.quadraticCurveTo(212, 124, 190, 108);
      ctx.stroke();
      ctx.fillStyle = '#f2dfc0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(164, 194);
      ctx.quadraticCurveTo(168, 142, 190, 136);
      ctx.quadraticCurveTo(212, 142, 216, 194);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffca6b';
      ctx.beginPath();
      ctx.arc(190, 196, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'carto') {
      // PELL — Avian-masked scholar, brass monocle, parchment scarf, scroll pack
      ctx.save();
      ctx.translate(64, 122);
      ctx.rotate(-0.42);
      ctx.fillStyle = '#efe3cb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-18, -68, 34, 118, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b84c42';
      ctx.fillRect(-18, -20, 34, 14);
      ctx.restore();

      ctx.fillStyle = '#3b3e5c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(34, 244);
      ctx.quadraticCurveTo(56, 152, 120, 148);
      ctx.quadraticCurveTo(184, 152, 206, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Parchment scarf folds
      ctx.fillStyle = '#ebe0c6';
      ctx.beginPath();
      ctx.moveTo(64, 154);
      ctx.quadraticCurveTo(120, 194, 178, 154);
      ctx.quadraticCurveTo(156, 212, 120, 214);
      ctx.quadraticCurveTo(84, 212, 64, 154);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Curved avian porcelain beak-mask
      ctx.fillStyle = '#f6efe0';
      ctx.beginPath();
      ctx.moveTo(74, 144);
      ctx.bezierCurveTo(64, 72, 118, 36, 158, 76);
      ctx.quadraticCurveTo(208, 102, 204, 128);
      ctx.quadraticCurveTo(164, 142, 128, 152);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brass monocle
      ctx.fillStyle = '#8cecf2';
      ctx.strokeStyle = '#d9ad54';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(136, 106, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(136, 106, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(127, 96, 8, 4.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'mechanic') {
      // TARO — Warm hunched soot-aproned smith, horned cloth hood, apricot hearth-bell
      ctx.fillStyle = '#47363d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(26, 244);
      ctx.bezierCurveTo(38, 152, 76, 128, 120, 128);
      ctx.bezierCurveTo(164, 128, 202, 152, 214, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soot-aproned sienna canvas
      ctx.fillStyle = '#9e5d3b';
      ctx.fillRect(68, 156, 104, 88);
      ctx.strokeRect(68, 156, 104, 88);

      // Horned cloth hood
      ctx.fillStyle = '#524045';
      ctx.beginPath();
      ctx.moveTo(60, 156);
      ctx.bezierCurveTo(46, 98, 44, 52, 74, 34);
      ctx.quadraticCurveTo(96, 58, 120, 62);
      ctx.quadraticCurveTo(144, 58, 166, 34);
      ctx.bezierCurveTo(196, 52, 194, 98, 180, 156);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cozy scarf
      ctx.fillStyle = '#c46c49';
      ctx.beginPath();
      ctx.roundRect(62, 140, 116, 26, 13);
      ctx.fill();
      ctx.stroke();

      // Face hollow + smiling warm ember eyes
      ctx.fillStyle = '#21171a';
      ctx.beginPath();
      ctx.ellipse(120, 108, 44, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffbe70';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(100, 110, 12, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(140, 110, 12, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      // Glowing apricot bronze hearth-bell
      drawSoftWash(ctx, 182, 198, 46, 'rgba(255, 166, 94, 0.42)');
      ctx.fillStyle = '#d98c4a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(154, 218);
      ctx.quadraticCurveTo(160, 174, 182, 168);
      ctx.quadraticCurveTo(204, 174, 210, 218);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe0ab';
      ctx.beginPath();
      ctx.arc(182, 216, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'courier') {
      // MINA — Tiny winged-silk wanderer clutching glowing ceramic seed-parcel
      for (const side of [-1, 1]) {
        ctx.fillStyle = 'rgba(242, 234, 214, 0.88)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(120 + side * 24, 152);
        ctx.bezierCurveTo(
          120 + side * 98,
          76,
          120 + side * 120,
          144,
          120 + side * 86,
          192
        );
        ctx.quadraticCurveTo(120 + side * 46, 206, 120 + side * 24, 180);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#38626e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(56, 244);
      ctx.quadraticCurveTo(68, 158, 120, 150);
      ctx.quadraticCurveTo(172, 158, 184, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Moth antenna curls
      ctx.strokeStyle = '#efe2c6';
      ctx.lineWidth = 6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(120 + side * 22, 66);
        ctx.quadraticCurveTo(120 + side * 56, 28, 120 + side * 44, 18);
        ctx.stroke();
      }

      ctx.fillStyle = '#4e7d87';
      ctx.beginPath();
      ctx.arc(120, 108, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e1c28';
      ctx.beginPath();
      ctx.ellipse(120, 114, 34, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#aefae6';
      ctx.beginPath();
      ctx.arc(106, 114, 9, 0, Math.PI * 2);
      ctx.arc(134, 114, 9, 0, Math.PI * 2);
      ctx.fill();

      // Ceramic glowing seed-parcel + sprouting leaf
      drawSoftWash(ctx, 120, 206, 48, 'rgba(176, 245, 212, 0.35)');
      ctx.fillStyle = '#f2e6cf';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(84, 184, 72, 48, 16);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d15a4a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(120, 184);
      ctx.lineTo(120, 232);
      ctx.stroke();
      ctx.fillStyle = '#7de8b2';
      ctx.beginPath();
      ctx.ellipse(134, 174, 18, 8, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // THE PALE CHOIR — Serene antlered alabaster figure & orbiting pearl halos
      ctx.strokeStyle = 'rgba(232, 206, 134, 0.78)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(120, 96, 86, 30, 0.14, 0, Math.PI * 2);
      ctx.stroke();
      for (const [px, py] of [
        [44, 86],
        [196, 106],
        [120, 66],
      ]) {
        ctx.fillStyle = '#fff9e6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Translucent indigo silks
      ctx.fillStyle = '#313966';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(32, 244);
      ctx.quadraticCurveTo(60, 148, 120, 142);
      ctx.quadraticCurveTo(180, 148, 208, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f4eee0';
      ctx.beginPath();
      ctx.moveTo(94, 146);
      ctx.lineTo(146, 146);
      ctx.lineTo(156, 244);
      ctx.lineTo(84, 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Branched alabaster antlers
      ctx.strokeStyle = INK;
      ctx.lineWidth = 11;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(120 + side * 20, 66);
        ctx.bezierCurveTo(120 + side * 52, 34, 120 + side * 78, 30, 120 + side * 86, 14);
        ctx.moveTo(120 + side * 56, 36);
        ctx.lineTo(120 + side * 58, 14);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f5eee0';
      ctx.lineWidth = 5.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(120 + side * 20, 66);
        ctx.bezierCurveTo(120 + side * 52, 34, 120 + side * 78, 30, 120 + side * 86, 14);
        ctx.moveTo(120 + side * 56, 36);
        ctx.lineTo(120 + side * 58, 14);
        ctx.stroke();
      }

      // Teardrop alabaster mask
      ctx.fillStyle = '#faf5ea';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(120, 152);
      ctx.bezierCurveTo(76, 134, 74, 70, 120, 44);
      ctx.bezierCurveTo(166, 70, 164, 134, 120, 152);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(23, 20, 31, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(120, 62);
      ctx.lineTo(120, 130);
      ctx.stroke();
      ctx.strokeStyle = '#242a42';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(100, 102, 10, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(140, 102, 10, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Antique hammered bronze coin with star-cutout.
   */
  drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, seed: number) {
    const bob = Math.sin(time * 2.9 + seed) * 2.2;
    const spin = Math.cos(time * 2.7 + seed * 1.7);
    const rx = Math.max(2.1, Math.abs(spin) * 7.4);

    ctx.save();
    ctx.translate(x, y + bob);
    drawSoftWash(ctx, 0, 0, 12, 'rgba(240, 196, 104, 0.19)');

    ctx.fillStyle = '#8b612a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(spin >= 0 ? -1.0 : 1.0, 0, rx, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e5b85c';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (rx > 3.5) {
      ctx.fillStyle = '#201a1e';
      drawDiamond(ctx, 0, 0, rx * 0.34, 2.8);
      ctx.fill();
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(-rx * 0.42, -4.8, Math.max(1.0, rx * 0.24), 1.8);
    }

    ctx.restore();
  }

  /**
   * Shimmering Memory Shard (frosted crystalline ivory-amber petal sliver + orbital ring).
   */
  drawRelic(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
    const bob = Math.sin(time * 2.3) * 2.8;
    ctx.save();
    ctx.translate(x, y + bob);
    drawSoftWash(ctx, 0, 0, 18, 'rgba(248, 212, 134, 0.24)');

    ctx.save();
    ctx.rotate(time * 0.72);
    ctx.strokeStyle = '#e0bd72';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.6, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff7db';
    ctx.beginPath();
    ctx.arc(12.6, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#f2be6b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.35;
    drawDiamond(ctx, 0, 0, 5.4, 9.4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff4cf';
    ctx.beginPath();
    ctx.moveTo(0, -8.2);
    ctx.lineTo(3.8, -0.5);
    ctx.lineTo(0, 1.8);
    ctx.lineTo(-3.8, -0.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * Radiant Memory Core (Tide, Lunar, Zenith) nestled in delicate brass armillary rings.
   */
  drawCore(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    coreId: 'tide' | 'lunar' | 'zenith',
    time: number
  ) {
    const pal =
      coreId === 'tide'
        ? { glow: 'rgba(116, 232, 210, 0.28)', mid: '#63d6c4', hi: '#ebfffb' }
        : coreId === 'lunar'
        ? { glow: 'rgba(196, 182, 255, 0.28)', mid: '#afa0f5', hi: '#f6f2ff' }
        : { glow: 'rgba(248, 220, 124, 0.30)', mid: '#f2cf72', hi: '#fffbe6' };

    const bob = Math.sin(time * 2.1) * 2.6;
    ctx.save();
    ctx.translate(x, y + bob);
    drawSoftWash(ctx, 0, 0, 22 + Math.sin(time * 3.1) * 1.6, pal.glow);

    ctx.save();
    ctx.rotate(time * 0.78);
    ctx.strokeStyle = '#d8b774';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.8, 6.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * 1.15 + Math.PI / 3);
    ctx.strokeStyle = '#f2dca2';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.0, 5.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = pal.mid;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.hi;
    ctx.beginPath();
    ctx.arc(-2.1, -2.1, 3.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Sculpted alabaster-and-brass Apex Heart Core cradle.
   */
  drawPedestal(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    coreId: 'tide' | 'lunar' | 'zenith',
    placed: boolean,
    time: number
  ) {
    const accent =
      coreId === 'tide' ? '#70e0cc' : coreId === 'lunar' ? '#bdb0ff' : '#f5d87a';

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = '#ddd4c2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12.5, 16);
    ctx.lineTo(-9.0, 6);
    ctx.lineTo(9.0, 6);
    ctx.lineTo(12.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#cfa754';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -1, 10.5, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.fillStyle = placed ? accent : '#3a3444';
    drawDiamond(ctx, 0, 10.8, 2.5, 2.5);
    ctx.fill();

    if (placed) {
      this.drawCore(ctx, 0, -6, coreId, time);
    } else {
      const p = 0.4 + 0.38 * Math.sin(time * 2.8);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = p;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, -5, 7.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  /**
   * Legacy lantern alias cleanly routed through the unified Waystone blossom spire.
   */
  drawLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    lit: boolean,
    time: number,
    _seed: number
  ) {
    drawWaystone(ctx, x, y, time, lit);
  }

  /**
   * Legacy moongate alias cleanly routed through the unified Waystone blossom spire.
   */
  drawMoongate(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    unlocked: boolean,
    time: number
  ) {
    drawWaystone(ctx, x, y, time, unlocked);
  }

  /**
   * Crisp inked bronze celestial blade-wheel.
   */
  drawSaw(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
    ctx.save();
    ctx.translate(x, y);
    drawSoftWash(ctx, 0, 0, 19, 'rgba(232, 92, 76, 0.16)');

    ctx.save();
    ctx.rotate(time * 6.8);
    ctx.fillStyle = '#d9dfe6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = a0 + 0.24;
      const a1 = a0 + Math.PI / teeth;
      const rx = Math.cos(a0) * 10.5;
      const ry = Math.sin(a0) * 10.5;
      const tx = Math.cos(aTip) * 16.0;
      const ty = Math.sin(aTip) * 16.0;
      const ix = Math.cos(a1) * 10.5;
      const iy = Math.sin(a1) * 10.5;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
      ctx.lineTo(tx, ty);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9e743c';
    ctx.beginPath();
    ctx.arc(0, 0, 9.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#241c24';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 5.6, Math.sin(a) * 5.6, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = '#e8614d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    drawDiamond(ctx, 0, 0, 3.5, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(-0.8, -0.8, 1.6, 1.6);

    ctx.restore();
  }

  /**
   * Crisp inked retractable porcelain-steel blades.
   */
  drawRetractTrap(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: Dir,
    state: HazardState,
    extension: number,
    time: number
  ) {
    const ext = clamp01(extension);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sideAngle(side));

    if (ext > 0.04) {
      const h = ext * 22;
      for (const sx of [-9, 0, 9]) {
        ctx.fillStyle = state === 'active' ? '#edeef2' : '#a4aab8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sx - 4.0, 14);
        ctx.lineTo(sx, 14 - h);
        ctx.lineTo(sx + 4.0, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.moveTo(sx - 1.1, 13);
        ctx.lineTo(sx, 14 - h + 1.5);
        ctx.lineTo(sx, 13);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = '#2c2633';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.fillRect(-15, 11, 30, 5);
    ctx.strokeRect(-15, 11, 30, 5);

    if (state === 'warn') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 24);
      ctx.fillStyle = `rgba(240, 104, 82, ${0.5 + pulse * 0.45})`;
      ctx.fillRect(-13, 12.2, 26, 2.2);
    } else if (state === 'active') {
      ctx.fillStyle = '#ee6d54';
      ctx.fillRect(-13, 12.2, 26, 2.0);
    } else {
      ctx.fillStyle = '#534c5e';
      ctx.fillRect(-12, 12.8, 24, 1.2);
    }

    ctx.restore();
  }

  /**
   * Warm brass-rune proximity lance trap.
   */
  drawPressureTrap(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: Dir,
    state: HazardState,
    extension: number,
    time: number
  ) {
    const ext = clamp01(extension);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sideAngle(side));

    if (ext > 0.04) {
      const h = ext * 24;
      for (const sx of [-8, 0, 8]) {
        ctx.fillStyle = '#ddd0b6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.fillRect(sx - 1.8, 12 - h + 6, 3.6, Math.max(0, h - 6));
        ctx.strokeRect(sx - 1.8, 12 - h + 6, 3.6, Math.max(0, h - 6));

        ctx.fillStyle = state === 'active' ? '#f7d078' : '#b89454';
        ctx.beginPath();
        ctx.moveTo(sx - 3.6, 12 - h + 8);
        ctx.lineTo(sx, 12 - h);
        ctx.lineTo(sx + 3.6, 12 - h + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#3b2d26';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.fillRect(-15, 10, 30, 6);
    ctx.strokeRect(-15, 10, 30, 6);

    const glow =
      state === 'warn'
        ? 0.6 + 0.4 * Math.sin(time * 24)
        : state === 'active'
        ? 1
        : 0.35;
    ctx.fillStyle = `rgba(247, 178, 86, ${glow})`;
    for (const rx of [-9, 0, 9]) {
      drawDiamond(ctx, rx, 13, 2.7, 1.8);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Carved brass laser emitter pair with warning dash sightline & crisp beam.
   */
  drawLaserEmitter(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    endX: number,
    endY: number,
    state: HazardState,
    intensity: number,
    time: number
  ) {
    const dx = endX - x;
    const dy = endY - y;
    const ang = Math.atan2(dy, dx);
    const power = clamp01(intensity);

    ctx.save();
    if (state === 'warn') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 22);
      ctx.strokeStyle = `rgba(240, 104, 82, ${0.42 + pulse * 0.45})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -time * 38;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (state === 'active' || power > 0.08) {
      const w = Math.max(1.5, 4.0 + power * 6.5 + Math.sin(time * 40) * 1.1);
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(235, 92, 72, ${0.28 * Math.max(power, 0.5)})`;
      ctx.lineWidth = w * 2.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.strokeStyle = '#ee7156';
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.strokeStyle = '#fffce8';
      ctx.lineWidth = Math.max(1.4, w * 0.42);
      ctx.stroke();
    }

    const drawNode = (nx: number, ny: number, rot: number) => {
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(rot);
      ctx.fillStyle = '#a88145';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.roundRect(-7, -8, 13, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle =
        state === 'active' ? '#fffbe6' : state === 'warn' ? '#ff9860' : '#3e2928';
      ctx.beginPath();
      ctx.ellipse(5, 0, 2.4, 5.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawNode(x, y, ang);
    drawNode(endX, endY, ang + Math.PI);
    ctx.restore();
  }

  /**
   * Carved organic stone guardian eye turret (dilates amber before speaking).
   */
  drawSentry(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: Dir,
    state: HazardState,
    time: number
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sideAngle(side));

    ctx.fillStyle = '#4e4859';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-11, 11);
    ctx.bezierCurveTo(-13, -4, -9, -12, 0, -13);
    ctx.bezierCurveTo(9, -12, 13, -4, 11, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#d8b774';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#17141f';
    ctx.beginPath();
    ctx.arc(0, -1.5, 5.4, 0, Math.PI * 2);
    ctx.fill();

    const dil = state === 'warn' ? 4.2 + Math.sin(time * 24) * 0.5 : state === 'active' ? 4.6 : 2.3;
    ctx.fillStyle = state === 'warn' ? '#ffaa54' : state === 'active' ? '#fff4be' : '#c96f4d';
    ctx.beginPath();
    ctx.arc(0, -2.1, dil, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffef0';
    ctx.beginPath();
    ctx.arc(0, -3.0, Math.max(1.0, dil * 0.34), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Tapered glowing amber-vermilion bolt projectile.
   */
  drawProjectile(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    vx: number,
    vy: number,
    time: number
  ) {
    const ang = Math.atan2(vy, vx);
    const pulse = 0.88 + 0.12 * Math.sin(time * 28);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(240, 116, 72, 0.38)';
    ctx.beginPath();
    ctx.moveTo(4, -4.2);
    ctx.lineTo(-14, 0);
    ctx.lineTo(4, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f07852';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.15;
    drawDiamond(ctx, 0, 0, 6.8, 4.2 * pulse);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff6c4';
    ctx.beginPath();
    ctx.arc(1.2, 0, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Hollow porcelain-and-cyan Echo Moth Seeker.
   */
  drawWisp(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, time: number) {
    const flutter = Math.sin(time * (active ? 10 : 4.2)) * 0.2;
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 3.1) * 2.0);

    // Ghostly silk moth wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.2 + flutter));
      ctx.fillStyle = active
        ? 'rgba(125, 247, 255, 0.34)'
        : 'rgba(130, 162, 188, 0.20)';
      ctx.strokeStyle = active ? '#8cf8ff' : '#657a8f';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 12, -9, side * 13, 3);
      ctx.quadraticCurveTo(side * 6, 8, 0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(time * (active ? 2.4 : 0.8));
    ctx.strokeStyle = active ? TENDRIL_CYAN : '#63798c';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10.6, start, start + 1.25);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#171a29';
    ctx.strokeStyle = active ? '#b8fcff' : '#697b8f';
    ctx.lineWidth = 1.45;
    drawDiamond(ctx, 0, 0, 6.2, 8.2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? TENDRIL_CYAN : '#4d6f80';
    ctx.beginPath();
    ctx.ellipse(0, 0, active ? 3.4 : 2.4, active ? 2.2 : 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (active) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.8, -0.8, 1.6, 1.6);
    }

    ctx.restore();
  }

  /**
   * Ornate antique brass key with astrolabe bow.
   */
  drawKey(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
    const bob = Math.sin(time * 2.9) * 2.4;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(-0.32 + Math.sin(time * 1.6) * 0.08);
    drawSoftWash(ctx, 0, 0, 14, 'rgba(248, 222, 134, 0.24)');

    ctx.fillStyle = '#e3be68';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.fillRect(-1.5, -2, 3.0, 13);
    ctx.strokeRect(-1.5, -2, 3.0, 13);
    ctx.fillRect(1.5, 5.5, 4.2, 2.0);
    ctx.strokeRect(1.5, 5.5, 4.2, 2.0);
    ctx.fillRect(1.5, 9, 2.8, 2.0);
    ctx.strokeRect(1.5, 9, 2.8, 2.0);

    ctx.fillStyle = '#f2d685';
    ctx.beginPath();
    ctx.arc(0, -6.5, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#201a20';
    drawDiamond(ctx, 0, -6.5, 2.2, 2.2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Mid-Air Turn Dais — sculpted stone pedestal cradling a luminous cyan tendril gyroscope.
   */
  drawShrineTurn(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    claimed: boolean,
    time: number
  ) {
    ctx.save();
    ctx.translate(x, y);

    ctx.translate(0, Math.sin(time * 2.5) * 1.5);
    if (!claimed) {
      drawSoftWash(ctx, 0, 0, 20, 'rgba(125, 247, 255, 0.28)');
    }

    ctx.save();
    ctx.rotate(time * (claimed ? 0.5 : 1.4));
    ctx.strokeStyle = claimed ? '#8f8470' : '#f0d07a';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.0, 5.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * (claimed ? 0.4 : 1.1) + Math.PI / 2);
    ctx.strokeStyle = claimed ? '#587885' : TENDRIL_CYAN;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11.4, 4.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = claimed ? '#54808f' : TENDRIL_CYAN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.35;
    drawDiamond(ctx, 0, 0, 5.8, 8.6);
    ctx.fill();
    ctx.stroke();
    if (!claimed) {
      ctx.fillStyle = '#eaffff';
      drawDiamond(ctx, -0.8, -1.5, 2.0, 3.2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Non-axis paired portal Rune sigil ('red' vermilion lacquer / 'jade' seafoam blossom).
   */
  drawRune(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: 'red' | 'jade',
    time: number
  ) {
    const main = color === 'red' ? '#e87862' : '#6ee0be';
    const hi = color === 'red' ? '#ffe6c2' : '#e6fff7';
    const aura =
      color === 'red' ? 'rgba(232, 120, 98, 0.24)' : 'rgba(110, 224, 190, 0.24)';

    ctx.save();
    ctx.translate(x, y);
    drawSoftWash(ctx, 0, 0, 16 + Math.sin(time * 3.1) * 1.4, aura);

    ctx.save();
    ctx.rotate(time * 0.9);
    ctx.strokeStyle = main;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 12.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawDiamond(ctx, 0, 0, 10.6, 10.6);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * 1.45);
    ctx.fillStyle = main;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    drawDiamond(ctx, 0, 0, 5.8, 5.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hi;
    drawDiamond(ctx, 0, 0, 2.4, 2.4);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Delicate inked-and-watercolor overgrown tree/flora tailored per biome.
   */
  drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, biome: BiomeId, time: number) {
    const sway = Math.sin(time * 1.35 + x * 0.05) * 1.8;
    const style: Record<
      BiomeId,
      { trunk: string; leafDark: string; leafMid: string; leafLight: string }
    > = {
      gate: { trunk: '#4e3c30', leafDark: '#576b4c', leafMid: '#829c6a', leafLight: '#cbd8a4' },
      vermilion: {
        trunk: '#3a2224',
        leafDark: '#822b2d',
        leafMid: '#c45249',
        leafLight: '#f0b296',
      },
      jade: { trunk: '#2b403c', leafDark: '#26615a', leafMid: '#4f9e8d', leafLight: '#a6e6d4' },
      foundry: {
        trunk: '#402c25',
        leafDark: '#7a412a',
        leafMid: '#c47b45',
        leafLight: '#f5cb8a',
      },
      archive: {
        trunk: '#38314d',
        leafDark: '#524b7d',
        leafMid: '#8e86bf',
        leafLight: '#dcd6ff',
      },
      observatory: {
        trunk: '#21344a',
        leafDark: '#225070',
        leafMid: '#4893b8',
        leafLight: '#a8ebff',
      },
      fracture: {
        trunk: '#221a2e',
        leafDark: '#522e66',
        leafMid: '#9957bf',
        leafLight: '#e3b2ff',
      },
      vault: { trunk: '#736752', leafDark: '#998761', leafMid: '#d4c38e', leafLight: '#fff4cf' },
    };
    const st = style[biome];

    ctx.save();
    ctx.translate(x, y + 16);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4, -14, sway * 0.5, -28);
    ctx.stroke();

    ctx.strokeStyle = st.trunk;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-1, -18);
    ctx.lineTo(10 + sway * 0.6, -24);
    ctx.stroke();

    const drawCloud = (cx: number, cy: number, rx: number, ry: number) => {
      ctx.fillStyle = st.leafDark;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1.4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.leafMid;
      ctx.beginPath();
      ctx.ellipse(cx - 1, cy - 0.5, rx * 0.86, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = st.leafLight;
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.25, cy - ry * 0.26, rx * 0.4, ry * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    if (biome === 'jade') {
      drawCloud(sway, -29, 13, 6.2);
      ctx.strokeStyle = st.leafMid;
      ctx.lineWidth = 1.4;
      for (const fx of [-9, -4, 1, 6, 10]) {
        ctx.beginPath();
        ctx.moveTo(fx + sway, -27);
        ctx.quadraticCurveTo(fx + sway * 1.4, -18, fx + sway * 1.8, -11);
        ctx.stroke();
      }
    } else {
      drawCloud(-8 + sway * 0.7, -25, 10, 5.4);
      drawCloud(10 + sway * 0.8, -24, 9.2, 5.0);
      drawCloud(sway, -33, 12.2, 6.0);
    }

    ctx.restore();
  }
}

// Cached cotton-rag paper grain texture for the title vista
let cachedTitlePaper: HTMLCanvasElement | null = null;
function getTitlePaperCanvas(): HTMLCanvasElement {
  if (cachedTitlePaper) return cachedTitlePaper;
  const [c, ctx] = mkCanvas(192, 192);
  ctx.clearRect(0, 0, 192, 192);
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * 192;
    const y = rnd() * 192;
    const bright = rnd() > 0.5;
    ctx.fillStyle = bright
      ? `rgba(248, 240, 222, ${0.03 + rnd() * 0.05})`
      : `rgba(23, 20, 31, ${0.03 + rnd() * 0.045})`;
    ctx.fillRect(x, y, rnd() > 0.85 ? 2 : 1, 1);
  }
  ctx.strokeStyle = 'rgba(244, 234, 214, 0.04)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 64; i++) {
    const x = rnd() * 192;
    const y = rnd() * 192;
    const a = rnd() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (4 + rnd() * 8), y + Math.sin(a) * (4 + rnd() * 8));
    ctx.stroke();
  }
  cachedTitlePaper = c;
  return c;
}

const titleFrames = new WeakMap<HTMLCanvasElement, number>();
const stillTitle = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

/**
 * Full-bleed animated celestial Vessel title vista.
 * Watercolor sky washes, giant faint astrolabe rings in the mist, towering overgrown
 * observatory arch with diagonal cross-hatching, swaying vines & pale coral, softly
 * drifting dust motes, awakened golden-pearl Waystone, VESP with 6 living tendrils,
 * and subtle cotton-rag paper grain.
 */
export function drawTitleBackdrop(canvas: HTMLCanvasElement, time: number) {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  if (w <= 0 || h <= 0) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2800000 / (w * h)));
  const resized = canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr);
  const previous = titleFrames.get(canvas);
  if (stillTitle?.matches) time = 0;
  if (!resized && previous !== undefined && time >= previous && time - previous < 1 / 32) return;
  titleFrames.set(canvas, time);

  if (resized) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);

  // 1. Matte watercolor twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#141726');
  sky.addColorStop(0.36, '#272942');
  sky.addColorStop(0.68, '#53404c');
  sky.addColorStop(1, '#9f7b65');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft overlapping watercolor pigment-bleed washes
  drawSoftWash(ctx, w * 0.66, h * 0.56, Math.max(w, h) * 0.34, 'rgba(244, 206, 152, 0.16)', 1.25, 0.9);
  drawSoftWash(ctx, w * 0.24, h * 0.28, Math.max(w, h) * 0.28, 'rgba(130, 158, 176, 0.13)', 1.3, 0.85, -0.2);
  drawSoftWash(ctx, w * 0.78, h * 0.18, Math.max(w, h) * 0.24, 'rgba(118, 92, 146, 0.14)', 1.1, 0.9);
  drawSoftWash(ctx, w * 0.38, h * 0.74, Math.max(w, h) * 0.28, 'rgba(104, 134, 118, 0.11)', 1.4, 0.7);

  // Distant atmospheric stars
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197.3 + 41) % 1000) * 0.001 * w;
    const sy = ((i * 89.7 + 23) % 1000) * 0.001 * h * 0.68;
    const tw = 0.4 + 0.6 * Math.sin(time * 1.4 + i * 1.7);
    ctx.globalAlpha = 0.18 + tw * 0.45;
    ctx.fillStyle = i % 3 === 0 ? '#a8f2ff' : '#f8e6bd';
    const sz = i % 7 === 0 ? 2.4 : 1.4;
    drawDiamond(ctx, sx, sy, sz, sz);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2. Giant faint celestial astrolabe rings emerging from mist
  const cx = w * 0.69;
  const cy = h * 0.45;
  const r = Math.min(w, h) * 0.34;
  drawSoftWash(ctx, cx, cy, r * 1.25, 'rgba(248, 224, 168, 0.11)');

  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = 'rgba(232, 206, 146, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Delicate astrolabe degree ticks
  ctx.strokeStyle = 'rgba(244, 224, 178, 0.22)';
  ctx.lineWidth = 1.0;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + time * 0.025;
    const inR = i % 3 === 0 ? r - 11 : r - 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inR, Math.sin(a) * inR);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  ctx.save();
  ctx.rotate(time * 0.065);
  ctx.strokeStyle = 'rgba(242, 212, 138, 0.25)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.88, r * 0.34, 0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(-time * 0.08);
  ctx.strokeStyle = 'rgba(130, 232, 245, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.68, r * 0.26, -0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Softly drifting orbital pearl
  const opA = time * 0.22 + 0.8;
  ctx.fillStyle = '#fff5d6';
  ctx.beginPath();
  ctx.arc(Math.cos(opA) * r, Math.sin(opA) * r, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Towering far vessel spire silhouette
  ctx.fillStyle = 'rgba(28, 25, 42, 0.42)';
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h);
  ctx.lineTo(w * 0.18, h * 0.52);
  ctx.lineTo(w * 0.22, h * 0.36);
  ctx.lineTo(w * 0.26, h * 0.52);
  ctx.lineTo(w * 0.38, h * 0.68);
  ctx.lineTo(w * 0.54, h * 0.62);
  ctx.lineTo(w * 0.62, h * 0.44);
  ctx.lineTo(w * 0.65, h * 0.72);
  ctx.lineTo(w, h * 0.76);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 4. Towering foreground overgrown observatory arch with diagonal cross-hatching
  ctx.save();
  const traceArch = () => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.89, h);
    ctx.lineTo(w * 0.88, h * 0.32);
    ctx.bezierCurveTo(w * 0.84, h * 0.1, w * 0.62, h * 0.05, w * 0.42, h * 0.14);
    ctx.bezierCurveTo(w * 0.22, h * 0.22, w * 0.09, h * 0.38, w * 0.06, h * 0.72);
    ctx.lineTo(w * 0.05, h);
    ctx.closePath();
  };
  traceArch();
  ctx.fillStyle = '#201b29';
  ctx.fill();
  ctx.clip();
  // Diagonal European bande-dessinée cross-hatching inside the observatory stone
  drawCrossHatch(ctx, 0, 0, w, h, 10, 'rgba(244, 224, 188, 0.055)', 1.0, false);
  drawCrossHatch(ctx, 0, h * 0.45, w, h * 0.55, 13, 'rgba(12, 10, 18, 0.42)', 1.2, true);
  ctx.restore();

  // Crisp ligne-claire inner arch ink rim + warm amber bounce highlight
  ctx.strokeStyle = 'rgba(232, 200, 142, 0.28)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h * 0.72);
  ctx.bezierCurveTo(w * 0.09, h * 0.38, w * 0.22, h * 0.22, w * 0.42, h * 0.14);
  ctx.bezierCurveTo(w * 0.62, h * 0.05, w * 0.84, h * 0.1, w * 0.88, h * 0.32);
  ctx.stroke();

  // 5. Overgrown hanging botanical vines & pale coral blooms swaying gently
  const vines = [
    { x: w * 0.48, y: h * 0.11, len: h * 0.22, phase: 0.2 },
    { x: w * 0.52, y: h * 0.10, len: h * 0.15, phase: 1.4 },
    { x: w * 0.75, y: h * 0.14, len: h * 0.24, phase: 2.3 },
    { x: w * 0.82, y: h * 0.18, len: h * 0.19, phase: 0.9 },
    { x: w * 0.17, y: h * 0.28, len: h * 0.18, phase: 1.9 },
  ];
  for (const v of vines) {
    const sw = Math.sin(time * 0.95 + v.phase) * 9;
    ctx.strokeStyle = '#384c3e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y);
    ctx.quadraticCurveTo(v.x + sw * 0.45, v.y + v.len * 0.52, v.x + sw, v.y + v.len);
    ctx.stroke();
    // Delicate hanging leaves & coral flecks
    for (let k = 1; k <= 5; k++) {
      const t = k / 5.4;
      const lx = v.x + sw * t * t;
      const ly = v.y + v.len * t;
      ctx.fillStyle = k === 5 ? '#d9a496' : k % 2 === 0 ? '#78966e' : '#587559';
      ctx.beginPath();
      ctx.ellipse(lx + (k % 2 === 0 ? 4 : -4), ly, 4.2, 2.0, k % 2 === 0 ? 0.5 : -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Elevated carved stone ledge holding awakened Waystone & VESP
  const lx = w * 0.69;
  const ly = h * 0.75;
  const ledgeW = Math.min(280, Math.max(180, w * 0.28));

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lx - ledgeW * 0.52, ly);
  ctx.lineTo(lx + ledgeW * 0.52, ly);
  ctx.lineTo(lx + ledgeW * 0.46, ly + 26);
  ctx.lineTo(lx + ledgeW * 0.22, ly + 42);
  ctx.lineTo(lx - ledgeW * 0.34, ly + 36);
  ctx.lineTo(lx - ledgeW * 0.5, ly + 20);
  ctx.closePath();
  ctx.fillStyle = '#332c38';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Warm rim highlight & cross-hatch shadow under ledge
  ctx.save();
  ctx.clip();
  drawCrossHatch(ctx, lx - ledgeW * 0.52, ly + 8, ledgeW * 1.05, 36, 7, 'rgba(18, 14, 24, 0.48)', 1.0);
  ctx.restore();
  ctx.strokeStyle = '#e0c692';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(lx - ledgeW * 0.5, ly + 1);
  ctx.lineTo(lx + ledgeW * 0.5, ly + 1);
  ctx.stroke();

  // Pale coral sprig on left edge of ledge
  const coralX = lx - ledgeW * 0.38;
  ctx.strokeStyle = '#dca296';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(coralX, ly);
  ctx.quadraticCurveTo(coralX - 4, ly - 10, coralX - 10, ly - 15);
  ctx.moveTo(coralX, ly);
  ctx.quadraticCurveTo(coralX + 2, ly - 12, coralX + 6, ly - 18);
  ctx.stroke();
  ctx.restore();

  // Awakened golden-pearl Waystone glowing warmly beside VESP
  ctx.save();
  ctx.translate(lx + ledgeW * 0.22, ly - 24);
  ctx.scale(1.5, 1.5);
  drawWaystone(ctx, 0, 0, time, true, BIOME_PALETTES.gate);
  ctx.restore();

  // VESP standing quietly on the stone ledge with 6 softly drifting tendrils
  drawPlayer(ctx, {
    x: lx - ledgeW * 0.12,
    y: ly - 11 * 56 / 32,
    size: 56,
    attach: 'down',
    dashDir: null,
    facingRight: true,
    midAirReady: true,
    hasMidAirTurn: true,
    animState: 'idle_floor',
    animTimer: 0,
    time,
  });

  // 7. Softly drifting zero-G dust motes
  for (let i = 0; i < 36; i++) {
    const mx = (((i * 151.7 + time * (4 + (i % 4) * 2)) % (w + 40)) + w + 40) % (w + 40) - 20;
    const my = ((i * 73.1 + Math.sin(time * 0.7 + i) * 18) % h + h) % h;
    ctx.globalAlpha = 0.18 + 0.35 * Math.sin(time * 1.6 + i * 2.1);
    ctx.fillStyle = i % 3 === 0 ? '#a8f2ff' : '#f7e4b6';
    const rM = i % 5 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.arc(mx, my, rM, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 8. Subtle cotton-rag paper grain texture
  const paper = getTitlePaperCanvas();
  const pat = ctx.createPattern(paper, 'repeat');
  if (pat) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

// Legacy alias redirecting cleanly to the full-bleed Vessel vista.
export function drawTitleKeyArt(canvas: HTMLCanvasElement, time: number) {
  drawTitleBackdrop(canvas, time);
}
