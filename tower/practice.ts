import { animate, utils } from 'animejs';
import { ROOM_MAP, START_ROOM_ID } from './game/world';
import {
  DIR_VEC,
  PHYSICS,
  type Dir,
  type PlayerAnimState,
  type ScarfNode,
  type TendrilStrand,
} from './game/types';
import type { GameEngine } from './game/engine';
import { type SpriteAtlas } from './game/sprites';
import { TilesetAtlas } from './game/tileset';

interface PracticeCoin {
  x: number;
  y: number;
  collected: boolean;
}

interface PracticeTile {
  x: number;
  y: number;
  s: number;
  kind: 'solid' | 'trim' | 'crate';
  mask: number;
  variant: number;
}

interface BurstDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

interface PulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

/**
 * Renders the full-bleed animated celestial Vessel vista backdrop + runs the
 * miniature framed live tendril-physics practice chamber featuring VESP with
 * 6 procedural Verlet/IK luminous hair-tendrils, crisp ligne-claire stone walls,
 * and shimmering coin arcs.
 */
export function setupPractice(engine: GameEngine, atlas: SpriteAtlas): () => void {

  const canvas = document.querySelector<HTMLCanvasElement>('#training');
  const demo = document.getElementById('demo');
  if (!canvas || !demo) return () => {};

  const ctx = canvas.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tileset = new TilesetAtlas();
  tileset.beginRoom('gate');

  const keyMap: Record<string, Dir> = { w: 'up', a: 'left', s: 'down', d: 'right' };
  const buttons = {} as Record<Dir, HTMLButtonElement>;

  let w = 480;
  let h = 240;
  const wallPad = 9;
  let pass: HTMLCanvasElement;
  const score=document.createElement('output');
  score.className='practice-score';
  score.textContent='0 / 10';
  const label=document.createElement('div');
  label.className='practice-label';
  label.textContent='Mini Practice  ·  Controls';
  label.append(score);
  canvas.parentElement!.before(label);
  const hintEl = document.getElementById('hint');
  const metaEl = canvas.closest('.practice-vignette')?.querySelector<HTMLElement>('.practice-meta') ?? null;
  const defaultHint = hintEl?.textContent || 'Warm up here. Dash for all 10 coins, then enter SLIPVAULT.';
  const half = PHYSICS.PLAYER_HALF;

  let x = 0;
  let y = 0;
  let attach: Dir = 'down';
  let dashDir: Dir | null = null;
  let dashSpeed: number = PHYSICS.DASH_SPEED;
  let midAirReady = true;
  let facingRight = true;
  let squashX = 1;
  let squashY = 1;
  let turnFlash = 0;
  let coins: PracticeCoin[] = [];
  let tiles: PracticeTile[] = [];
  let tendrils: TendrilStrand[] = [];
  let dots: BurstDot[] = [];
  let rings: PulseRing[] = [];
  let motes: DustMote[] = [];
  let resetTimer: number | null = null;
  let ctaTimer: number | null = null;
  let readyTriggered = false;

  let acc = 0;
  let last = performance.now();
  let raf = 0;
  let disposed = false;

  // Build subtle ambient dust motes for the miniature chamber
  function initMotes() {
    motes = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.9 + (i % 3) * 0.65,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 4,
      alpha: 0.18 + Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function makeTendrils(px: number, py: number): TendrilStrand[] {
    const count = PHYSICS.TENDRIL_COUNT;
    const nodesPer = PHYSICS.TENDRIL_NODES;
    const tints = ['#7df7ff', '#d9faff', '#f4ecdc', '#7df7ff', '#bceeff', '#e6d8b5'];
    return Array.from({ length: count }, (_, idx) => {
      const spread = (idx / (count - 1) - 0.5) * 2;
      const nodes: ScarfNode[] = Array.from({ length: nodesPer }, (_, ni) => ({
        x: px + spread * ni * 3.2,
        y: py - ni * 2.2,
        ox: px + spread * ni * 3.2,
        oy: py - ni * 2.2,
      }));
      return {
        nodes,
        gripX: px,
        gripY: py,
        gripping: false,
        lengthScale: 0.86 + (idx % 3) * 0.14,
        width: idx === 1 || idx === 4 ? 2.6 : 2.1,
        tint: tints[idx % tints.length],
        phase: idx * 1.15,
      };
    });
  }

  function spawnBurst(bx: number, by: number, color: string, count: number) {
    if (reduced.matches) return;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 40 + Math.random() * 105;
      dots.push({
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.36,
        maxLife: 0.36,
        color,
      });
    }
  }

  function spawnRing(rx: number, ry: number, maxR: number, color: string, dur = 0.56) {
    if (reduced.matches) return;
    rings.push({ x: rx, y: ry, r: 8, maxR, life: dur, maxLife: dur, color });
  }

  function ensureCtaSheen(btn: HTMLButtonElement) {
    if (!btn.querySelector('.cta-sheen')) {
      const s = document.createElement('i');
      s.className = 'cta-sheen';
      s.setAttribute('aria-hidden', 'true');
      btn.prepend(s);
    }
  }

  function triggerReadyCelebration(lastX: number, lastY: number) {
    // Beat 1: Arena ring + golden starburst inside the mini chamber
    spawnRing(lastX, lastY, Math.max(w, h) * 0.42, '#ffda75', 0.58);
    spawnRing(lastX, lastY, Math.max(w, h) * 0.24, '#fff5de', 0.42);
    spawnBurst(lastX, lastY, '#ffda75', 18);
    engine.audio.unlockSfx?.() ?? engine.audio.coin();

    score.textContent = 'READY ✓';
    score.classList.add('is-ready');
    metaEl?.classList.add('is-ready');
    if (hintEl) hintEl.textContent = 'Ready — press Begin run to enter SLIPVAULT →';

    // Beat 2: Choreographed handoff to Begin run / Continue CTA (160 ms overlap)
    const playBtn = document.getElementById('btn-play') as HTMLButtonElement | null;
    const contBtn = document.getElementById('btn-continue') as HTMLButtonElement | null;
    const targetBtn = contBtn && !contBtn.classList.contains('hidden') ? contBtn : playBtn;
    if (!targetBtn) return;

    ensureCtaSheen(targetBtn);
    if (ctaTimer !== null) window.clearTimeout(ctaTimer);
    ctaTimer = window.setTimeout(() => {
      ctaTimer = null;
      if (disposed || !engine.inTitle) return;
      // Retrigger sheen cleanly on repeat clears
      targetBtn.classList.remove('is-ready');
      void targetBtn.offsetWidth;
      targetBtn.classList.add('is-ready');
      readyTriggered = true;
      if (!reduced.matches) {
        utils.remove(targetBtn);
        animate(targetBtn, {
          scale: [1, 1.1, 0.97, 1.04, 1],
          duration: 720,
          ease: 'outBack',
        });
      }
    }, reduced.matches ? 0 : 150);
  }

  function clearReadyState() {
    readyTriggered = false;
    score.classList.remove('is-ready');
    metaEl?.classList.remove('is-ready');
    for (const id of ['btn-play', 'btn-continue']) {
      document.getElementById(id)?.classList.remove('is-ready');
    }
  }

  function resetArena() {
    if (!canvas!.clientWidth || !canvas!.clientHeight) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(240, canvas!.clientWidth);
    const ch = Math.max(140, canvas!.clientHeight);
    canvas!.width = Math.floor(cw * dpr);
    canvas!.height = Math.floor(ch * dpr);
    const zoom=Math.min(1.26,Math.max(1,ch/200));
    ctx.setTransform(dpr*zoom, 0, 0, dpr*zoom, 0, 0);
    w = cw/zoom;
    h = ch/zoom;
    const room=ROOM_MAP[START_ROOM_ID];
    pass=engine.renderer.paintPractice(room,w,h,dpr*zoom,wallPad);

    // Authentic miniature tileset slice from The Quiet Threshold (real collision!)
    const s = Math.round(Math.max(22, Math.min(28, h * 0.14)));
    const ledgeX = Math.round(w * 0.22);
    const ledgeY = Math.round(h * 0.34);
    const crateX = Math.round(w * 0.72);
    const crateY = Math.round(h * 0.50);
    tiles = [
      { x: ledgeX, y: ledgeY, s, kind: 'solid', mask: 2, variant: 0 },     // connected east
      { x: ledgeX + s, y: ledgeY, s, kind: 'solid', mask: 8, variant: 1 }, // connected west
      { x: crateX, y: crateY, s, kind: 'crate', mask: 0, variant: 0 },
      { x: w - wallPad - s, y: h - wallPad - s, s, kind: 'trim', mask: 0, variant: 0 },
    ];

    x = w * 0.5;
    y = h - wallPad - half;
    attach = 'down';
    dashDir = null;
    dashSpeed = PHYSICS.DASH_SPEED;
    midAirReady = true;
    squashX = 1;
    squashY = 1;
    turnFlash = 0;
    tendrils = makeTendrils(x, y);
    dots = [];
    rings = [];
    initMotes();

    // 10 coins placed cleanly along outer rim walls & mini-tile dash lanes
    const lx = wallPad + half + 6;
    const rx = w - lx;
    const ty = wallPad + half + 4;
    const by = h - wallPad - half - 2;
    const midY = (ty + by) * 0.5;
    const ledgeCx = ledgeX + s;
    const crateCx = crateX + s * 0.5;
    coins = [
      { x: lx, y: ty, collected: false },                          // top-left corner
      { x: w * 0.5, y: ty, collected: false },                     // top center
      { x: rx, y: ty, collected: false },                          // top-right corner
      { x: lx, y: midY + 4, collected: false },                    // left wall mid
      { x: w * 0.25, y: by, collected: false },                    // floor left
      { x: ledgeCx, y: ledgeY - half - 6, collected: false },      // above stone ledge
      { x: ledgeCx, y: ledgeY + s + half + 8, collected: false },  // below stone ledge
      { x: w * 0.5, y: midY - 6, collected: false },               // center mid-air turn lane
      { x: crateCx, y: crateY - half - 6, collected: false },      // above crate
      { x: rx, y: h - wallPad - s - half - 8, collected: false },  // right wall above brass step
    ];
    score.textContent = `0 / ${coins.length}`;
  }

  function stepTendrils(dt: number, t: number) {
    if (!tendrils.length) return;
    const attVec = DIR_VEC[attach];
    const perpX = -attVec.y;
    const perpY = attVec.x;
    const edgeX = x + attVec.x * (half - 1);
    const edgeY = y + attVec.y * (half - 1);

    for (let s = 0; s < tendrils.length; s++) {
      const tr = tendrils[s];
      const nodes = tr.nodes;
      const spread = (s / Math.max(1, tendrils.length - 1) - 0.5) * 2;
      const rootX = x + (dashDir ? -DIR_VEC[dashDir].x * 5 : -attVec.x * 4 + perpX * spread * 5.2);
      const rootY = y + (dashDir ? -DIR_VEC[dashDir].y * 5 : -attVec.y * 4 + perpY * spread * 4);
      nodes[0].x = rootX;
      nodes[0].y = rootY;

      // Front/outer 3 tendrils physically grip the stone surface when landed!
      const shouldGrip = !dashDir && (s === 0 || s === 2 || s === 5);
      tr.gripping = shouldGrip;
      if (shouldGrip) {
        const reach = s === 0 ? -15 : s === 5 ? 15 : 4 * (facingRight ? 1 : -1);
        tr.gripX = Math.max(wallPad, Math.min(w - wallPad, edgeX + perpX * reach));
        tr.gripY = Math.max(wallPad, Math.min(h - wallPad, edgeY + perpY * reach));
      }

      const windX = dashDir ? -DIR_VEC[dashDir].x * 46 : Math.sin(t * 1.4 + tr.phase) * 14 + (facingRight ? -6 : 6);
      const windY = dashDir ? -DIR_VEC[dashDir].y * 46 : Math.cos(t * 1.15 + tr.phase) * 10 - 12;

      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const vx = (n.x - n.ox) * 0.88;
        const vy = (n.y - n.oy) * 0.88;
        n.ox = n.x;
        n.oy = n.y;
        n.x += vx + (windX + Math.sin(t * 3.2 + tr.phase + i * 0.7) * 9) * dt;
        n.y += vy + (windY + Math.cos(t * 2.8 + tr.phase + i * 0.6) * 7) * dt;
      }

      const segLen = (dashDir ? 5.6 : 4.8) * tr.lengthScale;
      for (let iter = 0; iter < 4; iter++) {
        nodes[0].x = rootX;
        nodes[0].y = rootY;
        if (shouldGrip) {
          const tip = nodes[nodes.length - 1];
          tip.x = tr.gripX;
          tip.y = tr.gripY;
        }
        for (let i = 1; i < nodes.length; i++) {
          const a = nodes[i - 1];
          const b = nodes[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - segLen) / d;
          if (i === 1) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else if (shouldGrip && i === nodes.length - 1) {
            a.x += dx * diff;
            a.y += dy * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
          }
        }
      }
      // The practice frame is solid even for the moving ends of the hair.
      for (const n of nodes) {
        n.x = Math.max(wallPad, Math.min(w - wallPad, n.x));
        n.y = Math.max(wallPad, Math.min(h - wallPad, n.y));
      }
    }
  }

  function triggerDash(dir: Dir) {
    if (!engine.inTitle) return;
    engine.audio.unlock();
    const btn = buttons[dir];
    if (btn) {
      btn.classList.add('down');
      window.setTimeout(() => btn.classList.remove('down'), 150);
    }

    if (dir === 'left') facingRight = false;
    if (dir === 'right') facingRight = true;

    if (!dashDir) {
      if (attach === dir) return;
      dashDir = dir;
      dashSpeed = PHYSICS.DASH_SPEED;
      midAirReady = true;
      squashX = 0.8;
      squashY = 1.24;
      engine.audio.dash();
      spawnBurst(x, y, '#f4ecdc', 7);
    } else if (midAirReady && dir !== dashDir) {
      dashDir = dir;
      dashSpeed = PHYSICS.TURN_SPEED;
      midAirReady = false;
      turnFlash = 0.24;
      squashX = 0.76;
      squashY = 1.28;
      engine.audio.turn();
      spawnBurst(x, y, '#82ebff', 14);
    }
  }

  function stepPhysics(dt: number, t: number) {
    squashX += (1 - squashX) * Math.min(1, dt * 16);
    squashY += (1 - squashY) * Math.min(1, dt * 16);
    if (turnFlash > 0) turnFlash = Math.max(0, turnFlash - dt);

    if (dashDir) {
      const v = DIR_VEC[dashDir];
      x += v.x * dashSpeed * dt;
      y += v.y * dashSpeed * dt;

      const minX = wallPad + half;
      const maxX = w - wallPad - half;
      const minY = wallPad + half;
      const maxY = h - wallPad - half;

      let landed = false;
      if (v.x < 0 && x <= minX) { x = minX; landed = true; }
      else if (v.x > 0 && x >= maxX) { x = maxX; landed = true; }
      if (v.y < 0 && y <= minY) { y = minY; landed = true; }
      else if (v.y > 0 && y >= maxY) { y = maxY; landed = true; }

      // Real collision against the miniature tileset blocks
      if (!landed) {
        for (const tile of tiles) {
          const overlapX = x + half > tile.x && x - half < tile.x + tile.s;
          const overlapY = y + half > tile.y && y - half < tile.y + tile.s;
          if (!overlapX || !overlapY) continue;
          if (v.x > 0) x = tile.x - half;
          else if (v.x < 0) x = tile.x + tile.s + half;
          else if (v.y > 0) y = tile.y - half;
          else if (v.y < 0) y = tile.y + tile.s + half;
          landed = true;
          break;
        }
      }

      if (landed) {
        const wasSpent = !midAirReady;
        attach = dashDir;
        dashDir = null;
        midAirReady = true;
        squashX = 1.24;
        squashY = 0.78;
        engine.audio.land();
        engine.audio.tendrilGrip?.();
        if (wasSpent) engine.audio.chargeRestore();
        spawnBurst(x + DIR_VEC[attach].x * 10, y + DIR_VEC[attach].y * 10, '#f4ecdc', 6);
      }

      let remaining = 0;
      for (const c of coins) {
        if (!c.collected && Math.hypot(x - c.x, y - c.y) < 22) {
          c.collected = true;
          score.textContent=coins.filter(k=>k.collected).length+' / '+coins.length;
          if(!reduced.matches){
            utils.remove(score);
            animate(score,{scale:[1.25,1],duration:390,ease:'outBack'});
          }
          engine.audio.coin();
          spawnBurst(c.x, c.y, '#e8c77b', 9);
        }
        if (!c.collected) remaining++;
      }
      if (remaining === 0 && resetTimer === null) {
        triggerReadyCelebration(x, y);
        resetTimer = window.setTimeout(() => {
          resetTimer = null;
          score.classList.remove('is-ready');
          metaEl?.classList.remove('is-ready');
          score.textContent = `0 / ${coins.length}`;
          if (hintEl) {
            hintEl.textContent = readyTriggered
              ? 'Controls ready — jump into SLIPVAULT anytime →'
              : defaultHint;
          }
          coins.forEach((c) => (c.collected = false));
        }, 2400);
      }
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) rings.splice(i, 1);
      else {
        const p = 1 - r.life / r.maxLife;
        r.r = 8 + (r.maxR - 8) * (1 - (1 - p) * (1 - p) * (1 - p));
      }
    }

    for (let i = dots.length - 1; i >= 0; i--) {
      const p = dots[i];
      p.life -= dt;
      if (p.life <= 0) dots.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    if (!reduced.matches) {
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(t + m.phase) * 2.5) * dt;
        if (m.x < wallPad) m.x = w - wallPad;
        if (m.x > w - wallPad) m.x = wallPad;
        if (m.y < wallPad) m.y = h - wallPad;
        if (m.y > h - wallPad) m.y = wallPad;
      }
    }

    stepTendrils(dt, t);
  }

  function drawArena(t: number) {
    ctx.drawImage(pass,0,0,w,h);
    // Miniature authentic Quiet Threshold tileset blocks
    for (const tile of tiles) {
      const img =
        tile.kind === 'solid'
          ? tileset.getSolidTile('gate', tile.mask, tile.variant)
          : tile.kind === 'trim'
            ? tileset.getTrimTile('gate', tile.mask)
            : tileset.getCrateTile('gate');
      ctx.drawImage(img, tile.x, tile.y, tile.s, tile.s);
    }
    for (const m of motes) {
      ctx.fillStyle='#fff1ae';
      ctx.globalAlpha=.48+.34*Math.sin((reduced.matches?0:t)*2+m.phase);
      ctx.fillRect(m.x,m.y,m.r*1.7,m.r);
    }
    ctx.globalAlpha=1;
    // Coins
    for (let i=0; i<coins.length; i++) {
      const c=coins[i];
      if (c.collected) continue;
      atlas.drawCoin(ctx, c.x, c.y, reduced.matches ? 0 : t, reduced.matches ? 0 : i*Math.PI/8.5);
    }

    // Expanding celebration rings
    for (const r of rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1.5 + a * 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Particles
    for (const p of dots) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Render VESP with the 6 live procedural Verlet/IK hair-tendrils natively via SpriteAtlas
    atlas.drawPlayer(ctx, {
      x,
      y,
      size: 32,
      attach,
      dashDir,
      facingRight,
      midAirReady,
      hasMidAirTurn: true,
      animState: (turnFlash > 0
        ? 'midair_turn'
        : dashDir
          ? 'fly'
          : `idle_${attach === 'up' ? 'ceil' : attach === 'down' ? 'floor' : attach}`) as PlayerAnimState,
      animTimer: t,
      time: t,
      alpha: 1,
      scarf: tendrils[0]?.nodes,
      tendrils,
      turnFlash: turnFlash > 0,
      squashX,
      squashY,
    });
  }

  function frame(now: number) {
    if (disposed) return;
    if (engine.inTitle) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      const t = now / 1000;
      acc += dt;
      while (acc >= PHYSICS.FIXED_DT) {
        stepPhysics(PHYSICS.FIXED_DT, t);
        acc -= PHYSICS.FIXED_DT;
      }
      drawArena(t);

    }
    last = now;
    raf = requestAnimationFrame(frame);
  }

  // Minimalist keycap triggers
  demo.innerHTML = '';
  for (const [key, d] of Object.entries(keyMap)) {
    const btn = document.createElement('button');
    btn.textContent = key.toUpperCase();
    btn.dataset.key = d;
    btn.setAttribute('aria-label', `Practice dash ${d}`);
    btn.onclick = () => triggerDash(d);
    buttons[d] = btn;
    demo.appendChild(btn);
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!engine.inTitle || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open], .modal-dim:not(.hidden)')) return;
    const k = e.key.toLowerCase();
    const d = keyMap[k] || (k.startsWith('arrow') ? (k.slice(5) as Dir) : null);
    if (d && DIR_VEC[d]) {
      e.preventDefault();
      triggerDash(d);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  let drag: [number, number] | null = null;
  const onDown = (e: PointerEvent) => {
    drag = [e.clientX, e.clientY];
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag[0];
    const dy = e.clientY - drag[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    drag = null;
    triggerDash(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  const onUp = () => { drag = null; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const ro = new ResizeObserver(resetArena);
  ro.observe(canvas);
  resetArena();
  raf = requestAnimationFrame(frame);

  return () => {
    disposed = true;
    clearReadyState();
    utils.remove(score);
    label.remove();
    cancelAnimationFrame(raf);
    if (resetTimer !== null) window.clearTimeout(resetTimer);
    if (ctaTimer !== null) window.clearTimeout(ctaTimer);
    ro.disconnect();
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
  };
}
