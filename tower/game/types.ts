export type Dir = 'up' | 'down' | 'left' | 'right';

export type BiomeId =
  | 'gate'        // 1. The Quiet Threshold — sunlit parchment, warm ochre stone, sage moss, faded brass
  | 'vermilion'   // 2. Vermilion Concourse — muted rose-terracotta lacquer, charcoal hatching, antique gold
  | 'jade'        // 3. Overgrown Cistern — deep petrol-teal water, seafoam mist, pale coral blooms
  | 'foundry'     // 4. The Hanging Foundry — burnished sienna copper, dusty plum shadows, apricot vents
  | 'archive'     // 5. Moonlit Archive — powder-indigo paper, silver ink filigree, lavender light wells
  | 'observatory' // 6. The Hollow Observatory — deep Prussian night, ice-cyan rings, pale amber starlight
  | 'fracture'    // 7. The Fracture — inked obsidian, muted magenta/teal watercolor rift bleeds
  | 'vault';      // 8. The Apex Heart — luminous ivory alabaster, starry slate void, antique gold

export const DIR_VEC: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPP_DIR: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export const TILE_PX = 32;
export const ROOM_COLS = 24;
export const ROOM_ROWS = 14;
export const WORLD_W = ROOM_COLS * TILE_PX; // 768
export const WORLD_H = ROOM_ROWS * TILE_PX; // 448

export const PHYSICS = {
  FIXED_DT: 1 / 120,             // 120 Hz fixed simulation timestep
  DASH_SPEED: 452,               // px/s (~14.1 tiles/s)
  TURN_SPEED: 488,               // px/s crisp redirect boost
  ARROW_SPEED: 520,              // px/s wind-rail boost
  PLAYER_HALF: 11,               // collision half-extent (22x22 inside 32px cell)
  INPUT_BUFFER: 0.11,            // 110 ms input buffer before landing
  MAX_SUBSTEP_PX: 4,             // continuous swept sub-step <= 4 px
  HITSTOP_TURN: 0.028,           // crisp accent on mid-air redirect
  HITSTOP_IMPACT: 0.014,         // subtle landing accent
  DEATH_DURATION: 0.48,          // fracture + fast reconstruction window
  RESPAWN_ANIM: 0.28,            // reform shimmer
  CRUMBLE_WARN: 0.46,            // crack telegraph before collapse
  CRUMBLE_RESPAWN: 2.6,          // safe return delay
  CRUMBLE_COYOTE: 0.12,          // brief coyote launch window on shattered tile
  CRUMBLE_FALL_SPEED: 220,       // instability drift when a crumble tile breaks under you
  VESTIBULE_BRAKE_SPEED: 260,    // graceful arrival glide inside doorway vestibule
  VESTIBULE_MAX_TILES: 2.6,      // never fly beyond the arrival threshold on entry
  VESTIBULE_LOCK_INPUT: 0.14,    // brief settle preventing accidental multi-room double-tap
  BOUNCE_COOLDOWN: 0.14,
  ARROW_COOLDOWN: 0.13,
  RUNE_COOLDOWN: 0.48,           // >= 0.45 s anti-ping-pong cooldown
  SAW_HIT_RADIUS: 15.5,
  PICKUP_RADIUS: 22,
  INTERACT_RADIUS: 54,
  EXIT_TRIGGER_PX: 6,
  SCARF_NODES: 6,                // alias for legacy callers
  TENDRIL_COUNT: 6,              // 6 prehensile fiber-optic hair-tendril limbs
  TENDRIL_NODES: 6,              // Verlet nodes per tendril
} as const;

export type TileKind =
  | 'empty'
  | 'solid'        // Autotiled ligne-claire masonry with parallax cross-hatching
  | 'trim'         // Carved brass/gold architectural trim
  | 'crate'        // Timber/brass structural crate
  | 'crumble'      // Cracked unstable block (collapses & releases player!)
  | 'keyblock'     // Locked brass seal block (opens with matching key)
  | 'spikeU'       // Static spikes (pointing up)
  | 'spikeD'
  | 'spikeL'
  | 'spikeR'
  | 'arrowU'       // Directional brass wind-rail redirector
  | 'arrowD'
  | 'arrowL'
  | 'arrowR'
  | 'bounce'       // Jade harmonic cushion (reverses flight + recharges turn)
  | 'wedgeNE'      // 45° deflector wedge (left->up, down->right)
  | 'wedgeNW'      // (right->up, down->left)
  | 'wedgeSE'      // (left->down, up->right)
  | 'wedgeSW'      // (right->down, up->left)
  | 'arch';        // Carved doorway frame column

export type HazardState = 'idle' | 'warn' | 'active' | 'recover';

export type EntityKind =
  | 'coin'           // Optional celestial bronze coin
  | 'relic'          // Hidden Memory Shard (6 total — unlocks Atlas fragments)
  | 'core'           // Major quest Memory Core (Tide, Lunar, Zenith)
  | 'waystone'       // UNIFIED Save Checkpoint + Atlas Fast-Travel Memory Spire
  | 'lantern'        // Legacy alias normalized to 'waystone' in world/engine
  | 'moongate'       // Legacy alias normalized to 'waystone' in world/engine
  | 'saw'            // Moving bronze celestial blade-wheel
  | 'retract_spike'  // Timed retractable spike (period/phase)
  | 'pressure_spike' // Proximity-activated pressure spike
  | 'laser'          // Charging laser gate beam
  | 'sentry'         // Directional stone sentry firing predictable bolts
  | 'wisp'           // Homing wisp
  | 'key'            // Brass archive/foundry seal key
  | 'shrine_turn'    // Mid-Air Turn permanent ability dais
  | 'npc_keeper'     // Orin, The Drowsy Bell-Keeper
  | 'npc_carto'      // Pell, The Moth-Ink Archivist
  | 'npc_mechanic'   // Taro, The Ember-Tender
  | 'npc_courier'    // Mina, The Seed Courier
  | 'npc_guardian'   // The Pale Choir
  | 'rune_red'       // Paired vermilion portal rune (non-axis)
  | 'rune_jade'      // Paired jade portal rune (non-axis)
  | 'pedestal'       // Apex Heart Core cradle
  | 'tree';          // Ornamental overgrown tree/flora

export type PortraitKind = 'player' | 'keeper' | 'carto' | 'mechanic' | 'courier' | 'guardian';

export type RoomArchetype =
  | 'vestibule'
  | 'shaft'
  | 'bridge'
  | 'cistern'
  | 'vault'
  | 'gallery'
  | 'cathedral'
  | 'sanctum'
  | 'alcove';

export interface RoomEntity {
  id: string;
  kind: EntityKind;
  tx: number;
  ty: number;
  pair?: string;
  dx?: number;
  dy?: number;
  range?: number;
  speed?: number;
  period?: number;
  phase?: number;
  /** Surface-mounted trap anchor: 'down' = floor below (points up), 'up' = ceiling above */
  side?: 'up' | 'down' | 'left' | 'right';
  endTx?: number;
  endTy?: number;
  label?: string;
  coreId?: 'tide' | 'lunar' | 'zenith';
  gateName?: string;
  fragmentId?: string;
}

export interface RoomExit {
  dir: Dir;
  from: number;
  to: number;
  targetRoom: string;
  targetTx: number;
  targetTy: number;
  /** Optional explicit arrival surface inside destination room ('down' = floor, etc.) */
  targetAttach?: Dir;
  /** Optional one-way shortcut lock ID (opened from the far side) */
  shortcutId?: string;
}

export type PropKind =
  | 'pillar'
  | 'banner'
  | 'lantern_deco'
  | 'lantern_hanging'
  | 'chain'
  | 'gear'
  | 'water_column'
  | 'statue'
  | 'astrolabe'
  | 'inscription'
  | 'root'
  | 'vine'
  | 'coral'
  | 'cloth'
  | 'crystal'
  | 'telescope'
  | 'sundial'
  | 'pendulum'
  | 'bell'
  | 'teacup'
  | 'bench'
  | 'hearth'
  | 'scroll_rack'
  | 'observatory_ring';

export interface RoomProp {
  kind: PropKind;
  tx: number;
  ty: number;
  scale?: number;
  /** Whether this prop hangs from the ceiling (renders cord/chain upward) */
  suspended?: boolean;
  /** Optional short label for landmark props */
  label?: string;
}

export interface DialogueLine {
  speaker: string;
  portrait: PortraitKind;
  text: string;
  voice?: 'orin' | 'pell' | 'taro' | 'mina' | 'choir' | 'vesp';
}

export interface MemoryFragmentDef {
  id: string;
  relicEntityId: string;
  title: string;
  location: string;
  lines: [string, string];
}

export interface RoomDef {
  id: string;
  name: string;
  subtitle?: string;
  biome: BiomeId;
  cols: number;
  rows: number;
  mapX: number;
  mapY: number;
  archetype?: RoomArchetype;
  /** Iconic visual focal landmark unique to this chamber */
  landmark?: string;
  layout: string[];
  entities: RoomEntity[];
  exits: RoomExit[];
  objective?: string;
  hint?: string;
  inscription?: string;
  firstDialogue?: DialogueLine[];
  keyTiles?: Array<{ tx: number; ty: number; pair: string }>;
  props?: RoomProp[];
  tag?: 'intro' | 'ability' | 'shrine' | 'challenge' | 'shortcut' | 'secret' | 'finale';
  /** Optional relative bounding box inside the 24x14 canvas for Atlas silhouette accuracy */
  atlasBounds?: { x: number; y: number; w: number; h: number };
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'sq' | 'circ' | 'ray' | 'spark' | 'shard' | 'petal' | 'ink' | 'chip';
  rot: number;
  vrot: number;
  gravity: number;
}

export interface Afterimage {
  x: number;
  y: number;
  dir: Dir;
  attach: Dir;
  facingRight: boolean;
  turnFlash: boolean;
  life: number;
  maxLife: number;
}

export interface ScarfNode {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

export interface TendrilStrand {
  nodes: ScarfNode[];
  /** Optional world-space anchor when physically gripping a wall/floor/ceiling */
  gripX: number;
  gripY: number;
  gripping: boolean;
  lengthScale: number;
  width: number;
  tint: string;
  phase: number;
}

export interface Projectile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ownerId: string;
}

export interface RetractTrapRuntime {
  ent: RoomEntity;
  state: HazardState;
  clock: number;
  extension: number; // 0..1
  triggerAge: number;
}

export interface LaserRuntime {
  ent: RoomEntity;
  state: HazardState;
  clock: number;
  intensity: number; // 0..1
}

export interface SentryRuntime {
  ent: RoomEntity;
  clock: number;
  state: HazardState;
}

export interface WispRuntime {
  ent: RoomEntity;
  x: number;
  y: number;
  active: boolean;
  delay: number;
  vx: number;
  vy: number;
}

export interface WindImpulse {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strength: number;
  life: number;
}

export type PlayerAnimState =
  | 'idle_floor'
  | 'idle_ceil'
  | 'idle_left'
  | 'idle_right'
  | 'blink'
  | 'look'
  | 'prep_dash'
  | 'launch'
  | 'fly'
  | 'midair_turn'
  | 'impact'
  | 'recover'
  | 'crumble_fall'
  | 'charge_restore'
  | 'collect'
  | 'unlock'
  | 'talk'
  | 'dead'
  | 'respawn'
  | 'room_enter'
  | 'room_exit'
  | 'victory';

export interface SaveData {
  health: number;
  version: number;
  roomId: string;
  spawnTx: number;
  spawnTy: number;
  spawnAttach: Dir;
  coins: string[];
  relics: string[];
  cores: Array<'tide' | 'lunar' | 'zenith'>;
  placedCores: Array<'tide' | 'lunar' | 'zenith'>;
  keys: string[];
  /** Unified Waystone IDs that are awakened (save + fast-travel) */
  unlockedGates: string[];
  /** Legacy alias kept in sync with unlockedGates for compatibility */
  litLanterns: string[];
  visitedRooms: string[];
  visitedBiomes: BiomeId[];
  hasMidAirTurn: boolean;
  achievements: string[];
  seenDialogues: string[];
  npcVisits: Record<string, number>;
  deaths: number;
  elapsedMs: number;
  victory: boolean;
}

export interface LeaderboardEntry {
  category: 'Any%' | '100%';
  timeMs: number;
  deaths: number;
  coins: number;
  relics: number;
  date: string;
}

export interface DebugSnapshot {
  roomId: string;
  biome: BiomeId;
  px: number;
  py: number;
  tx: number;
  ty: number;
  attach: Dir;
  dashDir: Dir | null;
  midAirReady: boolean;
  hasMidAirTurn: boolean;
  animState: PlayerAnimState;
  deaths: number;
  fps: number;
  particleCount: number;
  hazardCount: number;
  bufferedDir: Dir | null;
  dying: boolean;
  vestibuleActive: boolean;
  crumbleFalling: boolean;
}

export interface GameSettings {
  music: number;       // 0..1
  sfx: number;         // 0..1
  muted: boolean;
  showTimer: boolean;
  reducedMotion: boolean;
  lowPower: boolean;
  slowMo: boolean;
  invincible: boolean;
  swipeControls: boolean;
}
