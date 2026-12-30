import { Warden } from './warden';
import { LAST_CHIME } from './story';
import {
  DIR_VEC,
  OPP_DIR,
  PHYSICS,
  TILE_PX,
  type Afterimage,
  type BiomeId,
  type DebugSnapshot,
  type DialogueLine,
  type Dir,
  type GameSettings,
  type HazardState,
  type LaserRuntime,
  type LeaderboardEntry,
  type Particle,
  type PlayerAnimState,
  type Projectile,
  type RetractTrapRuntime,
  type RoomDef,
  type RoomEntity,
  type SaveData,
  type ScarfNode,
  type SentryRuntime,
  type TendrilStrand,
  type TileKind,
  type WindImpulse,
  type WispRuntime,
} from './types';
import {
  ACHIEVEMENTS,
  ROOM_MAP,
  START_ROOM_ID,
  START_TX,
  START_TY,
  TOTAL_COINS,
  TOTAL_RELICS,
  WORLD_ROOMS,
  parseRoomTiles,
} from './world';
import { BIOME_PALETTES } from './palettes';
import {
  ENDING_CINEMATIC_LINES,
  FRAGMENT_BY_RELIC,
  NPC_PROFILES,
  ROOM_FIRST_DIALOGUES,
  buildNpcLines,
  type NpcProfile,
} from './story';
import { GameRenderer, type RenderState } from './renderer';
import { SoundEngine } from './audio';

const SAVE_KEY = 'slipvault_save_v3';
const LEGACY_SAVE_KEY = 'slipvault_save_v2';
const LB_KEY = 'slipvault_leaderboard_v2';
const SAVE_VERSION = 3;

const MAX_ACCUMULATOR_DT = 0.08;
const PARTICLE_POOL_SIZE = 160;
const PROJECTILE_POOL_SIZE = 32;
const MAX_WIND_IMPULSES = 24;
const TENDRIL_SEG_LEN = 4.6;
const TENDRIL_DAMPING = 0.85;
const SENTRY_PROJ_SPEED = 210;
export const MAX_HEALTH = 5;
export const COINS_PER_HEART = 5;

const WISP_SPEED = 160;
const WISP_DELAY = 1.05;
const WISP_WAKE_DIST = 28;
const WISP_HIT_RADIUS = 16;
const PRESSURE_TRIGGER_DIST = 1.65 * TILE_PX;

const TENDRIL_SPECS: ReadonlyArray<{
  lengthScale: number;
  width: number;
  tint: string;
  phase: number;
  grips: boolean;
  spread: number;
}> = [
  { lengthScale: 1.12, width: 2.6, tint: '#8ef6ff', phase: 0.0, grips: true, spread: 8 },
  { lengthScale: 0.95, width: 2.1, tint: '#f7edd4', phase: 1.1, grips: true, spread: -3 },
  { lengthScale: 1.22, width: 2.2, tint: '#6ce8ff', phase: 2.2, grips: true, spread: 14 },
  { lengthScale: 0.88, width: 1.8, tint: '#c4f0ff', phase: 3.3, grips: false, spread: -9 },
  { lengthScale: 1.05, width: 2.0, tint: '#87ffe6', phase: 4.4, grips: false, spread: 3 },
  { lengthScale: 0.90, width: 1.7, tint: '#f3d896', phase: 5.5, grips: false, spread: -13 },
];

type ExtendedAudio = SoundEngine & {
  setBiome?: (biome: BiomeId) => void;
  vestibuleBrake?: () => void;
  waystoneAwaken?: () => void;
  memoryShard?: () => void;
  tendrilGrip?: () => void;
  playVoice?: (voice?: string) => void;
};

function isWaystoneKind(kind: RoomEntity['kind']): boolean {
  return kind === 'waystone' || kind === 'lantern' || kind === 'moongate';
}

const VALID_DIRS = new Set<string>(['up', 'down', 'left', 'right']);
const VALID_CORES = new Set<string>(['tide', 'lunar', 'zenith']);
const VALID_BIOMES = new Set<string>(Object.keys(BIOME_PALETTES));

export interface EngineCallbacks {
  onHudUpdate: (save: SaveData, room: RoomDef, midAirReady: boolean) => void;
  onRegionEnter: (room: RoomDef) => void;
  onAchievement: (title: string, desc: string) => void;
  onBottomToast: (text: string) => void;
  onDialogue: (lines: DialogueLine[], onDone?: () => void) => void;
  onUnlock: (kind: 'turn') => void;
  onVictory: (save: SaveData) => void;
}

export function createFreshSave(): SaveData {
  const startRoom = ROOM_MAP[START_ROOM_ID];
  const starterWaystones: string[] = [];
  if (startRoom) {
    for (const ent of startRoom.entities) {
      if (
        isWaystoneKind(ent.kind) &&
        Math.hypot(ent.tx - START_TX, ent.ty - START_TY) <= 2.2
      ) {
        starterWaystones.push(ent.id);
      }
    }
  }
  return {
    version: SAVE_VERSION,
    roomId: START_ROOM_ID,
    spawnTx: START_TX,
    spawnTy: START_TY,
    spawnAttach: 'down',
    coins: [],
    relics: [],
    cores: [],
    placedCores: [],
    keys: [],
    unlockedGates: [...starterWaystones],
    litLanterns: [...starterWaystones],
    visitedRooms: [START_ROOM_ID],
    visitedBiomes: ['gate'],
    hasMidAirTurn: false,
    achievements: [],
    seenDialogues: [],
    npcVisits: {},
    health: MAX_HEALTH,
    deaths: 0,
    elapsedMs: 0,
    victory: false,
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((item) => typeof item === 'string');
}

function isCoreId(v: unknown): v is 'tide' | 'lunar' | 'zenith' {
  return typeof v === 'string' && VALID_CORES.has(v);
}

function isDir(v: unknown): v is Dir {
  return typeof v === 'string' && VALID_DIRS.has(v);
}

function validateSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  // Strictly validate v3 and gracefully migrate v2
  if (o.version !== SAVE_VERSION && o.version !== 2) return null;
  if (typeof o.roomId !== 'string') return null;
  const room = ROOM_MAP[o.roomId];
  if (!room) return null;

  if (
    typeof o.spawnTx !== 'number' ||
    typeof o.spawnTy !== 'number' ||
    !Number.isInteger(o.spawnTx) ||
    !Number.isInteger(o.spawnTy) ||
    o.spawnTx < 0 ||
    o.spawnTx >= room.cols ||
    o.spawnTy < 0 ||
    o.spawnTy >= room.rows
  ) {
    return null;
  }

  if (!isDir(o.spawnAttach)) return null;
  if (
    !isStringArray(o.coins) ||
    !isStringArray(o.relics) ||
    !isStringArray(o.keys) ||
    !isStringArray(o.unlockedGates) ||
    !isStringArray(o.litLanterns) ||
    !isStringArray(o.visitedRooms) ||
    !isStringArray(o.achievements) ||
    !isStringArray(o.seenDialogues)
  ) {
    return null;
  }
  if (!Array.isArray(o.cores) || !o.cores.every(isCoreId)) return null;
  if (!Array.isArray(o.placedCores) || !o.placedCores.every(isCoreId)) return null;
  if (
    !Array.isArray(o.visitedBiomes) ||
    !o.visitedBiomes.every((b) => typeof b === 'string' && VALID_BIOMES.has(b))
  ) {
    return null;
  }
  if (typeof o.hasMidAirTurn !== 'boolean' || typeof o.victory !== 'boolean') return null;
  if (typeof o.deaths !== 'number' || !Number.isFinite(o.deaths) || o.deaths < 0) return null;
  if (typeof o.elapsedMs !== 'number' || !Number.isFinite(o.elapsedMs) || o.elapsedMs < 0) return null;

  const npcVisits: Record<string, number> = {};
  if (o.npcVisits && typeof o.npcVisits === 'object' && !Array.isArray(o.npcVisits)) {
    for (const [k, v] of Object.entries(o.npcVisits as Record<string, unknown>)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
      npcVisits[k] = Math.floor(v);
    }
  } else {
    return null;
  }

  const unifiedWaystones = Array.from(
    new Set([...(o.unlockedGates as string[]), ...(o.litLanterns as string[])]),
  );

  return {
    version: SAVE_VERSION,
    roomId: o.roomId,
    spawnTx: o.spawnTx,
    spawnTy: o.spawnTy,
    spawnAttach: o.spawnAttach,
    coins: [...new Set(o.coins)].filter(id => WORLD_ROOMS.some(r=>r.entities.some(e=>e.kind==='coin' && e.id===id))),
    relics: [...new Set(o.relics)].filter(id => WORLD_ROOMS.some(r=>r.entities.some(e=>e.kind==='relic' && e.id===id))),
    cores: [...o.cores] as Array<'tide' | 'lunar' | 'zenith'>,
    placedCores: [...o.placedCores] as Array<'tide' | 'lunar' | 'zenith'>,
    keys: [...o.keys],
    unlockedGates: [...unifiedWaystones],
    litLanterns: [...unifiedWaystones],
    visitedRooms: [...o.visitedRooms],
    visitedBiomes: [...o.visitedBiomes] as BiomeId[],
    hasMidAirTurn: o.hasMidAirTurn,
    achievements: [...o.achievements],
    seenDialogues: [...o.seenDialogues],
    npcVisits,
    // Older saves and reloads during the last-heart animation start fully healed.
    health: typeof o.health === 'number' && Number.isInteger(o.health) &&
      o.health >= 1 && o.health <= MAX_HEALTH ? o.health : MAX_HEALTH,
    deaths: Math.floor(o.deaths),
    elapsedMs: o.elapsedMs,
    victory: o.victory,
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore unavailable storage
  }
  return null;
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp01(((px - x1) * vx + (py - y1) * vy) / lenSq);
  return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
}

function cyclePhase(time: number, period: number, phase: number): number {
  const m = (time + phase) % period;
  return m < 0 ? m + period : m;
}

function coreDisplayName(coreId: 'tide' | 'lunar' | 'zenith'): string {
  if (coreId === 'tide') return 'TIDE CORE';
  if (coreId === 'lunar') return 'LUNAR CORE';
  return 'ZENITH CORE';
}

function createEmptyParticle(): Particle {
  return {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 2,
    color: '#ffffff',
    life: 0,
    maxLife: 1,
    shape: 'sq',
    rot: 0,
    vrot: 0,
    gravity: 0,
  };
}

function createEmptyProjectile(): Projectile {
  return {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    ownerId: '',
  };
}

export class GameEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  warden: Warden | null = null;
  trial: RoomEntity[] = [];
  trialHits = new Set<string>();
  private trialStart = 0;
  private resetTrial() {
    this.trialHits.clear();
    this.trial = ['observatory_3','vault_2'].includes(this.room.id)
      ? this.room.entities.filter(e=>e.kind==='coin') : [];
  }
  private touchTrial(id:string) {
    if (!this.trial.length || this.trialHits.has(id)) return;
    if (!this.trialHits.size) this.trialStart = this.time;
    this.trialHits.add(id);
    if (this.trialHits.size === this.trial.length) {
      const elapsed = this.time - this.trialStart;
      const key = 'slipvault_trial_' + this.room.id;
      let best = elapsed;
      try {
        const previous = Number(getStorage()?.getItem(key));
        if (previous > 0) best = Math.min(previous, elapsed);
        getStorage()?.setItem(key, String(best));
      } catch { /* Private browsing still allows a local run. */ }
      this.audio.core();
      this.cb.onBottomToast('Flawless · ' + elapsed.toFixed(2) + 's · Best ' + best.toFixed(2) + 's');
    }
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }
  renderer = new GameRenderer();
  audio = new SoundEngine();
  cb: EngineCallbacks;

  save: SaveData = createFreshSave();
  room: RoomDef = ROOM_MAP[START_ROOM_ID];
  tiles: TileKind[][] = parseRoomTiles(this.room);

  // Ripple integration hooks (only boundary crossings increment crossings)
  crossings = 0;
  entryDir: Dir = 'right';
  onRippleStart: () => void = () => this.audio.ripple();
  isReducedMotion: () => boolean = () => this.reducedMotion;
  isLowPower: () => boolean = () => this.lowPower;

  // Player physics
  px = (START_TX + 0.5) * TILE_PX;
  py = (START_TY + 0.5) * TILE_PX;
  attach: Dir = 'down';
  dashDir: Dir | null = null;
  dashSpeed: number = PHYSICS.DASH_SPEED;
  facingRight = true;
  midAirReady = true;
  bufferedDir: Dir | null = null;
  bufferTimer = 0;
  lastRuneId: string | null = null;
  runeCooldown = 0;
  arrowCooldown = 0;
  bounceCooldown = 0;

  // Animation & feel state
  animState: PlayerAnimState = 'idle_floor';
  animTimer = 0;
  turnFlashTimer = 0;
  squashX = 1;
  squashY = 1;
  scarf: ScarfNode[] = [];
  tendrils: TendrilStrand[] = [];
  windImpulses: WindImpulse[] = [];
  dying = false;
  dyingTimer = 0;
  respawnTimer = 0;
  hitStop = 0;
  flashAlpha = 0;
  flashColor = '#ffffff';
  time = 0;
  afterimageTimer = 0;
  hudSyncTimer = 0;
  idleBlinkTimer = 2.6;
  idleLookTimer = 4.8;
  nearPrompt: { x: number; y: number; text: string } | null = null;

  // Doorway vestibule arrival brake state
  vestibuleActive = false;
  vestibuleGliding = false;
  vestibuleOriginX = 0;
  vestibuleOriginY = 0;
  vestibuleTimer = 0;
  vestibuleInputLock = 0;
  vestibuleTargetAttach: Dir | undefined = undefined;

  // Crumble collapse & zero-air-hover fall state
  crumbleCoyoteTimer = 0;
  crumbleFallPending = false;
  crumbleFalling = false;
  crumbleFallDir: Dir = 'down';
  crumbleFallVel = 0;

  // Mode & settings flags
  paused = false;
  inTitle = true;
  dialogueActive = false;
  slowMo = false;
  invincible = false;
  showTimer = true;
  reducedMotion = false;
  lowPower = false;
  debugShowHitboxes = false;
  debugShowCoords = false;

  // Fixed-timestep & diagnostics
  private accumulator = 0;
  private fpsEstimate = 60;
  private roomEntryX = 0;
  private roomEntryY = 0;
  private diedInCurrentRoom = false;
  private roomHasHazards = false;
  private particleCursor = 0;
  private victoryPending = false;
  private dialogueTimer: number | null = null;
  private victoryTimer: number | null = null;
  private flyWindTimer = 0;
  private wasGrippingTendrils = false;

  private get extAudio(): ExtendedAudio {
    return this.audio as ExtendedAudio;
  }

  // Runtime world state
  crumbleState = new Map<string, { timer: number; broken: boolean }>();
  retractTraps: RetractTrapRuntime[] = [];
  lasers: LaserRuntime[] = [];
  sentries: SentryRuntime[] = [];
  wisps: WispRuntime[] = [];
  projectiles: Projectile[] = [];
  particles: Particle[] = [];
  afterimages: Afterimage[] = [];

  constructor(canvas: HTMLCanvasElement, cb: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    this.cb = cb;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push(createEmptyParticle());
    }
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      this.projectiles.push(createEmptyProjectile());
    }
    for (let i = 0; i < PHYSICS.TENDRIL_NODES; i++) {
      this.scarf.push({ x: this.px, y: this.py, ox: this.px, oy: this.py });
    }
    this.initTendrils();

    this.room = ROOM_MAP[START_ROOM_ID];
    this.tiles = parseRoomTiles(this.room);
    this.px = (START_TX + 0.5) * TILE_PX;
    this.py = (START_TY + 0.5) * TILE_PX;
    this.seatOnSurface();
    this.roomEntryX = this.px;
    this.roomEntryY = this.py;
    this.rebuildRoomHazards();
    this.resetTendrils();
  }

  dispose(): void {
    this.clearPendingTimers();
    this.audio.dispose();
    this.renderer.dispose();
  }

  private clearPendingTimers(): void {
    if (this.dialogueTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.dialogueTimer);
      this.dialogueTimer = null;
    }
    if (this.victoryTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.victoryTimer);
      this.victoryTimer = null;
    }
  }

  setSettings(partial: Partial<GameSettings>): void {
    if (typeof partial.music === 'number') this.audio.setMusicVolume(partial.muted ? 0 : partial.music);
    if (typeof partial.sfx === 'number') this.audio.setSfxVolume(partial.muted ? 0 : partial.sfx);
    if (typeof partial.muted === 'boolean') {
      if (partial.muted) {
        this.audio.setMusicVolume(0);
        this.audio.setSfxVolume(0);
      } else {
        if (typeof partial.music === 'number') this.audio.setMusicVolume(partial.music);
        if (typeof partial.sfx === 'number') this.audio.setSfxVolume(partial.sfx);
      }
    }
    if (typeof partial.showTimer === 'boolean') this.showTimer = partial.showTimer;
    if (typeof partial.reducedMotion === 'boolean') this.reducedMotion = partial.reducedMotion;
    if (typeof partial.lowPower === 'boolean') this.lowPower = partial.lowPower;
    if (typeof partial.slowMo === 'boolean') this.slowMo = partial.slowMo;
    if (typeof partial.invincible === 'boolean') this.invincible = partial.invincible;
  }

  savedRun(): SaveData | null {
    try {
      const store = getStorage();
      const raw = store?.getItem(SAVE_KEY) ?? store?.getItem(LEGACY_SAVE_KEY);
      return raw ? validateSave(JSON.parse(raw)) : null;
    } catch { return null; }
  }

  hasSavedGame(): boolean { return !!this.savedRun(); }

  loadSavedGame(): void {
    let next = createFreshSave();
    const store = getStorage();
    if (store) {
      try {
        const raw = store.getItem(SAVE_KEY);
        if (raw !== null) {
          const valid = validateSave(JSON.parse(raw));
          if (valid) next = valid;
        } else {
          const legacy = store.getItem(LEGACY_SAVE_KEY);
          if (legacy !== null) {
            const migrated = validateSave(JSON.parse(legacy));
            if (migrated) {
              next = migrated;
              store.setItem(SAVE_KEY, JSON.stringify(migrated));
            }
          }
        }
      } catch {
        next = createFreshSave();
      }
    }
    this.save = next;
    this.clearPendingTimers();
    this.victoryPending = false;
    this.time = 0;
    this.flashAlpha = 0;
    this.afterimageTimer = 0;
    this.accumulator = 0;
    this.dialogueActive = false;
    this.inTitle = false;
    this.paused = false;
    this.dying = false;
    this.dyingTimer = 0;
    this.respawnTimer = 0;
    this.audio.unlock();
    this.loadRoom(this.save.roomId, this.save.spawnTx, this.save.spawnTy, this.save.spawnAttach, true);
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }

  startNewGame(): void {
    this.save = createFreshSave();
    this.clearPendingTimers();
    this.victoryPending = false;
    this.time = 0;
    this.flashAlpha = 0;
    this.afterimageTimer = 0;
    this.accumulator = 0;
    this.dialogueActive = false;
    this.inTitle = false;
    this.paused = false;
    this.dying = false;
    this.dyingTimer = 0;
    this.respawnTimer = 0;
    this.audio.unlock();
    this.persist();
    this.loadRoom(START_ROOM_ID, START_TX, START_TY, 'down', true);
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }

  persist(showToast = false): void {
    const store = getStorage();
    if (!store) return;
    try {
      store.setItem(SAVE_KEY, JSON.stringify(this.save));
      if (showToast) this.cb.onBottomToast('AUTO-SAVED');
    } catch {
      // ignore storage errors
    }
  }

  getLeaderboards(): LeaderboardEntry[] {
    const store = getStorage();
    if (!store) return [];
    try {
      const raw = store.getItem(LB_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (e): e is LeaderboardEntry =>
          !!e &&
          typeof e === 'object' &&
          ((e as LeaderboardEntry).category === 'Any%' || (e as LeaderboardEntry).category === '100%') &&
          typeof (e as LeaderboardEntry).timeMs === 'number' &&
          Number.isFinite((e as LeaderboardEntry).timeMs),
      );
    } catch {
      return [];
    }
  }

  recordLeaderboard(entry: LeaderboardEntry): void {
    const list = this.getLeaderboards();
    list.push(entry);
    list.sort((a, b) => a.timeMs - b.timeMs);
    const store = getStorage();
    if (!store) return;
    try {
      store.setItem(LB_KEY, JSON.stringify(list.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }

  loadRoom(roomId: string, tx: number, ty: number, attach: Dir, announceBiome: boolean): void {
    const next = ROOM_MAP[roomId];
    if (!next) return;
    this.clearPendingTimers();

    if (this.save.health === 0) this.save.health = MAX_HEALTH;
    const prevBiome = this.room?.biome;
    this.room = next;
    this.warden = Warden.enter(next, this.save);
    this.resetTrial();
    this.tiles = parseRoomTiles(next);
    this.crumbleState.clear();
    this.clearPools();
    this.afterimages.length = 0;
    this.windImpulses.length = 0;

    // Persist safe reversible checkpoint
    this.save.roomId = next.id;
    this.save.spawnTx = Math.max(0, Math.min(next.cols - 1, tx));
    this.save.spawnTy = Math.max(0, Math.min(next.rows - 1, ty));
    this.save.spawnAttach = attach;

    this.dashDir = null;
    this.dashSpeed = PHYSICS.DASH_SPEED;
    this.bufferedDir = null;
    this.bufferTimer = 0;
    this.hitStop = 0;
    this.turnFlashTimer = 0;
    this.bounceCooldown = 0;
    this.arrowCooldown = 0.15;
    this.runeCooldown = 0.25;
    this.lastRuneId = null;
    this.midAirReady = true;
    this.dying = false;
    this.dyingTimer = 0;
    this.respawnTimer = 0;
    this.vestibuleActive = false;
    this.vestibuleGliding = false;
    this.vestibuleTimer = 0;
    this.vestibuleInputLock = 0;
    this.vestibuleTargetAttach = undefined;
    this.crumbleCoyoteTimer = 0;
    this.crumbleFallPending = false;
    this.crumbleFalling = false;
    this.crumbleFallVel = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.nearPrompt = null;
    this.accumulator = 0;
    this.flyWindTimer = 0;

    this.attach = attach;
    this.px = (this.save.spawnTx + 0.5) * TILE_PX;
    this.py = (this.save.spawnTy + 0.5) * TILE_PX;
    this.seatOnSurface();
    this.roomEntryX = this.px;
    this.roomEntryY = this.py;
    this.diedInCurrentRoom = false;
    this.animState = this.getIdleAnimState();
    this.animTimer = 0;

    this.rebuildRoomHazards();
    this.resetTendrils();
    this.extAudio.setBiome?.(next.biome);

    if (!this.save.visitedRooms.includes(next.id)) {
      this.save.visitedRooms.push(next.id);
    }
    const isNewBiome = !this.save.visitedBiomes.includes(next.biome);
    if (isNewBiome) {
      this.save.visitedBiomes.push(next.biome);
      this.audio.regionDiscover();
      if (this.save.visitedBiomes.length >= 8) {
        this.unlockAchievement('all_biomes');
      }
    }

    if (announceBiome && (prevBiome !== next.biome || isNewBiome)) {
      this.cb.onRegionEnter(next);
    }

    // One-time room entry dialogue (never repeats after deaths or interrupts movement)
    const session = this.save;
    const roomDialogue = ROOM_FIRST_DIALOGUES[next.id] ?? next.firstDialogue;
    if (
      roomDialogue &&
      roomDialogue.length > 0 &&
      !this.save.seenDialogues.includes(`room:${next.id}`) &&
      typeof window !== 'undefined'
    ) {
      const deliver = () => {
        this.dialogueTimer = null;
        if (
          this.inTitle ||
          this.room !== next ||
          this.save !== session ||
          session.seenDialogues.includes(`room:${next.id}`)
        ) {
          return;
        }
        if (this.paused || this.dialogueActive || this.dying || this.dashDir || this.vestibuleActive || this.crumbleFalling || this.crumbleFallPending) {
          this.dialogueTimer = window.setTimeout(deliver, 100);
          return;
        }
        session.seenDialogues.push(`room:${next.id}`);
        this.persist();
        this.startDialogue(roomDialogue);
      };
      this.dialogueTimer = window.setTimeout(deliver, 420);
    }

    this.persist();
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }

  teleportToWaystone(roomId: string, tx: number, ty: number): void {
    if (this.extAudio.waystoneAwaken) this.extAudio.waystoneAwaken();
    else this.audio.warp();
    this.flash('#f5dfa0', 0.36);
    this.loadRoom(roomId, tx, ty, 'down', true);
    this.vestibuleActive = true;
    this.vestibuleGliding = false;
    this.vestibuleInputLock = PHYSICS.VESTIBULE_LOCK_INPUT;
    this.vestibuleTimer = 0;
    this.emitWindImpulse(this.px, this.py, 0, -40, 0.9, 0.45);
    this.spawnBurst(this.px, this.py, '#f5d98a', 20, true);
    this.spawnBurst(this.px, this.py, '#fff8e8', 10, true);
  }

  teleportToMoongate(roomId: string, tx: number, ty: number): void {
    this.teleportToWaystone(roomId, tx, ty);
  }

  /** Immediately resets to the active safe checkpoint (skips death wait). */
  resetToCheckpoint(): void {
    if (this.inTitle) return;
    this.dying = false;
    this.dyingTimer = 0;
    this.respawnAtLantern();
  }

  respawnAtLantern(): void {
    if (this.save.health === 0) {
      this.save.health = MAX_HEALTH;
      this.persist();
    }
    this.warden = Warden.enter(this.room, this.save);
    this.resetTrial();
    this.clearPendingTimers();
    this.dying = false;
    this.dyingTimer = 0;
    this.dashDir = null;
    this.bufferedDir = null;
    this.bufferTimer = 0;
    this.turnFlashTimer = 0;
    this.hitStop = 0;
    this.midAirReady = true;
    this.crumbleState.clear();
    this.clearPools();
    this.afterimages.length = 0;
    this.windImpulses.length = 0;

    this.attach = this.save.spawnAttach;
    this.px = (this.save.spawnTx + 0.5) * TILE_PX;
    this.py = (this.save.spawnTy + 0.5) * TILE_PX;
    this.seatOnSurface();
    this.roomEntryX = this.px;
    this.roomEntryY = this.py;
    this.lastRuneId = null;
    this.runeCooldown = 0.25;
    this.arrowCooldown = 0.15;
    this.bounceCooldown = 0;
    this.vestibuleActive = false;
    this.vestibuleGliding = false;
    this.vestibuleTimer = 0;
    this.vestibuleInputLock = 0;
    this.crumbleCoyoteTimer = 0;
    this.crumbleFallPending = false;
    this.crumbleFalling = false;
    this.crumbleFallVel = 0;
    this.squashX = 1;
    this.squashY = 1;

    // Reset room hazards safely so player never respawns inside danger
    this.rebuildRoomHazards();
    this.resetTendrils();

    this.respawnTimer = PHYSICS.RESPAWN_ANIM;
    this.animState = 'respawn';
    this.animTimer = 0;
    this.audio.respawn();
    this.flash('#e8f8ff', 0.18);
    this.spawnBurst(this.px, this.py, '#7cf2ff', 14);
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }

  startDialogue(lines: DialogueLine[], onDone?: () => void): void {
    this.dialogueActive = true;
    this.bufferedDir = null;
    this.bufferTimer = 0;
    this.animState = 'talk';
    this.animTimer = 0;
    if (lines[0]?.voice) {
      this.extAudio.playVoice?.(lines[0].voice);
    }
    this.cb.onDialogue(lines, () => {
      this.dialogueActive = false;
      this.animState = this.getIdleAnimState();
      onDone?.();
      if (this.victoryPending) {
        this.victoryPending = false;
        this.triggerVictory();
      }
    });
  }

  inputDir(dir: Dir): void {
    if (this.inTitle || this.paused || this.dialogueActive || this.dying) return;
    // Only fresh presses enter this queue. A held travel key never crosses a second room.
    if (this.vestibuleInputLock > 0) {
      this.bufferedDir = dir;
      this.bufferTimer = this.vestibuleInputLock + PHYSICS.INPUT_BUFFER;
      return;
    }
    this.audio.unlock();

    if (dir === 'left') this.facingRight = false;
    if (dir === 'right') this.facingRight = true;

    // Allow player to gracefully take control during late vestibule glide
    if (this.vestibuleGliding) {
      this.vestibuleActive = false;
      this.vestibuleGliding = false;
      this.vestibuleTimer = 0;
      if (this.dashDir === dir) {
        this.dashSpeed = PHYSICS.DASH_SPEED;
        this.animState = 'launch';
        this.animTimer = 0;
        this.audio.dash();
        this.emitWindImpulse(this.px, this.py, DIR_VEC[dir].x * 200, DIR_VEC[dir].y * 200, 1.0, 0.42);
        return;
      }
      // Different direction: redirect cleanly if turn is unlocked, otherwise launch fresh from glide
      if (this.save.hasMidAirTurn && this.midAirReady && this.dashDir && dir !== this.dashDir) {
        this.dashDir = dir;
        this.dashSpeed = PHYSICS.DASH_SPEED;
        this.animState = 'launch';
        this.animTimer = 0;
        this.audio.dash();
        this.emitWindImpulse(this.px, this.py, DIR_VEC[dir].x * 200, DIR_VEC[dir].y * 200, 1.0, 0.42);
        return;
      }
      this.dashDir = null;
    } else if (this.vestibuleActive) {
      this.vestibuleActive = false;
      this.vestibuleTimer = 0;
    }

    if (!this.dashDir) {
      // Allow immediate rescue launch out of crumble coyote / crumble instability fall!
      const escapingCrumble = this.crumbleFallPending || this.crumbleFalling;
      // Starting a dash from rest — ignore if pressing directly into adjacent solid wall
      if (this.isSolidInDir(dir)) {
        return;
      }
      this.crumbleFallPending = false;
      this.crumbleCoyoteTimer = 0;
      this.crumbleFalling = false;
      this.crumbleFallVel = 0;

      const prevAttach = this.attach;
      this.dashDir = dir;
      this.dashSpeed = PHYSICS.DASH_SPEED;
      this.midAirReady = true;
      this.flyWindTimer = 0.04;
      this.animState = 'launch';
      this.animTimer = 0.08;
      this.squashX = 0.82;
      this.squashY = 1.22;
      this.audio.dash();
      const dv = DIR_VEC[dir];
      this.emitWindImpulse(this.px, this.py, dv.x * 220, dv.y * 220, escapingCrumble ? 1.2 : 1.0, 0.45);
      this.spawnBurst(this.px, this.py, escapingCrumble ? '#a8f8ff' : '#f2deb8', 7);
      this.unlockAchievement('first_dash');
      // Trigger crumbling rock under feet when launching off it
      if (!escapingCrumble) {
        const av = DIR_VEC[prevAttach];
        this.triggerCrumbleAt(this.px + av.x * 16, this.py + av.y * 16);
      }
      return;
    }

    // Active flight: Mid-Air Turn ONLY when unlocked, charged, AND perpendicular/different direction
    if (this.save.hasMidAirTurn && this.midAirReady && dir !== this.dashDir) {
      this.dashDir = dir;
      this.midAirReady = false;
      this.dashSpeed = PHYSICS.TURN_SPEED;
      this.turnFlashTimer = 0.24;
      this.hitStop = PHYSICS.HITSTOP_TURN;
      this.animState = 'midair_turn';
      this.animTimer = 0.16;
      this.squashX = 0.84;
      this.squashY = 1.2;
      this.audio.turn();
      this.whipTendrilsOnTurn(dir);
      const dv = DIR_VEC[dir];
      this.emitWindImpulse(this.px, this.py, dv.x * 280, dv.y * 280, 1.45, 0.55);
      this.spawnTurnFan(this.px, this.py, dir);
      this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      return;
    }

    // Same-direction press during flight is intentionally ignored (do NOT waste charge)
    if (dir === this.dashDir) {
      return;
    }

    // Charge already spent or turn not unlocked yet -> buffer for instant landing launch
    this.bufferedDir = dir;
    this.bufferTimer = PHYSICS.INPUT_BUFFER;
  }

  interact(): void {
    if (this.inTitle || this.paused || this.dialogueActive || this.dying) return;
    const near = this.findNearestInteractable();
    if (!near) return;

    if (isWaystoneKind(near.kind)) {
      this.save.health = MAX_HEALTH;
      this.audio.warp();
      this.spawnBurst(this.px, this.py, '#91f0d8', 12, true);
      this.cb.onBottomToast('All five hearts restored');
      this.nearPrompt = null;
      this.persist();
      this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      return;
    }

    if (near.kind === 'pedestal') {
      this.tryPlaceCore(near);
      return;
    }

    if (near.kind === 'npc_guardian' && this.room.id === 'vault_3' && this.save.victory && this.allMemories()) {
      // Post-game completion gets the same scene without submitting a second speedrun.
      if (!this.save.seenDialogues.includes('last-chime')) {
        this.save.seenDialogues.push('last-chime');
        this.persist();
      }
      this.startDialogue(LAST_CHIME, () => {
        this.paused = true;
        this.cb.onVictory(this.save);
      });
      return;
    }
    if (near.kind.startsWith('npc_')) {
      const visits = this.save.npcVisits[near.id] ?? 0;
      this.save.npcVisits[near.id] = visits + 1;
      this.persist();
      const lines = this.buildNpcDialogue(near, visits);
      this.startDialogue(lines);
    }
  }

  private buildNpcDialogue(ent: RoomEntity, visits: number): DialogueLine[] {
    if (ent.kind in NPC_PROFILES) {
      return buildNpcLines(ent.kind as NpcProfile['kind'], {
        roomId: this.room.id,
        visits,
        hasTurn: this.save.hasMidAirTurn,
        cores: this.save.cores,
        placedCores: this.save.placedCores,
        relics: this.save.relics.length,
        keys: this.save.keys,
        victory: this.save.victory,
      });
    }
    return [
      {
        speaker: ent.label ?? 'Traveller',
        portrait: 'player',
        text: 'The masonry hums softly against your mask.',
      },
    ];
  }

  private tryPlaceCore(pedestal: RoomEntity): void {
    const coreId = pedestal.coreId;
    if (!coreId) return;
    if (this.save.placedCores.includes(coreId)) return;
    if (!this.save.cores.includes(coreId)) {
      this.cb.onBottomToast(`NEEDS ${coreDisplayName(coreId)}`);
      return;
    }

    this.save.placedCores.push(coreId);
    this.audio.core();
    this.flash('#ffe680', 0.42);
    this.animState = 'collect';
    this.animTimer = 0.28;
    const ex = (pedestal.tx + 0.5) * TILE_PX;
    const ey = (pedestal.ty + 0.5) * TILE_PX;
    this.spawnBurst(ex, ey, '#ffd86b', 24, true);
    const count = this.save.placedCores.length;
    this.cb.onBottomToast([
      'One core in place. The clock has a pulse.',
      'Two cores in place. The hands are moving.',
      'Three cores restored. The bell rings.'
    ][count-1]);
    this.persist(true);

    if (
      this.save.placedCores.includes('tide') &&
      this.save.placedCores.includes('lunar') &&
      this.save.placedCores.includes('zenith') &&
      !this.save.victory
    ) {
      if (this.dialogueActive) {
        this.victoryPending = true;
      } else {
        this.triggerVictory();
      }
    }
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }

  private allMemories(): boolean {
    return this.save.relics.length === TOTAL_RELICS && this.save.coins.length === TOTAL_COINS;
  }

  private triggerVictory(): void {
    this.save.victory = true;
    if (this.allMemories()) this.save.seenDialogues.push('last-chime');
    this.animState = 'victory';
    this.animTimer = 0;
    this.audio.victory();
    this.flash('#fff4c4', 0.55);
    this.spawnBurst(this.px, this.py, '#ffe48f', 28, true);
    this.spawnFallingDust();
    this.persist();

    // Seamlessly play the ending poetic lines, then present the victory overlay
    const completed = this.save;
    const ending = this.allMemories() ? LAST_CHIME : ENDING_CINEMATIC_LINES;
    if (ending.length > 0 && typeof window !== 'undefined') {
      this.startDialogue(ending, () => {
        if (!this.inTitle && completed === this.save) {
          this.completeVictoryOverlay();
        }
      });
    } else {
      this.completeVictoryOverlay();
    }
  }

  private completeVictoryOverlay(): void {
    this.unlockAchievement('victory');
    if (this.save.elapsedMs <= 10 * 60 * 1000) {
      this.unlockAchievement('speedrun');
    }

    const is100 =
      this.save.relics.length >= TOTAL_RELICS &&
      this.save.coins.length >= TOTAL_COINS;
    this.recordLeaderboard({
      category: is100 ? '100%' : 'Any%',
      timeMs: this.save.elapsedMs,
      deaths: this.save.deaths,
      coins: this.save.coins.length,
      relics: this.save.relics.length,
      date: new Date().toLocaleDateString(),
    });
    this.persist();
    this.paused = true;
    this.spawnFallingDust();
    const completed = this.save;
    if (typeof window !== 'undefined') {
      this.victoryTimer = window.setTimeout(() => {
        this.victoryTimer = null;
        if (!this.inTitle && completed === this.save) {
          this.cb.onVictory(completed);
        }
      }, 360);
    } else {
      this.cb.onVictory(completed);
    }
  }

  private spawnFallingDust(): void {
    const count = this.lowPower ? 14 : 28;
    const roomW = this.room.cols * TILE_PX;
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        Math.random() * roomW,
        Math.random() * (this.room.rows * TILE_PX * 0.65),
        (Math.random() - 0.5) * 14,
        14 + Math.random() * 24,
        2.0 + Math.random() * 2.2,
        i % 3 === 0 ? '#fff6dc' : '#f0d791',
        1.8 + Math.random() * 1.4,
        'circ',
        0,
        0,
        26,
      );
    }
  }

  /**
   * 120 Hz fixed-timestep simulation wrapper.
   * Safe and deterministic across 30/60/90/120/144 Hz refresh rates.
   */
  update(rawDt: number): void {
    if (this.inTitle || this.paused || this.dialogueActive || !(rawDt > 0)) return;
    const clampedFrame = Math.min(MAX_ACCUMULATOR_DT, rawDt);
    const instantFps = 1 / Math.max(0.001, rawDt);
    this.fpsEstimate = this.fpsEstimate * 0.9 + instantFps * 0.1;

    const scaled = clampedFrame * (this.slowMo ? 0.7 : 1);
    this.accumulator = Math.min(MAX_ACCUMULATOR_DT, this.accumulator + scaled);

    const serial = this.crossings;
    while (this.accumulator >= PHYSICS.FIXED_DT) {
      this.stepFixed(PHYSICS.FIXED_DT);
      this.accumulator -= PHYSICS.FIXED_DT;
      if (serial !== this.crossings || this.paused || this.dialogueActive) {
        this.accumulator = 0;
        break;
      }
    }
  }

  /** Executes exactly one deterministic simulation step (default PHYSICS.FIXED_DT). */
  stepFixed(dt: number): void {
    if (this.inTitle || this.paused || this.dialogueActive || !(dt > 0)) return;

    this.time += dt;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.1);

    // Smooth squash/stretch return to (1, 1)
    const sqEase = Math.min(1, dt * 16);
    this.squashX += (1 - this.squashX) * sqEase;
    this.squashY += (1 - this.squashY) * sqEase;

    if (!this.save.victory) {
      this.save.elapsedMs += dt * 1000;
    }

    // Death fracture & fast reconstruction window
    if (this.dying) {
      this.dyingTimer -= dt;
      this.updateParticles(dt);
      this.updateAfterimages(dt);
      this.updateWindImpulses(dt);
      this.updateTendrils(dt);
      if (this.dyingTimer <= 0) {
        this.respawnAtLantern();
      }
      return;
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      if (this.respawnTimer <= 0 && !this.dashDir) {
        this.animState = this.getIdleAnimState();
      }
    }

    if (this.turnFlashTimer > 0) {
      this.turnFlashTimer = Math.max(0, this.turnFlashTimer - dt);
    }

    if (this.vestibuleInputLock > 0) {
      this.vestibuleInputLock = Math.max(0, this.vestibuleInputLock - dt);
      if (this.vestibuleTargetAttach && !this.vestibuleGliding && this.animState === 'room_enter') {
        // Ease into the landing along the doorway sill without crossing its edge.
        const offset = 18 * (this.vestibuleInputLock / PHYSICS.VESTIBULE_LOCK_INPUT) ** 3;
        this.px = this.vestibuleOriginX - DIR_VEC[this.entryDir].x * offset;
        this.py = this.vestibuleOriginY - DIR_VEC[this.entryDir].y * offset;
      }
      if (!this.vestibuleInputLock && this.bufferedDir) {
        const next = this.bufferedDir;
        this.bufferedDir = null;
        this.bufferTimer = 0;
        this.inputDir(next);
      }
    }
    if (this.vestibuleActive) {
      this.vestibuleTimer += dt;
      if (!this.vestibuleGliding && this.vestibuleInputLock <= 0) {
        this.vestibuleActive = false;
        this.vestibuleTimer = 0;
        if (!this.dashDir && this.animState === 'room_enter') {
          this.animState = this.getIdleAnimState();
          this.animTimer = 0;
        }
      }
    }

    if (this.warden && !this.vestibuleActive && this.respawnTimer <= 0 &&
        this.warden.step(dt, this.px, this.py, () => this.audio.laserFire()) && !this.invincible) {
      this.die();
      return;
    }

    // Brief hitstop accent (keeps particles crisp while pausing movement)
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      this.updateParticles(dt);
      this.updateWindImpulses(dt);
      return;
    }

    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) {
        this.bufferedDir = null;
        this.bufferTimer = 0;
      }
    }
    if (this.runeCooldown > 0) this.runeCooldown -= dt;
    if (this.arrowCooldown > 0) this.arrowCooldown -= dt;
    if (this.bounceCooldown > 0) this.bounceCooldown -= dt;

    // Update animation timers & subtle idle life
    this.animTimer += dt;
    if (this.dashDir) {
      if (this.vestibuleGliding) {
        this.animState = 'room_enter';
      } else if (this.animState !== 'midair_turn' && this.animState !== 'launch') {
        this.animState = 'fly';
      } else if (
        (this.animState === 'launch' && this.animTimer > 0.08) ||
        (this.animState === 'midair_turn' && this.animTimer > 0.16)
      ) {
        this.animState = 'fly';
      }
    } else if (this.crumbleFalling) {
      this.animState = 'crumble_fall';
    } else if (this.respawnTimer <= 0) {
      if (
        (this.animState === 'impact' && this.animTimer > 0.11) ||
        (this.animState === 'charge_restore' && this.animTimer > 0.18) ||
        (this.animState === 'collect' && this.animTimer > 0.3) ||
        (this.animState === 'unlock' && this.animTimer > 0.55) ||
        (this.animState === 'room_enter' && !this.vestibuleActive) ||
        this.animState === 'fly' ||
        this.animState === 'launch' ||
        this.animState === 'midair_turn'
      ) {
        this.animState = this.getIdleAnimState();
        this.animTimer = 0;
      } else if (this.animState.startsWith('idle_')) {
        this.idleBlinkTimer -= dt;
        this.idleLookTimer -= dt;
        if (this.idleBlinkTimer <= 0) {
          this.animState = 'blink';
          this.animTimer = 0;
          this.idleBlinkTimer = 2.8 + (this.time % 1.4);
        } else if (this.idleLookTimer <= 0) {
          this.animState = 'look';
          this.animTimer = 0;
          this.idleLookTimer = 5.2 + (this.time % 2.1);
        }
      } else if (this.animState === 'blink' && this.animTimer > 0.13) {
        this.animState = this.getIdleAnimState();
        this.animTimer = 0;
      } else if (this.animState === 'look' && this.animTimer > 0.72) {
        this.animState = this.getIdleAnimState();
        this.animTimer = 0;
      }
    }

    // Update crumbling tiles & coyote / instability fall
    this.updateCrumbles(dt);
    if (this.crumbleFallPending && !this.dashDir) {
      this.crumbleCoyoteTimer -= dt;
      if (this.crumbleCoyoteTimer <= 0) {
        this.crumbleFallPending = false;
        this.crumbleCoyoteTimer = 0;
        this.crumbleFalling = true;
        this.crumbleFallDir = this.attach;
        this.crumbleFallVel = PHYSICS.CRUMBLE_FALL_SPEED * 0.8;
        this.animState = 'crumble_fall';
        this.animTimer = 0;
        this.squashX = 0.88;
        this.squashY = 1.16;
        const release = DIR_VEC[this.attach];
        this.emitWindImpulse(this.px, this.py, release.x*120, release.y*120, 0.75, 0.42);
      }
    }

    // Update dynamic room hazards (before/alongside swept player checks)
    this.updateRetractTraps(dt);
    this.updateLasers(dt);
    this.updateSentries(dt);
    this.updateProjectiles(dt);
    this.updateWisps(dt);

    // Continuous swept zero-gravity dash movement (<= PHYSICS.MAX_SUBSTEP_PX)
    if (this.dashDir) {
      // During vestibule arrival glide, brake smoothly and NEVER blast across rooms
      if (this.vestibuleGliding) {
        const moveSpeed = PHYSICS.VESTIBULE_BRAKE_SPEED;
        const maxGlide = PHYSICS.VESTIBULE_MAX_TILES * TILE_PX;
        const totalDist = moveSpeed * dt;
        const steps = Math.max(1, Math.ceil(totalDist / PHYSICS.MAX_SUBSTEP_PX));
        const sdt = dt / steps;

        for (let i = 0; i < steps; i++) {
          if (!this.dashDir || !this.vestibuleGliding || this.dying) break;
          const v = DIR_VEC[this.dashDir];
          const nx = this.px + v.x * moveSpeed * sdt;
          const ny = this.py + v.y * moveSpeed * sdt;

          // Keep strictly inside room bounds during vestibule arrival
          const roomW = this.room.cols * TILE_PX;
          const roomH = this.room.rows * TILE_PX;
          const clampedNx = Math.max(PHYSICS.PLAYER_HALF, Math.min(roomW - PHYSICS.PLAYER_HALF, nx));
          const clampedNy = Math.max(PHYSICS.PLAYER_HALF, Math.min(roomH - PHYSICS.PLAYER_HALF, ny));

          const tx = Math.floor((clampedNx + v.x * PHYSICS.PLAYER_HALF) / TILE_PX);
          const ty = Math.floor((clampedNy + v.y * PHYSICS.PLAYER_HALF) / TILE_PX);
          const hit = this.getTile(tx, ty);

          if (this.isTileBlocking(hit, tx, ty)) {
            if (this.dashDir === 'right') this.px = tx * TILE_PX - PHYSICS.PLAYER_HALF;
            else if (this.dashDir === 'left') this.px = (tx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
            else if (this.dashDir === 'down') this.py = ty * TILE_PX - PHYSICS.PLAYER_HALF;
            else if (this.dashDir === 'up') this.py = (ty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
            this.finishVestibuleSettle(this.dashDir);
            break;
          }

          this.px = clampedNx;
          this.py = clampedNy;

          // Check nearby real receiving surface once gently inside threshold
          const traveled = Math.hypot(this.px - this.vestibuleOriginX, this.py - this.vestibuleOriginY);
          if (traveled >= TILE_PX * 0.65) {
            const snapped = this.tryAttachNearbyVestibuleSurface(this.dashDir, false);
            if (snapped) {
              this.finishVestibuleSettle(snapped);
              break;
            }
          }

          // Never glide beyond VESTIBULE_MAX_TILES
          if (traveled >= maxGlide || this.vestibuleTimer >= 0.45) {
            const snapped = this.tryAttachNearbyVestibuleSurface(this.dashDir, true);
            this.finishVestibuleSettle(snapped ?? 'down');
            break;
          }

          if (this.checkHazardHits()) return;
        }
      } else {
        const totalDist = this.dashSpeed * dt;
        const steps = Math.max(1, Math.ceil(totalDist / PHYSICS.MAX_SUBSTEP_PX));
        const sdt = dt / steps;
        const startCrossings = this.crossings;

        for (let i = 0; i < steps; i++) {
          if (!this.dashDir || this.dying || this.crossings !== startCrossings) break;

          const v = DIR_VEC[this.dashDir];
          const nx = this.px + v.x * this.dashSpeed * sdt;
          const ny = this.py + v.y * this.dashSpeed * sdt;

          // 1. Check room boundary exit transition
          if (this.checkRoomExit(nx, ny)) return;

          // 2. Check leading-edge tile collision
          const tx = Math.floor((nx + v.x * PHYSICS.PLAYER_HALF) / TILE_PX);
          const ty = Math.floor((ny + v.y * PHYSICS.PLAYER_HALF) / TILE_PX);
          const hit = this.getTile(tx, ty);

          // A deflection launches from the wedge centre. Its own trailing face
          // must not catch the outgoing player and snap them into the backing wall.
          const enteringTile = tx !== Math.floor(this.px / TILE_PX) || ty !== Math.floor(this.py / TILE_PX);
          if (enteringTile && (hit === 'wedgeNE' || hit === 'wedgeNW' || hit === 'wedgeSE' || hit === 'wedgeSW')) {
            const bounced = this.deflectWedge(this.dashDir, hit);
            if (bounced) {
              this.px = (tx + 0.5) * TILE_PX;
              this.py = (ty + 0.5) * TILE_PX;
              this.dashDir = bounced;
              this.midAirReady = true;
              this.bounceCooldown = PHYSICS.BOUNCE_COOLDOWN;
              this.squashX = 0.85;
              this.squashY = 1.18;
              this.audio.wedgePing();
              this.whipTendrilsOnTurn(bounced);
              const bv = DIR_VEC[bounced];
              this.emitWindImpulse(this.px, this.py, bv.x * 240, bv.y * 240, 1.25, 0.45);
              this.spawnBurst(this.px, this.py, '#7cf2c8', 12, true);
              break;
            } else {
              // Solid back of the wedge: snap flush instead of clipping through!
              if (this.dashDir === 'right') this.px = tx * TILE_PX - PHYSICS.PLAYER_HALF;
              else if (this.dashDir === 'left') this.px = (tx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
              else if (this.dashDir === 'down') this.py = ty * TILE_PX - PHYSICS.PLAYER_HALF;
              else if (this.dashDir === 'up') this.py = (ty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
              const wasSpent = !this.midAirReady;
              this.attach = this.dashDir;
              this.dashDir = null;
              this.midAirReady = true;
              this.squashX = 1.2;
              this.squashY = 0.8;
              this.audio.land();
              if (wasSpent && this.save.hasMidAirTurn) this.audio.chargeRestore();
              break;
            }
          }

          // Bounce cushion pad
          if (hit === 'bounce' && this.bounceCooldown <= 0) {
            this.dashDir = OPP_DIR[this.dashDir];
            this.midAirReady = true;
            this.bounceCooldown = PHYSICS.BOUNCE_COOLDOWN;
            this.squashX = 1.18;
            this.squashY = 0.82;
            this.audio.bounce();
            this.whipTendrilsOnTurn(this.dashDir);
            const bv = DIR_VEC[this.dashDir];
            this.emitWindImpulse(this.px, this.py, bv.x * 220, bv.y * 220, 1.15, 0.42);
            this.spawnBurst(this.px, this.py, '#6bff9f', 12, true);
            break;
          }

          if (this.isTileBlocking(hit, tx, ty)) {
            // Snap cleanly flush against surface
            if (this.dashDir === 'right') this.px = tx * TILE_PX - PHYSICS.PLAYER_HALF;
            else if (this.dashDir === 'left') this.px = (tx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
            else if (this.dashDir === 'down') this.py = ty * TILE_PX - PHYSICS.PLAYER_HALF;
            else if (this.dashDir === 'up') this.py = (ty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;

            if (hit === 'crumble') {
              this.triggerCrumbleAt((tx + 0.5) * TILE_PX, (ty + 0.5) * TILE_PX);
            }

            const wasSpent = !this.midAirReady;
            this.attach = this.dashDir;
            this.dashDir = null;
            this.midAirReady = true;
            this.squashX = 1.22;
            this.squashY = 0.78;
            this.hitStop = Math.max(this.hitStop, PHYSICS.HITSTOP_IMPACT);
            this.audio.land();
            this.emitWindImpulse(
              this.px,
              this.py,
              -DIR_VEC[this.attach].x * 110,
              -DIR_VEC[this.attach].y * 110,
              0.85,
              0.38,
            );
            if (wasSpent && this.save.hasMidAirTurn) {
              this.audio.chargeRestore();
              this.animState = 'charge_restore';
              this.animTimer = 0;
            } else {
              this.animState = 'impact';
              this.animTimer = 0;
            }

            this.spawnBurst(
              this.px + DIR_VEC[this.attach].x * 10,
              this.py + DIR_VEC[this.attach].y * 10,
              '#f2e2b8',
              6,
            );

            // Execute buffered input immediately on landing
            if (this.bufferedDir) {
              const b = this.bufferedDir;
              this.bufferedDir = null;
              this.bufferTimer = 0;
              this.inputDir(b);
            }
            break;
          }

          // Advance position
          this.px = nx;
          this.py = ny;

          // Directional arrow rail redirector (preserves midAirReady!)
          const cTx = Math.floor(this.px / TILE_PX);
          const cTy = Math.floor(this.py / TILE_PX);
          const centerTile = this.getTile(cTx, cTy);
          if (
            this.arrowCooldown <= 0 &&
            (centerTile === 'arrowU' ||
              centerTile === 'arrowD' ||
              centerTile === 'arrowL' ||
              centerTile === 'arrowR')
          ) {
            const nd: Dir =
              centerTile === 'arrowU'
                ? 'up'
                : centerTile === 'arrowD'
                ? 'down'
                : centerTile === 'arrowL'
                ? 'left'
                : 'right';
            this.dashDir = nd;
            this.px = (cTx + 0.5) * TILE_PX;
            this.py = (cTy + 0.5) * TILE_PX;
            this.dashSpeed = PHYSICS.ARROW_SPEED;
            this.arrowCooldown = PHYSICS.ARROW_COOLDOWN;
            this.audio.arrow();
            const av = DIR_VEC[nd];
            this.emitWindImpulse(this.px, this.py, av.x * 260, av.y * 260, 1.1, 0.4);
            this.spawnBurst(this.px, this.py, '#ffe36b', 10, true);
          }

          // Per-substep hazard sweep prevents high-speed tunneling
          if (this.checkHazardHits()) return;
        }
      }

      // Emit flying wind impulses for hanging cloths/vines/lanterns/spores
      this.flyWindTimer -= dt;
      if (this.flyWindTimer <= 0 && this.dashDir && !this.vestibuleGliding) {
        this.flyWindTimer = 0.055;
        const dv = DIR_VEC[this.dashDir];
        this.emitWindImpulse(this.px, this.py, dv.x * 160, dv.y * 160, 0.55, 0.34);
      }

      // Emit dash afterimages
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0 && this.dashDir && !this.reducedMotion) {
        this.afterimageTimer = 0.032;
        this.afterimages.push({
          x: this.px,
          y: this.py,
          dir: this.dashDir,
          attach: this.attach,
          facingRight: this.facingRight,
          turnFlash: this.turnFlashTimer > 0,
          life: 0.16,
          maxLife: 0.16,
        });
      }
    } else if (this.crumbleFalling) {
      // Release along the last grip normal. No acceleration in free space.
      const totalDist = this.crumbleFallVel * dt;
      const steps = Math.max(1, Math.ceil(totalDist / PHYSICS.MAX_SUBSTEP_PX));
      const sdt = dt / steps;
      const fallDir = this.crumbleFallDir;
      const fv = DIR_VEC[fallDir];
      for (let i = 0; i < steps; i++) {
        if (!this.crumbleFalling || this.dying) break;
        const nx = this.px + fv.x * this.crumbleFallVel * sdt;
        const ny = this.py + fv.y * this.crumbleFallVel * sdt;

        this.dashDir = fallDir;
        if (this.checkRoomExit(nx, ny)) return;
        this.dashDir = null;

        const tx = Math.floor((nx + fv.x * PHYSICS.PLAYER_HALF) / TILE_PX);
        const ty = Math.floor((ny + fv.y * PHYSICS.PLAYER_HALF) / TILE_PX);
        const hit = this.getTile(tx, ty);
        if (this.isTileBlocking(hit, tx, ty)) {
          if (fallDir === 'down') this.py = ty * TILE_PX - PHYSICS.PLAYER_HALF;
          else if (fallDir === 'up') this.py = (ty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
          else if (fallDir === 'right') this.px = tx * TILE_PX - PHYSICS.PLAYER_HALF;
          else this.px = (tx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;

          if (hit === 'crumble') {
            this.triggerCrumbleAt((tx + 0.5) * TILE_PX, (ty + 0.5) * TILE_PX);
          }
          this.attach = fallDir;
          this.crumbleFalling = false;
          this.crumbleFallVel = 0;
          this.midAirReady = true;
          this.squashX = 1.18;
          this.squashY = 0.82;
          this.animState = 'impact';
          this.animTimer = 0;
          this.audio.land();
          this.spawnBurst(this.px + fv.x * 10, this.py + fv.y * 10, '#e8d8b8', 5);
          break;
        }

        this.px = nx;
        this.py = ny;
        if (this.checkHazardHits()) return;
      }
    } else {
      // Stationary hazard check (timed traps, lasers, saws, projectiles, wisps)
      if (this.checkHazardHits()) return;
    }

    // Collectibles, shrines, waystones, runes, pedestals
    this.checkEntities();

    // Secondary motion
    this.updateWindImpulses(dt);
    this.updateTendrils(dt);
    this.updateParticles(dt);
    this.updateAfterimages(dt);

    // Contextual interact prompt
    const near = this.findNearestInteractable();
    if (near && !this.dialogueActive && !this.dying) {
      let label = isWaystoneKind(near.kind) ? '[E] REST' : '[E] TALK';
      if (near.kind === 'pedestal' && near.coreId) {
        label = this.save.placedCores.includes(near.coreId)
          ? 'SEATED'
          : this.save.cores.includes(near.coreId)
          ? `[E] SEAT ${coreDisplayName(near.coreId)}`
          : `NEEDS ${coreDisplayName(near.coreId)}`;
      }
      this.nearPrompt = {
        x: (near.tx + 0.5) * TILE_PX,
        y: (near.ty + 0.5) * TILE_PX,
        text: label,
      };
    } else {
      this.nearPrompt = null;
    }

    // Periodic HUD sync
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
    }
  }

  render(): void {
    if (!this.ctx) return;
    const density = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    const w = this.canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 768);
    const h = this.canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 448);
    // Bound full-screen backing stores on high-DPI displays. Physics stays at 120 Hz.
    const budget = this.lowPower ? 590000 : 1920000;
    const dpr = Math.min(density, 1.75, Math.sqrt(budget / Math.max(1, w * h)));
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);


    const deathProgress = this.dying
      ? clamp01(1 - this.dyingTimer / PHYSICS.DEATH_DURATION)
      : 0;
    const respawnProgress =
      this.respawnTimer > 0
        ? clamp01(1 - this.respawnTimer / PHYSICS.RESPAWN_ANIM)
        : 1;

    const warden = this.warden;
    const state: RenderState = {
      drawWarden: warden || this.trial.length ? ctx => {
        warden?.draw(ctx, this.reducedMotion);
        if (!this.trial.length) return;
        ctx.save();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#fff4b6';
        ctx.shadowColor = '#452040';
        ctx.shadowBlur = 3;
        for (const ring of this.trial) {
          if (this.trialHits.has(ring.id)) continue;
          ctx.beginPath();
          ctx.arc((ring.tx+.5)*TILE_PX,(ring.ty+.5)*TILE_PX,13,0,Math.PI*2);
          ctx.stroke();
        }
        ctx.restore();
      } : undefined,
      room: this.room,
      tiles: this.tiles,
      save: warden?.escaping ? {...this.save, cores: [...this.save.cores, warden.id]} : this.save,
      px: this.px,
      py: this.py,
      attach: this.attach,
      dashDir: this.dashDir,
      facingRight: this.facingRight,
      midAirReady: this.midAirReady,
      animState: this.animState,
      animTimer: this.animTimer,
      turnFlash: this.turnFlashTimer > 0,
      squashX: this.squashX,
      squashY: this.squashY,
      scarf: this.scarf,
      tendrils: this.tendrils,
      windImpulses: this.windImpulses,
      vestibuleActive: this.vestibuleActive,
      crumbleFalling: this.crumbleFalling,
      crumbleState: this.crumbleState,
      retractTraps: this.retractTraps,
      lasers: this.lasers,
      sentries: this.sentries,
      wisps: this.wisps,
      projectiles: this.projectiles,
      particles: this.particles,
      afterimages: this.afterimages,

      flashAlpha: this.reducedMotion ? Math.min(0.18, this.flashAlpha) : this.flashAlpha,
      flashColor: this.flashColor,
      time: this.time,
      nearPrompt: this.nearPrompt,
      lowPower: this.lowPower,
      reducedMotion: this.reducedMotion,
      dying: this.dying,
      deathProgress,
      respawnProgress,
      debugShowHitboxes: this.debugShowHitboxes,
      debugShowCoords: this.debugShowCoords,
    } as RenderState;

    this.renderer.render(this.ctx, w, h, state);
  }

  getDebugSnapshot(): DebugSnapshot {
    let activeParticles = 0;
    for (let i = 0; i < this.particles.length; i++) {
      if (this.particles[i].active) activeParticles++;
    }
    const sawCount = this.room.entities.filter((e) => e.kind === 'saw').length;
    return {
      roomId: this.room.id,
      biome: this.room.biome,
      px: Math.round(this.px * 100) / 100,
      py: Math.round(this.py * 100) / 100,
      tx: Math.floor(this.px / TILE_PX),
      ty: Math.floor(this.py / TILE_PX),
      attach: this.attach,
      dashDir: this.dashDir,
      midAirReady: this.midAirReady,
      hasMidAirTurn: this.save.hasMidAirTurn,
      animState: this.animState,
      deaths: this.save.deaths,
      fps: Math.round(this.fpsEstimate),
      particleCount: activeParticles,
      hazardCount:
        this.retractTraps.length +
        this.lasers.length +
        this.sentries.length +
        this.wisps.length +
        sawCount,
      bufferedDir: this.bufferedDir,
      dying: this.dying,
      vestibuleActive: this.vestibuleActive,
      crumbleFalling: this.crumbleFalling,
    };
  }

  getUnlockedWaystones(): Array<{ room: RoomDef; ent: RoomEntity }> {
    const out: Array<{ room: RoomDef; ent: RoomEntity }> = [];
    for (const r of WORLD_ROOMS) {
      for (const e of r.entities) {
        if (
          isWaystoneKind(e.kind) &&
          (this.save.unlockedGates.includes(e.id) || this.save.litLanterns.includes(e.id))
        ) {
          out.push({ room: r, ent: e });
        }
      }
    }
    return out;
  }

  getUnlockedMoongates(): Array<{ room: RoomDef; ent: RoomEntity }> {
    return this.getUnlockedWaystones();
  }

  // ---------------------------------------------------------------------------
  // Hazard Setup & Simulation
  // ---------------------------------------------------------------------------

  private rebuildRoomHazards(): void {
    this.retractTraps = [];
    this.lasers = [];
    this.sentries = [];
    this.wisps = [];

    let hasSpikeTile = false;
    for (let y = 0; y < this.tiles.length && !hasSpikeTile; y++) {
      const row = this.tiles[y];
      for (let x = 0; x < row.length; x++) {
        const t = row[x];
        if (t === 'spikeU' || t === 'spikeD' || t === 'spikeL' || t === 'spikeR') {
          hasSpikeTile = true;
          break;
        }
      }
    }

    let hasHazardEnt = false;
    for (const ent of this.room.entities) {
      if (ent.kind === 'retract_spike' || ent.kind === 'pressure_spike') {
        hasHazardEnt = true;
        this.retractTraps.push({
          ent,
          state: 'idle',
          clock: 0,
          extension: 0,
          triggerAge: 0,
        });
      } else if (ent.kind === 'laser') {
        hasHazardEnt = true;
        this.lasers.push({
          ent,
          state: 'idle',
          clock: 0,
          intensity: 0,
        });
      } else if (ent.kind === 'sentry') {
        hasHazardEnt = true;
        this.sentries.push({
          ent,
          clock: 0,
          state: 'idle',
        });
      } else if (ent.kind === 'wisp') {
        hasHazardEnt = true;
        this.wisps.push({
          ent,
          x: (ent.tx + 0.5) * TILE_PX,
          y: (ent.ty + 0.5) * TILE_PX,
          active: false,
          delay: WISP_DELAY,
          vx: 0, vy: 0,
        });
      } else if (ent.kind === 'saw') {
        hasHazardEnt = true;
      }
    }

    this.roomHasHazards = hasSpikeTile || hasHazardEnt;
    // Sync timed hazards silently to current global clock so room entry / respawn
    // never plays spurious idle->warn/active transition SFX.
    this.updateRetractTraps(0, true);
    this.updateLasers(0, true);
    this.updateSentries(0, true);
  }

  private updateRetractTraps(dt: number, silent = false): void {
    for (let i = 0; i < this.retractTraps.length; i++) {
      const tr = this.retractTraps[i];
      const prevState = tr.state;

      if (tr.ent.kind === 'retract_spike') {
        const period = Math.max(1.2, tr.ent.period ?? 2.4);
        const phase = tr.ent.phase ?? 0;
        const c = cyclePhase(this.time, period, phase);
        const warnDur = 0.42;
        const activeDur = 0.75;
        const recoverDur = Math.min(0.35, Math.max(0.2, period - warnDur - activeDur) * 0.4);
        const idleDur = Math.max(0.2, period - warnDur - activeDur - recoverDur);

        tr.clock = c;
        if (c < idleDur) {
          tr.state = 'idle';
          tr.extension = 0;
        } else if (c < idleDur + warnDur) {
          tr.state = 'warn';
          tr.extension = 0.14;
        } else if (c < idleDur + warnDur + activeDur) {
          tr.state = 'active';
          const a = c - (idleDur + warnDur);
          tr.extension = Math.min(1, 0.14 + (a / 0.07) * 0.86);
        } else {
          tr.state = 'recover';
          const r = c - (idleDur + warnDur + activeDur);
          tr.extension = Math.max(0, 1 - r / Math.max(0.05, recoverDur));
        }
      } else {
        // pressure_spike: proximity activated
        const ex = (tr.ent.tx + 0.5) * TILE_PX;
        const ey = (tr.ent.ty + 0.5) * TILE_PX;
        if (tr.state === 'idle') {
          tr.extension = 0;
          if (Math.hypot(this.px - ex, this.py - ey) <= PRESSURE_TRIGGER_DIST) {
            tr.state = 'warn';
            tr.triggerAge = 0;
          }
        } else if (tr.state === 'warn') {
          tr.triggerAge += dt;
          tr.extension = 0.15;
          if (tr.triggerAge >= 0.42) {
            tr.state = 'active';
            tr.triggerAge = 0;
          }
        } else if (tr.state === 'active') {
          tr.triggerAge += dt;
          tr.extension = Math.min(1, 0.15 + (tr.triggerAge / 0.07) * 0.85);
          if (tr.triggerAge >= 0.72) {
            tr.state = 'recover';
            tr.triggerAge = 0;
          }
        } else if (tr.state === 'recover') {
          tr.triggerAge += dt;
          tr.extension = Math.max(0, 1 - tr.triggerAge / 0.6);
          if (tr.triggerAge >= 0.6) {
            tr.state = 'idle';
            tr.triggerAge = 0;
            tr.extension = 0;
          }
        }
      }

      if (!silent && prevState !== tr.state) {
        if (tr.state === 'warn') this.audio.trapWarn();
        else if (tr.state === 'active') this.audio.trapFire();
      }
    }
  }

  private updateLasers(_dt: number, silent = false): void {
    for (let i = 0; i < this.lasers.length; i++) {
      const l = this.lasers[i];
      const prevState: HazardState = l.state;
      const period = Math.max(1.4, l.ent.period ?? 2.6);
      const phase = l.ent.phase ?? 0;
      const c = cyclePhase(this.time, period, phase);
      const warnDur = 0.65;
      const activeDur = 0.65;
      const recoverDur = 0.30;
      const idleDur = Math.max(0.2, period - warnDur - activeDur - recoverDur);

      l.clock = c;
      if (c < idleDur) {
        l.state = 'idle';
        l.intensity = 0;
      } else if (c < idleDur + warnDur) {
        l.state = 'warn';
        l.intensity = (c - idleDur) / warnDur * 0.35;
      } else if (c < idleDur + warnDur + activeDur) {
        l.state = 'active';
        const a = c - (idleDur + warnDur);
        l.intensity = Math.min(1, 0.45 + (a / 0.08) * 0.55);
      } else {
        l.state = 'recover';
        const r = c - (idleDur + warnDur + activeDur);
        l.intensity = Math.max(0, 1 - r / recoverDur);
      }

      if (!silent && prevState !== l.state && l.state === 'active') {
        this.audio.laserFire();
      }
    }
  }

  private updateSentries(_dt: number, silent = false): void {
    for (let i = 0; i < this.sentries.length; i++) {
      const s = this.sentries[i];
      const prevState = s.state;
      const period = Math.max(1.4, s.ent.period ?? 2.4);
      const phase = s.ent.phase ?? 0;
      const c = cyclePhase(this.time, period, phase);
      const warnDur = 0.40;
      const activeDur = 0.22;
      const idleDur = Math.max(0.4, period - warnDur - activeDur);

      s.clock = c;
      if (c < idleDur) {
        s.state = 'idle';
      } else if (c < idleDur + warnDur) {
        s.state = 'warn';
      } else {
        s.state = 'active';
      }

      if (!silent && prevState === 'warn' && s.state === 'active') {
        this.fireSentry(s.ent);
      }
    }
  }

  private fireSentry(ent: RoomEntity): void {
    const dir: Dir = ent.side ?? 'right';
    const v = DIR_VEC[dir];
    const sx = (ent.tx + 0.5) * TILE_PX + v.x * 12;
    const sy = (ent.ty + 0.5) * TILE_PX + v.y * 12;
    this.spawnProjectile(sx, sy, v.x * SENTRY_PROJ_SPEED, v.y * SENTRY_PROJ_SPEED, ent.id);
    this.audio.sentryFire();
    this.spawnBurst(sx, sy, '#ffb35c', 5);
  }

  private updateProjectiles(dt: number): void {
    const maxW = this.room.cols * TILE_PX;
    const maxH = this.room.rows * TILE_PX;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0 || p.x >= maxW || p.y < 0 || p.y >= maxH) {
        p.active = false;
        continue;
      }
      const tx = Math.floor(p.x / TILE_PX);
      const ty = Math.floor(p.y / TILE_PX);
      if (this.isTileBlocking(this.getTile(tx, ty), tx, ty)) {
        p.active = false;
        this.spawnBurst(p.x, p.y, '#ff8f52', 5);
      }
    }
  }

  private updateWisps(dt: number): void {
    if (this.wisps.length === 0) return;


    for (let i = 0; i < this.wisps.length; i++) {
      const w = this.wisps[i];
      if (!w.active) {
        if (Math.hypot(this.px - this.roomEntryX, this.py - this.roomEntryY) > WISP_WAKE_DIST) {
          w.active = true;
          w.delay = WISP_DELAY;
          this.audio.wispWake();
          this.spawnBurst(w.x, w.y, '#6cf2ff', 10);
        }
        continue;
      }

      if (w.delay > 0) {
        w.delay -= dt;
        continue;
      }
      // Spectral seekers cross masonry. Their inertia leaves a dodge window.
      const dx=this.px-w.x, dy=this.py-w.y;
      const speed=WISP_SPEED/Math.max(1,Math.hypot(dx,dy));
      const steering=1-Math.exp(-3.9*dt);
      w.vx+=(dx*speed-w.vx)*steering;
      w.vy+=(dy*speed-w.vy)*steering;
      w.x+=w.vx*dt;
      w.y+=w.vy*dt;
    }
  }

  private updateCrumbles(dt: number): void {
    for (const [key, st] of this.crumbleState) {
      if (!st.broken && st.timer > 0) {
        st.timer -= dt;
        if (st.timer <= 0) {
          st.broken = true;
          st.timer = PHYSICS.CRUMBLE_RESPAWN;
          const [tx, ty] = key.split(',').map(Number);
          const cx = (tx + 0.5) * TILE_PX;
          const cy = (ty + 0.5) * TILE_PX;
          this.audio.crumble();
          this.spawnCrumbleChips(cx, cy);

          // If VESP is attached to this crumbling block, grant coyote launch window then fall!
          if (!this.dashDir && !this.dying && !this.crumbleFalling) {
            const av = DIR_VEC[this.attach];
            const toTileX = cx - this.px;
            const toTileY = cy - this.py;
            const normalDist = toTileX * av.x + toTileY * av.y;
            const tangentDist = Math.abs(toTileX * av.y - toTileY * av.x);
            if (
              tangentDist <= TILE_PX * 0.65 &&
              normalDist >= 0 &&
              normalDist <= TILE_PX * 0.5 + PHYSICS.PLAYER_HALF + 8
            ) {
              this.crumbleCoyoteTimer = PHYSICS.CRUMBLE_COYOTE;
              this.crumbleFallPending = true;
            }
          }
        }
      } else if (st.broken && st.timer > 0) {
        st.timer -= dt;
        if (st.timer <= 0) {
          const [tx, ty] = key.split(',').map(Number);
          const overlapX = Math.abs(this.px - (tx + 0.5) * TILE_PX) < TILE_PX * 0.5 + PHYSICS.PLAYER_HALF;
          const overlapY = Math.abs(this.py - (ty + 0.5) * TILE_PX) < TILE_PX * 0.5 + PHYSICS.PLAYER_HALF;
          if (overlapX && overlapY) {
            st.timer = 0.12;
          } else {
            this.crumbleState.delete(key);
          }
        }
      }
    }
  }

  private checkHazardHits(): boolean {
    if (this.invincible || this.dying) return false;

    // 1. Static spikes (forgiving tooth geometry)
    const offsets: ReadonlyArray<[number, number]> = [
      [-6, -6],
      [6, -6],
      [-6, 6],
      [6, 6],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy] = offsets[i];
      const tx = Math.floor((this.px + ox) / TILE_PX);
      const ty = Math.floor((this.py + oy) / TILE_PX);
      const t = this.getTile(tx, ty);
      if (t === 'spikeU' || t === 'spikeD' || t === 'spikeL' || t === 'spikeR') {
        const x = this.px + ox - (tx + 0.5) * TILE_PX;
        const y = this.py + oy - (ty + 0.5) * TILE_PX;
        const depth = t === 'spikeU' ? y : t === 'spikeD' ? -y : t === 'spikeL' ? x : -x;
        const across = t === 'spikeU' || t === 'spikeD' ? x : y;
        if (depth >= 0 && Math.abs(Math.abs(across) - 8) <= 2 + (depth * 6) / 16) {
          this.die();
          return true;
        }
      }
    }

    // 2. Moving saws
    for (let i = 0; i < this.room.entities.length; i++) {
      const ent = this.room.entities[i];
      if (ent.kind !== 'saw') continue;
      const ex = (ent.tx + 0.5) * TILE_PX;
      const ey = (ent.ty + 0.5) * TILE_PX;
      const wave = Math.sin(this.time * (ent.speed ?? 1.5)) * (ent.range ?? 0) * TILE_PX;
      const sx = ex + (ent.dx ?? 0) * wave;
      const sy = ey + (ent.dy ?? 0) * wave;
      if (Math.hypot(this.px - sx, this.py - sy) < PHYSICS.SAW_HIT_RADIUS) {
        this.die();
        return true;
      }
    }

    // 3. Retractable & pressure spikes
    for (let i = 0; i < this.retractTraps.length; i++) {
      const tr = this.retractTraps[i];
      if (tr.state !== 'active' || tr.extension <= 0.5) continue;
      const cx = (tr.ent.tx + 0.5) * TILE_PX;
      const cy = (tr.ent.ty + 0.5) * TILE_PX;
      const side: Dir = tr.ent.side ?? 'down';
      const bladeLen = tr.extension * 22;
      const dx = this.px - cx;
      const dy = this.py - cy;

      let hit = false;
      if (side === 'down' || side === 'up') {
        // Forgiving centered box along blade face
        const inX = Math.abs(dx) < 11 + PHYSICS.PLAYER_HALF * 0.55;
        const inY = Math.abs(dy) < bladeLen * 0.55 + PHYSICS.PLAYER_HALF * 0.45;
        hit = inX && inY;
      } else {
        const inY = Math.abs(dy) < 11 + PHYSICS.PLAYER_HALF * 0.55;
        const inX = Math.abs(dx) < bladeLen * 0.55 + PHYSICS.PLAYER_HALF * 0.45;
        hit = inX && inY;
      }
      if (hit) {
        this.die();
        return true;
      }
    }

    // 4. Active lasers
    for (let i = 0; i < this.lasers.length; i++) {
      const l = this.lasers[i];
      if (l.state !== 'active') continue;
      const x1 = (l.ent.tx + 0.5) * TILE_PX;
      const y1 = (l.ent.ty + 0.5) * TILE_PX;
      const x2 = ((l.ent.endTx ?? l.ent.tx) + 0.5) * TILE_PX;
      const y2 = ((l.ent.endTy ?? l.ent.ty) + 0.5) * TILE_PX;
      if (pointToSegmentDist(this.px, this.py, x1, y1, x2, y2) < 10) {
        this.die();
        return true;
      }
    }

    // 5. Sentry projectiles
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      if (Math.hypot(this.px - p.x, this.py - p.y) < 12) {
        p.active = false;
        this.die();
        return true;
      }
    }

    // 6. Echo seeker wisps
    for (let i = 0; i < this.wisps.length; i++) {
      const w = this.wisps[i];
      if (!w.active || w.delay>0) continue;
      if (Math.hypot(this.px - w.x, this.py - w.y) < WISP_HIT_RADIUS) {
        this.die();
        return true;
      }
    }

    return false;
  }

  // ---------------------------------------------------------------------------
  // Entities, Collectibles & Exits
  // ---------------------------------------------------------------------------

  private checkEntities(): void {
    for (let i = 0; i < this.room.entities.length; i++) {
      const ent = this.room.entities[i];
      if (
        ent.kind === 'saw' ||
        ent.kind === 'retract_spike' ||
        ent.kind === 'pressure_spike' ||
        ent.kind === 'laser' ||
        ent.kind === 'sentry' ||
        ent.kind === 'wisp'
      ) {
        continue;
      }

      const ex = (ent.tx + 0.5) * TILE_PX;
      const ey = (ent.ty + 0.5) * TILE_PX;
      const dist = Math.hypot(this.px - ex, this.py - ey);

      if (ent.id === this.lastRuneId && dist > 40) {
        this.lastRuneId = null;
      }
      if (dist > PHYSICS.PICKUP_RADIUS) continue;

      if (ent.kind === 'coin') this.touchTrial(ent.id);
      if (ent.kind === 'coin' && !this.save.coins.includes(ent.id)) {
        this.save.coins.push(ent.id);
        if (this.save.health < MAX_HEALTH && this.save.coins.length % COINS_PER_HEART === 0) {
          this.save.health++;
          this.spawnBurst(ex, ey, '#91f0d8', 9, true);
          this.cb.onBottomToast('Five coins restored one heart');
        }
        this.audio.coin();
        this.spawnBurst(ex, ey, '#ffe066', 7);
        if (this.save.coins.length >= TOTAL_COINS) {
          this.unlockAchievement('all_coins');
        }
        this.persist();
        this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      } else if (ent.kind === 'relic' && !this.save.relics.includes(ent.id)) {
        this.save.relics.push(ent.id);
        if (this.extAudio.memoryShard) this.extAudio.memoryShard();
        else this.audio.relic();
        this.flash('#f5d590', 0.28);
        this.animState = 'collect';
        this.animTimer = 0;
        this.spawnBurst(ex, ey, '#f2ca78', 18, true);
        const frag = FRAGMENT_BY_RELIC[ent.id];
        if (frag) {
          this.cb.onBottomToast(
            `MEMORY SHARD · ${frag.title.toUpperCase()} (${this.save.relics.length}/${TOTAL_RELICS})`,
          );
        } else {
          this.cb.onBottomToast(`MEMORY SHARD ${this.save.relics.length}/${TOTAL_RELICS}`);
        }
        if (this.save.relics.length >= 1) this.unlockAchievement('first_relic');
        if (this.save.relics.length >= TOTAL_RELICS) {
          this.unlockAchievement('all_relics');
        }
        this.persist(true);
        this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      } else if (ent.kind === 'core' && ent.coreId && !this.save.cores.includes(ent.coreId)) {
        if (!this.warden || this.warden.escaping) continue;
        this.warden.take();
        this.audio.core();
        this.flash('#ffe680', 0.3);
        this.spawnBurst(ex, ey, '#6cf2ff', 24, true);
        this.cb.onBottomToast(ent.coreId === 'lunar' ? 'Escape through the top or bottom opening' : 'Outrun the ink · dash left');
        this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      } else if (ent.kind === 'key' && !this.save.keys.includes(ent.pair ?? ent.id)) {
        this.save.keys.push(ent.pair ?? ent.id);
        this.audio.key();
        this.spawnBurst(ex, ey, '#ffe26a', 14);
        this.cb.onBottomToast('BRASS KEY ACQUIRED');
        this.persist(true);
        this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      } else if (isWaystoneKind(ent.kind)) {
        const newlyAwakened = this.markWaystoneAwakened(ent.id);
        const changedSpawn =
          this.save.roomId !== this.room.id ||
          this.save.spawnTx !== ent.tx ||
          this.save.spawnTy !== ent.ty ||
          this.save.spawnAttach !== 'down';
        if (newlyAwakened || changedSpawn) {
          this.save.roomId = this.room.id;
          this.save.spawnTx = ent.tx;
          this.save.spawnTy = ent.ty;
          this.save.spawnAttach = 'down';
        }
        if (newlyAwakened) {
          if (this.extAudio.waystoneAwaken) this.extAudio.waystoneAwaken();
          else this.audio.unlockSfx();
          this.flash('#f7e4aa', 0.28);
          this.spawnBurst(ex, ey, '#f7dc94', 20, true);
          this.spawnBurst(ex, ey, '#fff8e6', 10, true);
          const wayName = (ent.gateName ?? this.room.name).toUpperCase();
          this.cb.onBottomToast(`WAYSTONE AWAKENED · ${wayName}`);
          this.persist(true);
        } else if (changedSpawn) {
          this.persist(false);
        }
      } else if (ent.kind === 'shrine_turn' && !this.save.hasMidAirTurn) {
        // A pickup never changes a trajectory or the last physical checkpoint.
        this.save.hasMidAirTurn = true;
        this.midAirReady = true;
        this.turnFlashTimer = 0.45;
        this.audio.unlockSfx();
        this.spawnBurst(ex, ey, '#97f5ed', 12, true);
        this.unlockAchievement('midair_turn');
        this.persist(true);
        this.cb.onUnlock('turn');
        this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
      } else if (
        (ent.kind === 'rune_red' || ent.kind === 'rune_jade') &&
        this.dashDir !== null &&
        this.runeCooldown <= 0 &&
        this.lastRuneId !== ent.id
      ) {
        const dest = this.room.entities.find(
          (e) =>
            e.kind === ent.kind &&
            e.id !== ent.id &&
            (ent.pair ? e.pair === ent.pair : true),
        );
        if (dest) {
          const tint = ent.kind === 'rune_red' ? '#ff6452' : '#5be6b4';
          this.spawnBurst(ex, ey, tint, 14);
          this.px = (dest.tx + 0.5) * TILE_PX;
          this.py = (dest.ty + 0.5) * TILE_PX;
          this.lastRuneId = dest.id;
          this.runeCooldown = Math.max(PHYSICS.RUNE_COOLDOWN, 0.48);
          this.midAirReady = true;
          this.resetTendrils();
          this.audio.warp();
          this.spawnBurst(this.px, this.py, tint, 14);
        }
      } else if (
        ent.kind === 'pedestal' &&
        ent.coreId &&
        this.save.cores.includes(ent.coreId) &&
        !this.save.placedCores.includes(ent.coreId) &&
        dist < 20
      ) {
        this.tryPlaceCore(ent);
      }
    }
  }

  private findNearestInteractable(): RoomEntity | null {
    let best: RoomEntity | null = null;
    let bestDist: number = PHYSICS.INTERACT_RADIUS;
    for (let i = 0; i < this.room.entities.length; i++) {
      const ent = this.room.entities[i];
      const canRest = isWaystoneKind(ent.kind) && this.save.health < MAX_HEALTH &&
        !this.dashDir && !this.crumbleFalling && !this.crumbleFallPending &&
        this.save.unlockedGates.includes(ent.id);
      if (canRest || ent.kind.startsWith('npc_') || ent.kind === 'pedestal') {
        const d = Math.hypot(
          this.px - (ent.tx + 0.5) * TILE_PX,
          this.py - (ent.ty + 0.5) * TILE_PX,
        );
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
    }
    return best;
  }

  private markWaystoneAwakened(id: string): boolean {
    let isNew = false;
    if (!this.save.unlockedGates.includes(id)) {
      this.save.unlockedGates.push(id);
      isNew = true;
    }
    if (!this.save.litLanterns.includes(id)) {
      this.save.litLanterns.push(id);
      isNew = true;
    }
    return isNew;
  }

  private checkRoomExit(nx: number, ny: number): boolean {
    const dir = this.dashDir;
    if (!dir) return false;
    const w = this.room.cols * TILE_PX;
    const h = this.room.rows * TILE_PX;
    const pad = PHYSICS.EXIT_TRIGGER_PX;
    const crossed =
      dir === 'right'
        ? nx > w - pad
        : dir === 'left'
        ? nx < pad
        : dir === 'up'
        ? ny < pad
        : ny > h - pad;
    if (!crossed) return false;

    const tx = Math.floor(this.px / TILE_PX);
    const ty = Math.floor(this.py / TILE_PX);
    const lane = dir === 'up' || dir === 'down' ? tx : ty;

    for (let i = 0; i < this.room.exits.length; i++) {
      const ex = this.room.exits[i];
      if (ex.dir !== dir || lane < ex.from || lane > ex.to) continue;

      if (!this.diedInCurrentRoom && this.roomHasHazards) {
        this.unlockAchievement('no_death_room');
      }
      this.entryDir = dir;
      if (this.warden?.escaping) {
        this.save.cores.push(this.warden.id);
        this.unlockAchievement('first_core');
        this.cb.onBottomToast(this.warden.seal.name + ' silenced · ' + this.save.cores.length + '/3');
        this.audio.core();
      }
      this.crossings++;
      this.loadRoom(ex.targetRoom, ex.targetTx, ex.targetTy, ex.targetAttach ?? OPP_DIR[dir], true);

      // MANDATORY DOORWAY VESTIBULE BRAKE — NEVER blast across 2-3 rooms!
      this.vestibuleActive = true;
      this.vestibuleTimer = 0;
      this.vestibuleInputLock = PHYSICS.VESTIBULE_LOCK_INPUT;
      this.vestibuleTargetAttach = ex.targetAttach;
      this.bufferedDir = null;
      this.bufferTimer = 0;
      this.midAirReady = true;

      const targetAttach = ex.targetAttach;
      const attachVec = targetAttach ? DIR_VEC[targetAttach] : null;
      const hasExplicitSurface =
        !!targetAttach &&
        this.isTileBlocking(
          this.getTile(ex.targetTx + attachVec!.x, ex.targetTy + attachVec!.y),
          ex.targetTx + attachVec!.x,
          ex.targetTy + attachVec!.y,
        );

      if (hasExplicitSurface && targetAttach) {
        // Snap cleanly onto the explicit arrival surface with a soft cushion settle
        const atx = ex.targetTx + attachVec!.x;
        const aty = ex.targetTy + attachVec!.y;
        if (targetAttach === 'down') this.py = aty * TILE_PX - PHYSICS.PLAYER_HALF;
        else if (targetAttach === 'up') this.py = (aty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
        else if (targetAttach === 'right') this.px = atx * TILE_PX - PHYSICS.PLAYER_HALF;
        else this.px = (atx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;

        this.attach = targetAttach;
        this.dashDir = null;
        this.vestibuleGliding = false;
        this.vestibuleOriginX = this.px;
        this.vestibuleOriginY = this.py;
        this.px -= DIR_VEC[dir].x * 18;
        this.py -= DIR_VEC[dir].y * 18;
        this.squashX = targetAttach === 'down' || targetAttach === 'up' ? 1.14 : 0.9;
        this.squashY = targetAttach === 'down' || targetAttach === 'up' ? 0.86 : 1.1;
        this.animState = 'room_enter';
        this.animTimer = 0;
        this.resetTendrils();
        this.emitWindImpulse(this.px, this.py, DIR_VEC[dir].x * 90, DIR_VEC[dir].y * 90, 0.75, 0.36);
        if (this.extAudio.vestibuleBrake) this.extAudio.vestibuleBrake();
        else this.audio.land();
      } else {
        // Glide gracefully up to PHYSICS.VESTIBULE_MAX_TILES and brake onto the first solid/receiving surface
        this.vestibuleOriginX = this.px;
        this.vestibuleOriginY = this.py;
        this.dashDir = dir;
        this.dashSpeed = PHYSICS.VESTIBULE_BRAKE_SPEED;
        this.vestibuleGliding = true;
        this.animState = 'room_enter';
        this.animTimer = 0;
        this.emitWindImpulse(this.px, this.py, DIR_VEC[dir].x * 120, DIR_VEC[dir].y * 120, 0.65, 0.35);
        if (this.extAudio.vestibuleBrake) this.extAudio.vestibuleBrake();
        else this.audio.warp();
      }
      return true;
    }
    return false;
  }

  private tryAttachNearbyVestibuleSurface(travelDir: Dir, searchWide: boolean): Dir | null {
    const cx = Math.floor(this.px / TILE_PX);
    const cy = Math.floor(this.py / TILE_PX);
    const candidates: Dir[] = [];
    if (this.vestibuleTargetAttach) candidates.push(this.vestibuleTargetAttach);
    for (const d of ['down', 'left', 'right', 'up'] as Dir[]) {
      if (!candidates.includes(d)) candidates.push(d);
    }

    // First check immediate adjacent tile (within 1 tile perpendicular)
    for (const side of candidates) {
      if (!searchWide && side === OPP_DIR[travelDir]) continue;
      const sv = DIR_VEC[side];
      const ntx = cx + sv.x;
      const nty = cy + sv.y;
      if (this.isTileBlocking(this.getTile(ntx, nty), ntx, nty)) {
        if (side === 'down') this.py = nty * TILE_PX - PHYSICS.PLAYER_HALF;
        else if (side === 'up') this.py = (nty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
        else if (side === 'right') this.px = ntx * TILE_PX - PHYSICS.PLAYER_HALF;
        else this.px = (ntx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
        return side;
      }
    }

    // On max-distance settle, pull gently toward nearest solid floor/wall within 2 tiles
    if (searchWide) {
      let bestDist = Infinity;
      let bestSide: Dir | null = null;
      let bestX = this.px;
      let bestY = this.py;
      for (const side of candidates) {
        const sv = DIR_VEC[side];
        for (let step = 1; step <= 2; step++) {
          const ntx = cx + sv.x * step;
          const nty = cy + sv.y * step;
          if (ntx < 0 || ntx >= this.room.cols || nty < 0 || nty >= this.room.rows) continue;
          if (!this.isTileBlocking(this.getTile(ntx, nty), ntx, nty)) continue;
          // Prefer floor ('down') slightly so VESP settles naturally
          const bias = side === 'down' ? -0.35 : 0;
          const score = step + bias;
          if (score < bestDist) {
            bestDist = score;
            bestSide = side;
            bestX = this.px;
            bestY = this.py;
            if (side === 'down') bestY = nty * TILE_PX - PHYSICS.PLAYER_HALF;
            else if (side === 'up') bestY = (nty + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
            else if (side === 'right') bestX = ntx * TILE_PX - PHYSICS.PLAYER_HALF;
            else bestX = (ntx + 1) * TILE_PX + PHYSICS.PLAYER_HALF;
          }
          break;
        }
      }
      if (bestSide) {
        this.px = bestX;
        this.py = bestY;
        return bestSide;
      }
    }
    return null;
  }

  private finishVestibuleSettle(attachSide: Dir): void {
    this.attach = attachSide;
    this.dashDir = null;
    this.vestibuleGliding = false;
    this.vestibuleInputLock = Math.max(this.vestibuleInputLock, 0.08);
    this.bufferedDir = null;
    this.bufferTimer = 0;
    this.midAirReady = true;
    this.squashX = attachSide === 'down' || attachSide === 'up' ? 1.14 : 0.88;
    this.squashY = attachSide === 'down' || attachSide === 'up' ? 0.86 : 1.12;
    this.animState = this.getIdleAnimState();
    this.animTimer = 0;
    this.emitWindImpulse(
      this.px,
      this.py,
      -DIR_VEC[attachSide].x * 75,
      -DIR_VEC[attachSide].y * 75,
      0.65,
      0.34,
    );
    this.spawnBurst(
      this.px + DIR_VEC[attachSide].x * 9,
      this.py + DIR_VEC[attachSide].y * 9,
      '#e8dcc2',
      4,
    );
    if (this.extAudio.vestibuleBrake) this.extAudio.vestibuleBrake();
    else this.audio.land();
  }

  // ---------------------------------------------------------------------------
  // Death, Achievements, Tile Queries
  // ---------------------------------------------------------------------------

  private die(): void {
    if (this.dying) return;
    this.save.deaths++;
    this.save.health--;
    if (this.save.health === 0) {
      // Reopen every sanctum and pedestal before checkpointing, including postgame.
      const lost = this.save.cores.length + this.save.relics.length;
      this.save.cores = [];
      this.save.placedCores = [];
      this.save.relics = [];
      this.save.victory = false;
      this.victoryPending = false;
      this.save.seenDialogues = this.save.seenDialogues.filter(id => id !== 'last-chime');
      this.cb.onBottomToast(lost ? 'Cores and shards returned to their rooms. Coins kept.' : 'Hearts spent. Coins kept.');
    }
    this.diedInCurrentRoom = true;
    this.dying = true;
    this.dyingTimer = PHYSICS.DEATH_DURATION;
    this.dashDir = null;
    this.bufferedDir = null;
    this.bufferTimer = 0;
    this.turnFlashTimer = 0;
    this.vestibuleActive = false;
    this.vestibuleGliding = false;
    this.vestibuleTimer = 0;
    this.vestibuleInputLock = 0;
    this.crumbleCoyoteTimer = 0;
    this.crumbleFallPending = false;
    this.crumbleFalling = false;
    this.crumbleFallVel = 0;
    this.hitStop = 0;
    this.animState = 'dead';
    this.animTimer = 0;
    this.flash('#ff6452', 0.09);
    this.audio.death();
    this.spawnDeathShards(this.px, this.py);
    this.persist();
    this.cb.onHudUpdate(this.save, this.room, this.midAirReady);
  }

  private getTile(tx: number, ty: number): TileKind {
    if (ty < 0 || ty >= this.room.rows || tx < 0 || tx >= this.room.cols) {
      const dir: Dir =
        tx < 0 ? 'left' : tx >= this.room.cols ? 'right' : ty < 0 ? 'up' : 'down';
      const lane = dir === 'up' || dir === 'down' ? tx : ty;
      return this.room.exits.some((e) => e.dir === dir && lane >= e.from && lane <= e.to)
        ? 'empty'
        : 'solid';
    }
    return this.tiles[ty][tx];
  }

  private seatOnSurface(): void {
    // Spawn against the actual surface, including after loading a save or dying.
    const normal = DIR_VEC[this.attach];
    const sx = Math.floor(this.px / TILE_PX) + normal.x;
    const sy = Math.floor(this.py / TILE_PX) + normal.y;
    if (this.isTileBlocking(this.getTile(sx, sy), sx, sy)) {
      this.px += normal.x * (TILE_PX / 2 - PHYSICS.PLAYER_HALF);
      this.py += normal.y * (TILE_PX / 2 - PHYSICS.PLAYER_HALF);
    }
  }

  private isSolidInDir(dir: Dir): boolean {
    const v = DIR_VEC[dir];
    const tx = Math.floor((this.px + v.x * (PHYSICS.PLAYER_HALF + 4)) / TILE_PX);
    const ty = Math.floor((this.py + v.y * (PHYSICS.PLAYER_HALF + 4)) / TILE_PX);
    return this.isTileBlocking(this.getTile(tx, ty), tx, ty);
  }

  private isTileBlocking(t: TileKind, tx: number, ty: number): boolean {
    if (t === 'solid' || t === 'trim' || t === 'crate' || t === 'bounce') return true;
    if (t === 'crumble') {
      return !this.crumbleState.get(`${tx},${ty}`)?.broken;
    }
    if (t === 'keyblock') {
      const link = this.room.keyTiles?.find((k) => k.tx === tx && k.ty === ty);
      return !(link && this.save.keys.includes(link.pair));
    }
    return false;
  }

  private deflectWedge(dir: Dir, wedge: TileKind): Dir | null {
    if (wedge === 'wedgeNE') return dir === 'left' ? 'up' : dir === 'down' ? 'right' : null;
    if (wedge === 'wedgeNW') return dir === 'right' ? 'up' : dir === 'down' ? 'left' : null;
    if (wedge === 'wedgeSE') return dir === 'left' ? 'down' : dir === 'up' ? 'right' : null;
    if (wedge === 'wedgeSW') return dir === 'right' ? 'down' : dir === 'up' ? 'left' : null;
    return null;
  }

  private triggerCrumbleAt(x: number, y: number): void {
    const tx = Math.floor(x / TILE_PX);
    const ty = Math.floor(y / TILE_PX);
    if (this.getTile(tx, ty) === 'crumble') {
      const key = `${tx},${ty}`;
      if (!this.crumbleState.has(key)) {
        this.crumbleState.set(key, { timer: PHYSICS.CRUMBLE_WARN, broken: false });
      }
    }
  }

  private getIdleAnimState(): PlayerAnimState {
    if (this.attach === 'up') return 'idle_ceil';
    if (this.attach === 'left') return 'idle_left';
    if (this.attach === 'right') return 'idle_right';
    return 'idle_floor';
  }

  private unlockAchievement(id: string): void {
    if (this.save.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.save.achievements.push(id);
    this.audio.achievement();
    this.cb.onAchievement(def.title, def.desc);
  }

  private flash(color: string, alpha: number): void {
    this.flashColor = color;
    this.flashAlpha = alpha;
  }

  // ---------------------------------------------------------------------------
  // 6 Procedural Verlet/IK Hair-Tendrils + Wind Impulses
  // ---------------------------------------------------------------------------

  private initTendrils(): void {
    this.tendrils = [];
    for (let s = 0; s < PHYSICS.TENDRIL_COUNT; s++) {
      const spec = TENDRIL_SPECS[s % TENDRIL_SPECS.length];
      const nodes: ScarfNode[] = [];
      for (let i = 0; i < PHYSICS.TENDRIL_NODES; i++) {
        nodes.push({ x: this.px, y: this.py, ox: this.px, oy: this.py });
      }
      this.tendrils.push({
        nodes,
        gripX: this.px,
        gripY: this.py,
        gripping: false,
        lengthScale: spec.lengthScale,
        width: spec.width,
        tint: spec.tint,
        phase: spec.phase,
      });
    }
  }

  private getTendrilPin(index: number): { x: number; y: number } {
    const spread = (index - (PHYSICS.TENDRIL_COUNT - 1) * 0.5) * 1.45;
    if (this.dashDir) {
      const v = DIR_VEC[this.dashDir];
      return {
        x: this.px - v.x * 4.5 + v.y * spread,
        y: this.py - v.y * 4.5 - v.x * spread,
      };
    }
    const av = DIR_VEC[this.attach];
    const tx = av.y;
    const ty = -av.x;
    const face = this.facingRight ? 1 : -1;
    return {
      x: this.px - av.x * 4.5 + tx * (spread + face * 1.2),
      y: this.py - av.y * 4.5 + ty * (spread + face * 1.2),
    };
  }

  private syncLegacyScarf(): void {
    if (this.tendrils.length === 0) return;
    const src = this.tendrils[0].nodes;
    for (let i = 0; i < Math.min(this.scarf.length, src.length); i++) {
      this.scarf[i].x = src[i].x;
      this.scarf[i].y = src[i].y;
      this.scarf[i].ox = src[i].ox;
      this.scarf[i].oy = src[i].oy;
    }
  }

  private resetTendrils(): void {
    const backDir = this.facingRight ? -1 : 1;
    for (let s = 0; s < this.tendrils.length; s++) {
      const strand = this.tendrils[s];
      const pin = this.getTendrilPin(s);
      const seg = TENDRIL_SEG_LEN * strand.lengthScale;
      strand.gripping = false;
      for (let i = 0; i < strand.nodes.length; i++) {
        const x = pin.x + backDir * i * seg * 0.65;
        const y = pin.y - i * 1.1 + (s - 2.5) * 0.5;
        const n = strand.nodes[i];
        n.x = x;
        n.y = y;
        n.ox = x;
        n.oy = y;
      }
    }
    this.wasGrippingTendrils = false;
    this.syncLegacyScarf();
  }

  private whipTendrilsOnTurn(newDir: Dir): void {
    const dv = DIR_VEC[newDir];
    const px = -dv.y;
    const py = dv.x;
    for (let s = 0; s < this.tendrils.length; s++) {
      const strand = this.tendrils[s];
      strand.gripping = false;
      const side = s % 2 === 0 ? 1 : -1;
      for (let i = 1; i < strand.nodes.length; i++) {
        const n = strand.nodes[i];
        // Inject sharp perpendicular velocity whip via previous Verlet pos
        const impulse = (10 + i * 3.8) * side;
        n.ox = n.x - (px * impulse - dv.x * (6 + i * 1.6));
        n.oy = n.y - (py * impulse - dv.y * (6 + i * 1.6));
      }
    }
  }

  private computeTendrilGrip(index: number): { x: number; y: number } | null {
    const spec = TENDRIL_SPECS[index % TENDRIL_SPECS.length];
    if (!spec.grips) return null;
    const av = DIR_VEC[this.attach];
    const tx = av.y;
    const ty = -av.x;
    const face = this.facingRight ? 1 : -1;
    const offset = spec.spread * face;

    // Probe along attach normal (up to +10px covers both flush landings and centered tile spawns)
    const tangentX = this.px + tx * offset;
    const tangentY = this.py + ty * offset;
    let gtx = Math.floor((tangentX + av.x * (PHYSICS.PLAYER_HALF + 4)) / TILE_PX);
    let gty = Math.floor((tangentY + av.y * (PHYSICS.PLAYER_HALF + 4)) / TILE_PX);
    if (!this.isTileBlocking(this.getTile(gtx, gty), gtx, gty)) {
      gtx = Math.floor((tangentX + av.x * (PHYSICS.PLAYER_HALF + 10)) / TILE_PX);
      gty = Math.floor((tangentY + av.y * (PHYSICS.PLAYER_HALF + 10)) / TILE_PX);
      if (!this.isTileBlocking(this.getTile(gtx, gty), gtx, gty)) {
        return null;
      }
    }

    // Exact surface edge coordinate on the solid tile face
    let gx = tangentX;
    let gy = tangentY;
    if (this.attach === 'down') gy = gty * TILE_PX;
    else if (this.attach === 'up') gy = (gty + 1) * TILE_PX;
    else if (this.attach === 'right') gx = gtx * TILE_PX;
    else gx = (gtx + 1) * TILE_PX;

    return { x: gx, y: gy };
  }

  private updateTendrils(dt: number): void {
    if (this.tendrils.length === 0) return;

    const backDir = this.facingRight ? -1 : 1;
    const driftScale = this.reducedMotion ? 0.15 : 1;
    const dtSq = dt * dt;
    const attached = !this.dashDir && !this.crumbleFalling && !this.dying;
    const av = DIR_VEC[this.attach];
    const turnWhip = this.turnFlashTimer > 0;
    let anyGripping = false;

    for (let s = 0; s < this.tendrils.length; s++) {
      const strand = this.tendrils[s];
      const spec = TENDRIL_SPECS[s % TENDRIL_SPECS.length];
      const nodes = strand.nodes;
      const pin = this.getTendrilPin(s);
      const segLen = TENDRIL_SEG_LEN * strand.lengthScale;

      // Dynamic cyan -> ivory-gold tint flash on mid-air turn
      strand.tint = turnWhip
        ? s % 2 === 0
          ? '#fff3c4'
          : '#6bf6ff'
        : spec.tint;

      const grip = attached ? this.computeTendrilGrip(s) : null;
      if (grip) {
        strand.gripping = true;
        strand.gripX = grip.x;
        strand.gripY = grip.y;
        anyGripping = true;
      } else {
        strand.gripping = false;
      }

      const head = nodes[0];
      head.x = pin.x;
      head.y = pin.y;
      head.ox = pin.x;
      head.oy = pin.y;

      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const vx = (n.x - n.ox) * TENDRIL_DAMPING;
        const vy = (n.y - n.oy) * TENDRIL_DAMPING;
        n.ox = n.x;
        n.oy = n.y;

        let ax = 0;
        let ay = 0;
        if (this.dashDir) {
          const dv = DIR_VEC[this.dashDir];
          const perpX = -dv.y;
          const perpY = dv.x;
          const fan = (s - 2.5) * 280;
          const wave = Math.sin(this.time * 11 + strand.phase + i * 0.9) * 320 * driftScale;
          ax = -dv.x * 2900 + perpX * (fan + wave);
          ay = -dv.y * 2900 + perpY * (fan + wave);
        } else if (this.crumbleFalling) {
          const wave = Math.sin(this.time * 9 + strand.phase + i) * 360 * driftScale;
          ax = -av.x * 1400 + av.y * wave;
          ay = -av.y * 1400 - av.x * wave;
        } else if (strand.gripping) {
          // Arch gracefully outward from the head before touching down onto the grip anchor
          ax = -av.x * 280 + Math.sin(this.time * 2.8 + strand.phase + i) * 90 * driftScale;
          ay = -av.y * 280 + Math.cos(this.time * 2.4 + strand.phase + i) * 90 * driftScale;
        } else {
          // Floating zero-G currents for free sensory tendrils
          const floatX = -av.x * 460 + backDir * 300;
          const floatY = -av.y * 460 - 120;
          ax =
            floatX * driftScale +
            Math.sin(this.time * 3.8 + strand.phase + i * 0.78) * 360 * driftScale;
          ay =
            floatY * driftScale +
            Math.cos(this.time * 3.1 + strand.phase + i * 0.7) * 240 * driftScale;
        }

        n.x += vx + ax * dtSq;
        n.y += vy + ay * dtSq;
      }

      // Verlet / IK distance constraint relaxation (3 iterations)
      const tipIdx = nodes.length - 1;
      for (let iter = 0; iter < 3; iter++) {
        head.x = pin.x;
        head.y = pin.y;
        if (strand.gripping) {
          nodes[tipIdx].x = strand.gripX;
          nodes[tipIdx].y = strand.gripY;
        }
        for (let i = 1; i < nodes.length; i++) {
          const a = nodes[i - 1];
          const b = nodes[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const diff = (dist - segLen) / dist;
          const aFixed = i === 1;
          const bFixed = strand.gripping && i === tipIdx;
          if (aFixed && bFixed) {
            continue;
          } else if (aFixed) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else if (bFixed) {
            a.x += dx * diff;
            a.y += dy * diff;
          } else {
            a.x += dx * diff * 0.42;
            a.y += dy * diff * 0.42;
            b.x -= dx * diff * 0.58;
            b.y -= dy * diff * 0.58;
          }
        }
      }
    }

    if (anyGripping && !this.wasGrippingTendrils && this.animState === 'impact') {
      this.extAudio.tendrilGrip?.();
    }
    this.wasGrippingTendrils = anyGripping;
    this.syncLegacyScarf();
  }

  private emitWindImpulse(
    x: number,
    y: number,
    vx: number,
    vy: number,
    strength: number,
    life: number,
  ): void {
    if (this.reducedMotion) return;
    if (this.windImpulses.length >= MAX_WIND_IMPULSES) {
      this.windImpulses.shift();
    }
    this.windImpulses.push({ x, y, vx, vy, strength, life });
  }

  private updateWindImpulses(dt: number): void {
    for (let i = this.windImpulses.length - 1; i >= 0; i--) {
      const imp = this.windImpulses[i];
      imp.life -= dt;
      if (imp.life <= 0) {
        this.windImpulses.splice(i, 1);
        continue;
      }
      imp.x += imp.vx * dt * 0.25;
      imp.y += imp.vy * dt * 0.25;
      imp.strength *= Math.max(0, 1 - dt * 2.4);
    }
  }

  // ---------------------------------------------------------------------------
  // Zero-Allocation Particle & Projectile Pools
  // ---------------------------------------------------------------------------

  private clearPools(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].active = false;
    }
  }

  private allocParticle(): Particle {
    for (let i = 0; i < this.particles.length; i++) {
      const idx = (this.particleCursor + i) % this.particles.length;
      if (!this.particles[idx].active) {
        this.particleCursor = (idx + 1) % this.particles.length;
        return this.particles[idx];
      }
    }
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    return p;
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    life: number,
    shape: Particle['shape'],
    rot = 0,
    vrot = 0,
    gravity = 0,
  ): void {
    const p = this.allocParticle();
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.life = life;
    p.maxLife = life;
    p.shape = shape;
    p.rot = rot;
    p.vrot = vrot;
    p.gravity = gravity;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, rays = false): void {
    const n = this.lowPower ? Math.max(4, Math.floor(count * 0.6)) : count;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
      const spd = 65 + Math.random() * 145;
      const isRay = rays && i % 3 === 0;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        isRay ? 5.5 : 2.4 + Math.random() * 2.4,
        color,
        0.26 + Math.random() * 0.24,
        isRay ? 'ray' : 'sq',
        a,
        (Math.random() - 0.5) * 4,
        0,
      );
    }
  }

  private spawnCrumbleChips(x: number, y: number): void {
    const count = this.lowPower ? 8 : 14;
    const colors = ['#c9b192', '#8c7258', '#604e42', '#e6d3b3'];
    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * 26;
      const spreadY = (Math.random() - 0.5) * 18;
      this.spawnParticle(
        x + spreadX,
        y + spreadY,
        (Math.random() - 0.5) * 110,
        -25 + Math.random() * 80,
        3.2 + Math.random() * 2.8,
        colors[i % colors.length],
        0.55 + Math.random() * 0.35,
        'chip',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 10,
        420,
      );
    }
  }

  private spawnTurnFan(x: number, y: number, dir: Dir): void {
    const v = DIR_VEC[dir];
    const baseAngle = Math.atan2(-v.y, -v.x);
    const count = this.lowPower ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const spread = (i / Math.max(1, count - 1) - 0.5) * Math.PI * 1.1;
      const a = baseAngle + spread;
      const spd = 95 + Math.random() * 145;
      const isIvory = i % 3 === 0;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        isIvory ? 5.2 : 3.2 + Math.random() * 1.8,
        isIvory ? '#fff4d6' : '#58f3ff',
        0.24 + Math.random() * 0.2,
        isIvory ? 'ray' : 'spark',
        a,
        (Math.random() - 0.5) * 5,
        0,
      );
    }
  }

  private spawnDeathShards(x: number, y: number): void {
    const colors = ['#f2ead8', '#e34432', '#58f3ff'];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 85 + Math.random() * 155;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        3.2 + Math.random() * 2.8,
        colors[i % colors.length],
        0.34 + Math.random() * 0.22,
        'shard',
        a,
        (i % 2 === 0 ? 1 : -1) * (5 + Math.random() * 6),
        60,
      );
    }
  }

  private spawnProjectile(x: number, y: number, vx: number, vy: number, ownerId: string): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 5.0;
        p.ownerId = ownerId;
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.vrot) p.rot += p.vrot * dt;
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }
}
