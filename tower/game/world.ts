import type { AchievementDef, RoomDef, TileKind } from './types';

export const START_ROOM_ID = 'gate_1';
export const START_TX = 3;
export const START_TY = 11;

export const CHAR_TO_TILE: Record<string, TileKind> = {
  '.': 'empty',
  '#': 'solid',
  T: 'trim',
  C: 'crate',
  R: 'crumble',
  K: 'keyblock',
  A: 'arch',
  '^': 'spikeU',
  v: 'spikeD',
  '<': 'spikeL',
  '>': 'spikeR',
  U: 'arrowU',
  D: 'arrowD',
  L: 'arrowL',
  W: 'arrowR',
  P: 'bounce',
  '1': 'wedgeNE', // left->up, down->right (solid back: bottom & left)
  '3': 'wedgeNW', // right->up, down->left (solid back: bottom & right)
  '7': 'wedgeSE', // left->down, up->right (solid back: top & left)
  '9': 'wedgeSW', // right->down, up->left (solid back: top & right)
};

export function parseRoomTiles(room: RoomDef): TileKind[][] {
  return room.layout.map((row) =>
    row.split('').map((ch) => CHAR_TO_TILE[ch] ?? 'empty'),
  );
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_dash', title: 'Gravity Optional', desc: 'Take your first wall-to-wall dash in The Quiet Threshold.' },
  { id: 'midair_turn', title: 'Second Thoughts', desc: 'Awaken the Turning Dais inside the Vermilion Concourse.' },
  { id: 'first_relic', title: 'Paper & Dust', desc: 'Recover a hidden Memory Shard.' },
  { id: 'all_relics', title: 'Still Hours Remembered', desc: 'Recover all 6 hidden Memory Shards.' },
  { id: 'first_core', title: 'One Third Awake', desc: 'Claim your first Memory Core.' },
  { id: 'all_biomes', title: 'Grand Surveyor', desc: 'Set foot in all 8 regions of the Vessel.' },
  { id: 'all_coins', title: 'Brass Offering', desc: 'Collect every antique coin across the ark.' },
  { id: 'no_death_room', title: 'Clean Thread', desc: 'Cross a hazard chamber without shattering.' },
  { id: 'victory', title: 'Let the Dust Fall', desc: 'Seat all three Cores inside the Apex Heart.' },
  { id: 'speedrun', title: 'Ahead of the Bell', desc: 'Restore the Vessel in under 10 minutes.' },
];

/**
 * SLIPVAULT — 24 Sculpted Chambers across 8 Biomes (6×4 Atlas Grid, 3 rooms per biome).
 *
 * Topology (26 two-way corridors, 1 central 4-door hub, 5 atmospheric dead-ends):
 *   y=0: fracture_1 == fracture_2 -- fracture_3 [ZENITH]      vault_1 [REST] == vault_2 -- vault_3 [FINALE]
 *            |              |                                                     |
 *   y=1: archive_3  [LUNAR] jade_1 == jade_2 -- jade_3 [TIDE] observatory_2 == observatory_3
 *            |              |          |                                          |
 *   y=2: archive_2  == archive_1 == vermilion_1 == vermilion_2 -- vermilion_3 == observatory_1
 *                                      |               |                          |
 *   y=3: gate_1 [START] == gate_2 == gate_3         foundry_1 == foundry_2 == foundry_3
 */
export const WORLD_ROOMS: RoomDef[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. THE QUIET THRESHOLD (gate) — Teaching Sequence (ZERO mid-air turn needed)
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 1: Sculpted stepped entry vestibule (1 exit — dead-end start!)
  {
    id: 'gate_1',
    name: 'The Quiet Threshold',
    subtitle: 'Outer Vestibule',
    biome: 'gate',
    cols: 24,
    rows: 14,
    mapX: 0,
    mapY: 3,
    archetype: 'vestibule',
    landmark: 'The Weathered Threshold Bell',
    inscription: 'Here the ark held its breath before noon.',
    tag: 'intro',
    objective: 'Dash east into Broken Sundial',
    hint: 'Arrow keys / WASD / Swipe — stone to stone',
    atlasBounds: { x: 1, y: 3, w: 23, h: 10 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '#####TTTT######TTTTTTTT#', // 2
      '###T................T###', // 3
      '##T..................T##', // 4
      '#......................#', // 5
      '#..C...................#', // 6
      '#.......#.......####...A', // 7
      '#.......................', // 8 exit R 8..10
      '#.......................', // 9
      '#........#..............', // 10
      '#........###..........TT', // 11 start (3,11) dashes right to stopper (9,11); solid sill under R exit
      '#TTTTTTTT###TTTTTTTTTTTT', // 12 solid sill under exit R
      '########################', // 13
    ],
    entities: [
      { id: 'gate_1_trail0', kind: 'coin', tx: 22, ty: 5 },
      { id: 'gate_1_trail1', kind: 'coin', tx: 18, ty: 11 },
      { id: 'gate_1_trail2', kind: 'coin', tx: 21, ty: 11 },
      { id: 'gate_1_trail3', kind: 'coin', tx: 18, ty: 8 },
      { id: 'g1_waystone', kind: 'waystone', tx: 2, ty: 11, gateName: 'The Quiet Threshold' },
      { id: 'g1_keeper', kind: 'npc_keeper', tx: 5, ty: 11, label: 'Orin' },
      { id: 'g1_c1', kind: 'coin', tx: 7, ty: 11 },
      { id: 'g1_c2', kind: 'coin', tx: 8, ty: 8 },
      { id: 'g1_c3', kind: 'coin', tx: 11, ty: 8 },
      { id: 'g1_c4', kind: 'coin', tx: 12, ty: 4 },
      { id: 'g1_c5', kind: 'coin', tx: 16, ty: 4 },
      { id: 'g1_c6', kind: 'coin', tx: 19, ty: 5 },
      { id: 'g1_c7', kind: 'coin', tx: 15, ty: 11 },
    ],
    exits: [
      { dir: 'right', from: 8, to: 10, targetRoom: 'gate_2', targetTx: 1, targetTy: 10, targetAttach: 'down' },
    ],
    props: [
      { kind: 'bell', tx: 11, ty: 4, suspended: true, label: 'Threshold Bell' },
      { kind: 'teacup', tx: 6, ty: 11 },
      { kind: 'bench', tx: 4, ty: 11 },
      { kind: 'vine', tx: 14, ty: 3, suspended: true },
      { kind: 'cloth', tx: 19, ty: 3, suspended: true },
      { kind: 'pillar', tx: 17, ty: 11 },
      { kind: 'inscription', tx: 13, ty: 11 },
    ],
  },

  // Room 2: Asymmetric stepped gallery — static cardinal spikes + secret relic pocket
  {
    id: 'gate_2',
    name: 'Broken Sundial',
    subtitle: 'Static Wards',
    biome: 'gate',
    cols: 24,
    rows: 14,
    mapX: 1,
    mapY: 3,
    archetype: 'gallery',
    landmark: 'The Tilted Bronze Sundial',
    inscription: 'Its shadow stopped at noon and never asked to leave.',
    hint: 'Read the silhouette — static thorns never move',
    atlasBounds: { x: 0, y: 2, w: 24, h: 11 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########TTTTTTT#########', // 1
      '#TTTT#...........#TTTTT#', // 2
      '#....#.....#...........#', // 3
      '#....#.....#...........A', // 4
      '#..........#............', // 5 exit R 5..7
      '#..........#............', // 6
      'A...##.....#............', // 7
      '....##..#..#..#.##...TT#', // 8 exit L 8..10, solid right sill below R(5..7)
      '....##..#^^^^^#..#.....#', // 9
      '....##..#######..#.....#', // 10
      '#T.....................#', // 11 secret lower passage holding g2_relic; solid left sill under L(8..10)
      '#TTTTTTTT#..T..#TTTTTTT#', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'gate_2_trail0', kind: 'coin', tx: 17, ty: 7 },
      { id: 'gate_2_trail1', kind: 'coin', tx: 14, ty: 7 },
      { id: 'gate_2_trail2', kind: 'coin', tx: 12, ty: 2 },
      { id: 'gate_2_trail3', kind: 'coin', tx: 12, ty: 5 },
      { id: 'g2_relic', kind: 'relic', tx: 11, ty: 11, fragmentId: 'frag_threshold' },
      { id: 'g2_c1', kind: 'coin', tx: 1, ty: 6 },
      { id: 'g2_c2', kind: 'coin', tx: 4, ty: 5 },
      { id: 'g2_c3', kind: 'coin', tx: 8, ty: 6 },
      { id: 'g2_c4', kind: 'coin', tx: 10, ty: 3 },
      { id: 'g2_c5', kind: 'coin', tx: 15, ty: 2 },
      { id: 'g2_c6', kind: 'coin', tx: 20, ty: 7 },
    ],
    exits: [
      { dir: 'left', from: 8, to: 10, targetRoom: 'gate_1', targetTx: 22, targetTy: 10, targetAttach: 'down' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'gate_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'sundial', tx: 11, ty: 11, scale: 1.2 },
      { kind: 'pillar', tx: 17, ty: 11 },
      { kind: 'vine', tx: 7, ty: 2, suspended: true },
      { kind: 'banner', tx: 15, ty: 2, suspended: true },
      { kind: 'inscription', tx: 13, ty: 11 },
    ],
  },

  // Room 3: Narrow vertical chime chimney — timed wards, strictly cardinal climb
  {
    id: 'gate_3',
    name: 'Brass Threshold',
    subtitle: 'Chime Chimney',
    biome: 'gate',
    cols: 24,
    rows: 14,
    mapX: 2,
    mapY: 3,
    archetype: 'shaft',
    landmark: 'The Breathing Brass Gate',
    inscription: 'Count the chime; thorns exhale before they bite.',
    hint: 'Wait for the retract beat, then rise straight through the shaft',
    atlasBounds: { x: 0, y: 0, w: 19, h: 13 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13
      '#########T....T#########', // 1 carved vertical jamb at (9,1)
      '######T..........T######', // 2
      '######T..........T######', // 3
      'A#####T..........T######', // 4
      '.................T######', // 5 exit L 5..7
      '.................T######', // 6
      '.................T######', // 7
      '#TTT....#......##T######', // 8 solid sill under exit L(5..7)
      '######...........T######', // 9
      '######...........T######', // 10
      '######........#..T######', // 11 stopper at (14,11) aligns straight under shaft!
      '######TTTTTTTTTTTT######', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'gate_3_trail0', kind: 'coin', tx: 16, ty: 10 },
      { id: 'gate_3_trail1', kind: 'coin', tx: 16, ty: 4 },
      { id: 'gate_3_trail2', kind: 'coin', tx: 10, ty: 1 },
      { id: 'gate_3_trail3', kind: 'coin', tx: 7, ty: 4 },
      { id: 'g3_rs1', kind: 'retract_spike', tx: 8, ty: 11, side: 'down', period: 2.6, phase: 0.0 },
      { id: 'g3_rs2', kind: 'retract_spike', tx: 10, ty: 11, side: 'down', period: 2.6, phase: 0.0 },
      { id: 'g3_rs3', kind: 'retract_spike', tx: 12, ty: 11, side: 'down', period: 2.6, phase: 0.0 },
      { id: 'g3_rs4', kind: 'retract_spike', tx: 16, ty: 7, side: 'right', period: 2.8, phase: 0.8 },
      { id: 'g3_c1', kind: 'coin', tx: 7, ty: 7 },
      { id: 'g3_c2', kind: 'coin', tx: 13, ty: 10 },
      { id: 'g3_c3', kind: 'coin', tx: 13, ty: 7 },
      { id: 'g3_c4', kind: 'coin', tx: 13, ty: 4 },
      { id: 'g3_c5', kind: 'coin', tx: 13, ty: 1 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'gate_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'vermilion_1', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'lantern_hanging', tx: 8, ty: 3, suspended: true },
      { kind: 'cloth', tx: 8, ty: 3, suspended: true },
      { kind: 'cloth', tx: 15, ty: 3, suspended: true },
      { kind: 'pillar', tx: 7, ty: 11 },
      { kind: 'inscription', tx: 15, ty: 11 },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. VERMILION CONCOURSE (vermilion) — Central Hub & Mid-Air Turn Dais
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 4: ONLY 4-exit room in the entire world — soaring cathedral hub!
  {
    id: 'vermilion_1',
    name: 'Hall of Turning',
    subtitle: 'Vermilion Concourse',
    biome: 'vermilion',
    cols: 24,
    rows: 14,
    mapX: 2,
    mapY: 2,
    archetype: 'cathedral',
    landmark: 'The Astrolabe Turning Dais',
    inscription: 'One breath bent in mid-air remembers the curve of home.',
    tag: 'shrine',
    objective: 'Awaken the Turning Dais',
    hint: 'Press a perpendicular direction mid-flight to bend once',
    atlasBounds: { x: 0, y: 0, w: 24, h: 14 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13
      '#####T...T....T...T#####', // 1 carved upper jamb at (9,1)
      '##T.......T..........T##', // 2
      '#......................#', // 3
      'A....T#T........T#T....A', // 4
      '........................', // 5 exit L/R 5..7
      '........................', // 6
      '...........###..........', // 7 shrine dais
      '###T..T#........#T..T###', // 8 solid sills under L/R exits (0..3, 20..23)
      '##.....T........T......#', // 9
      '#..#........TT......#..#', // 10
      '#......................#', // 11
      '#TTTTTTTTT....TTTTTTTTT#', // 12 exit D 10..13, solid jamb at (9,12)
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'vermilion_1_arc0', kind: 'coin', tx: 10, ty: 9 },
      { id: 'vermilion_1_arc1', kind: 'coin', tx: 10, ty: 4 },
      { id: 'vermilion_1_arc2', kind: 'coin', tx: 6, ty: 7 },
      { id: 'vermilion_1_arc3', kind: 'coin', tx: 17, ty: 7 },
      { id: 'vermilion_1_arc4', kind: 'coin', tx: 4, ty: 10 },
      { id: 'vermilion_1_arc5', kind: 'coin', tx: 19, ty: 10 },
      { id: 'vermilion_1_arc6', kind: 'coin', tx: 1, ty: 6 },
      { id: 'vermilion_1_arc7', kind: 'coin', tx: 22, ty: 6 },
      { id: 'vermilion_1_trail0', kind: 'coin', tx: 14, ty: 2 },
      { id: 'vermilion_1_trail1', kind: 'coin', tx: 13, ty: 6 },
      { id: 'vermilion_1_trail2', kind: 'coin', tx: 9, ty: 2 },
      { id: 'vermilion_1_trail3', kind: 'coin', tx: 18, ty: 2 },
      { id: 'v1_shrine', kind: 'shrine_turn', tx: 10, ty: 6 },
      { id: 'v1_waystone', kind: 'waystone', tx: 6, ty: 11, gateName: 'Vermilion Concourse' },
      { id: 'v1_keeper', kind: 'npc_keeper', tx: 15, ty: 11, label: 'Orin' },
      { id: 'v1_c1', kind: 'coin', tx: 5, ty: 6 },
      { id: 'v1_c2', kind: 'coin', tx: 8, ty: 6 },
      { id: 'v1_c3', kind: 'coin', tx: 11, ty: 4 },
      { id: 'v1_c4', kind: 'coin', tx: 11, ty: 2 },
      { id: 'v1_c5', kind: 'coin', tx: 15, ty: 6 },
      { id: 'v1_c6', kind: 'coin', tx: 18, ty: 6 },
    ],
    exits: [
      { dir: 'down', from: 10, to: 13, targetRoom: 'gate_3', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'left', from: 5, to: 7, targetRoom: 'archive_1', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'vermilion_2', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'jade_2', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'astrolabe', tx: 11, ty: 4, scale: 1.3 },
      { kind: 'banner', tx: 4, ty: 3, suspended: true },
      { kind: 'banner', tx: 19, ty: 3, suspended: true },
      { kind: 'lantern_hanging', tx: 8, ty: 3, suspended: true },
      { kind: 'lantern_hanging', tx: 15, ty: 3, suspended: true },
      { kind: 'statue', tx: 4, ty: 11 },
      { kind: 'statue', tx: 19, ty: 11 },
      { kind: 'teacup', tx: 16, ty: 11 },
    ],
  },

  // Room 5: Sweeping horizontal lacquer bridge with dramatic foundry drop chasm
  {
    id: 'vermilion_2',
    name: 'Lantern Nave',
    subtitle: 'Lacquer Bridge',
    biome: 'vermilion',
    cols: 24,
    rows: 14,
    mapX: 3,
    mapY: 2,
    archetype: 'bridge',
    landmark: 'The Twin Lacquer Arches',
    inscription: 'Below the bridge the furnaces hum their lullaby.',
    hint: 'Pivot cleanly above the thorns — or dive south to the Foundry',
    atlasBounds: { x: 0, y: 2, w: 24, h: 12 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '###TTT............TTT###', // 2
      '#......................#', // 3
      'A......................A', // 4
      '........................', // 5 exit L/R 5..7
      '........................', // 6
      '........................', // 7
      '###T...##......##...T###', // 8 solid sills under L/R exits
      '####...#........#...####', // 9
      '#####..#........#..#####', // 10
      '######.#........#.######', // 11
      '######T#TT....TT#T######', // 12 solid jambs at (9,12) & (14,12)
      '#########T....T#########', // 13 exit D 10..13
    ],
    entities: [
      { id: 'vermilion_2_guard', kind: 'wisp', tx: 9, ty: 11 },
      { id: 'vermilion_2_trail0', kind: 'coin', tx: 18, ty: 3 },
      { id: 'vermilion_2_trail1', kind: 'coin', tx: 21, ty: 3 },
      { id: 'vermilion_2_trail2', kind: 'coin', tx: 8, ty: 10 },
      { id: 'vermilion_2_trail3', kind: 'coin', tx: 5, ty: 3 },
      { id: 'v2_rs1', kind: 'retract_spike', tx: 7, ty: 7, side: 'down', period: 2.4, phase: 0.0 },
      { id: 'v2_rs2', kind: 'retract_spike', tx: 16, ty: 7, side: 'down', period: 2.4, phase: 1.2 },
      { id: 'v2_c1', kind: 'coin', tx: 5, ty: 6 },
      { id: 'v2_c2', kind: 'coin', tx: 9, ty: 4 },
      { id: 'v2_c3', kind: 'coin', tx: 11, ty: 3 },
      { id: 'v2_c4', kind: 'coin', tx: 12, ty: 3 },
      { id: 'v2_c5', kind: 'coin', tx: 14, ty: 4 },
      { id: 'v2_c6', kind: 'coin', tx: 18, ty: 6 },
      { id: 'v2_c7', kind: 'coin', tx: 11, ty: 10 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'vermilion_1', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'vermilion_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'down', from: 10, to: 13, targetRoom: 'foundry_1', targetTx: 10, targetTy: 1, targetAttach: 'left' },
    ],
    props: [
      { kind: 'lantern_hanging', tx: 6, ty: 4, suspended: true },
      { kind: 'lantern_hanging', tx: 17, ty: 4, suspended: true },
      { kind: 'cloth', tx: 10, ty: 3, suspended: true },
      { kind: 'cloth', tx: 13, ty: 3, suspended: true },
      { kind: 'bell', tx: 11, ty: 5, suspended: true },
    ],
  },

  // Room 6: Tiered cinnabar wind-rail gallery with forward Waystone
  {
    id: 'vermilion_3',
    name: 'Cinnabar Gallery',
    subtitle: 'Wind-Rail Hall',
    biome: 'vermilion',
    cols: 24,
    rows: 14,
    mapX: 4,
    mapY: 2,
    archetype: 'gallery',
    landmark: 'The Cinnabar Wind-Ribbon',
    inscription: 'Painted ribbons lean east toward the quiet stars.',
    tag: 'challenge',
    hint: 'Ride the brass arrow rails around the upper frieze',
    atlasBounds: { x: 0, y: 1, w: 24, h: 11 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '##TTTTTTT......TTTTTTT##', // 1
      '#..W................D..#', // 2 wind rail top (>= 15 clear tiles)
      '#......##########......#', // 3
      'A......................A', // 4
      '........................', // 5 exit L/R 5..7
      '........................', // 6
      '........................', // 7
      '###T...#........#...T###', // 8 solid sills under L/R exits
      '#......#........#......#', // 9
      '#...U....######.....L..#', // 10 return arrows (clear >= 6)
      '#TTTTTTTTTTTTTTTTTTTTTT#', // 11
      '########################', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'vermilion_3_guard', kind: 'laser', tx: 18, ty: 7, endTx: 21, endTy: 7, period: 3.2, phase: 0.3 },
      { id: 'vermilion_3_trail0', kind: 'coin', tx: 14, ty: 2 },
      { id: 'vermilion_3_trail1', kind: 'coin', tx: 9, ty: 2 },
      { id: 'vermilion_3_trail2', kind: 'coin', tx: 19, ty: 10 },
      { id: 'vermilion_3_trail3', kind: 'coin', tx: 19, ty: 8 },
      { id: 'v3_waystone', kind: 'waystone', tx: 5, ty: 10, gateName: 'Cinnabar Gallery' },
      { id: 'v3_ps1', kind: 'pressure_spike', tx: 10, ty: 9, side: 'down', period: 2.2, phase: 0 },
      { id: 'v3_ps2', kind: 'pressure_spike', tx: 12, ty: 9, side: 'down', period: 2.2, phase: 0 },
      { id: 'v3_ps3', kind: 'pressure_spike', tx: 14, ty: 9, side: 'down', period: 2.2, phase: 0 },
      { id: 'v3_ps4', kind: 'pressure_spike', tx: 11, ty: 4, side: 'up', period: 2.4, phase: 0 },
      { id: 'v3_c1', kind: 'coin', tx: 6, ty: 2 },
      { id: 'v3_c2', kind: 'coin', tx: 11, ty: 2 },
      { id: 'v3_c3', kind: 'coin', tx: 17, ty: 2 },
      { id: 'v3_c4', kind: 'coin', tx: 12, ty: 6 },
      { id: 'v3_c5', kind: 'coin', tx: 17, ty: 10 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'vermilion_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'observatory_1', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'cloth', tx: 7, ty: 4, suspended: true },
      { kind: 'cloth', tx: 16, ty: 4, suspended: true },
      { kind: 'statue', tx: 11, ty: 9 },
      { kind: 'pillar', tx: 4, ty: 10 },
      { kind: 'pillar', tx: 19, ty: 10 },
      { kind: 'inscription', tx: 12, ty: 10 },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. THE HANGING FOUNDRY (foundry) — Crumble Stone, Lasers, Wedges & Hearth
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 7: Tall copper intake shaft descending from Vermilion Concourse
  {
    id: 'foundry_1',
    name: 'Copper Intake',
    subtitle: 'Foundry Shaft',
    biome: 'foundry',
    cols: 24,
    rows: 14,
    mapX: 3,
    mapY: 3,
    archetype: 'shaft',
    landmark: "Taro's Ember Hearth",
    inscription: 'Nobody told the fires that the Architects had gone home.',
    hint: 'Cracked stone gives half a heartbeat before tumbling free',
    atlasBounds: { x: 5, y: 0, w: 19, h: 13 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13
      '#####T...T....T###TTTT##', // 1 carved jamb at (9,1)
      '#####T.................#', // 2
      '#####T..###............#', // 3
      '#####T.................A', // 4
      '#####T..................', // 5 exit R 5..7
      '#####T..RR....RR........', // 6 crumble bridge over safe floor
      '#####T..................', // 7
      '#####T.............TT###', // 8 solid sill under exit R(5..7)
      '#####T.................#', // 9
      '#####T...####..####....#', // 10
      '#####T.................#', // 11
      '#####TTTTTTTTTTTTTTTTTT#', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'foundry_1_guard', kind: 'wisp', tx: 20, ty: 4 },
      { id: 'foundry_1_trail0', kind: 'coin', tx: 19, ty: 9 },
      { id: 'foundry_1_trail1', kind: 'coin', tx: 22, ty: 9 },
      { id: 'foundry_1_trail2', kind: 'coin', tx: 15, ty: 2 },
      { id: 'foundry_1_trail3', kind: 'coin', tx: 18, ty: 2 },
      { id: 'f1_waystone', kind: 'waystone', tx: 7, ty: 11, gateName: 'Copper Intake' },
      { id: 'f1_mechanic', kind: 'npc_mechanic', tx: 10, ty: 11, label: 'Taro' },
      { id: 'f1_c1', kind: 'coin', tx: 8, ty: 5 },
      { id: 'f1_c2', kind: 'coin', tx: 11, ty: 5 },
      { id: 'f1_c3', kind: 'coin', tx: 15, ty: 5 },
      { id: 'f1_c4', kind: 'coin', tx: 12, ty: 9 },
      { id: 'f1_c5', kind: 'coin', tx: 16, ty: 9 },
      { id: 'f1_c6', kind: 'coin', tx: 20, ty: 6 },
    ],
    exits: [
      { dir: 'up', from: 10, to: 13, targetRoom: 'vermilion_2', targetTx: 10, targetTy: 12, targetAttach: 'left' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'foundry_2', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'hearth', tx: 12, ty: 11, scale: 1.2 },
      { kind: 'gear', tx: 19, ty: 2, scale: 1.2 },
      { kind: 'chain', tx: 8, ty: 2, suspended: true },
      { kind: 'chain', tx: 16, ty: 2, suspended: true },
      { kind: 'lantern_hanging', tx: 17, ty: 3, suspended: true },
    ],
  },

  // Room 8: Narrow horizontal copper aqueduct span w/ lasers
  {
    id: 'foundry_2',
    name: 'Smelter Span',
    subtitle: 'Copper Aqueduct',
    biome: 'foundry',
    cols: 24,
    rows: 14,
    mapX: 4,
    mapY: 3,
    archetype: 'bridge',
    landmark: 'The Copper Smelter Span',
    inscription: 'Warm steam drifts sideways along the silent girders.',
    hint: 'Cross the beam while the emitters are dark',
    atlasBounds: { x: 0, y: 2, w: 24, h: 10 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '##TT................TT##', // 2
      '#....#....RRRR....#....#', // 3   above lasers
      'A......................A', // 4
      '........................', // 5 exit L/R 5..7
      '........................', // 6
      '........................', // 7
      '###T...#........#...T###', // 8 solid sills under L/R exits
      '#......#........#......#', // 9
      '#...###..######..###...#', // 10
      '#TTTTTTTTTTTTTTTTTTTTTT#', // 11
      '########################', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'foundry_2_trail0', kind: 'coin', tx: 18, ty: 9 },
      { id: 'foundry_2_trail1', kind: 'coin', tx: 21, ty: 9 },
      { id: 'foundry_2_trail2', kind: 'coin', tx: 15, ty: 9 },
      { id: 'foundry_2_trail3', kind: 'coin', tx: 9, ty: 9 },
      { id: 'f2_l1', kind: 'laser', tx: 8, ty: 2, endTx: 8, endTy: 6, period: 2.6, phase: 0.0 },
      { id: 'f2_l2', kind: 'laser', tx: 15, ty: 2, endTx: 15, endTy: 6, period: 2.6, phase: 1.3 },
      { id: 'f2_saw1', kind: 'saw', tx: 11, ty: 7, dx: 1, dy: 0, range: 3, speed: 1.9 },
      { id: 'f2_c1', kind: 'coin', tx: 5, ty: 6 },
      { id: 'f2_c2', kind: 'coin', tx: 10, ty: 2 },
      { id: 'f2_c3', kind: 'coin', tx: 13, ty: 2 },
      { id: 'f2_c4', kind: 'coin', tx: 18, ty: 6 },
      { id: 'f2_c5', kind: 'coin', tx: 11, ty: 9 },
      { id: 'f2_c6', kind: 'coin', tx: 12, ty: 9 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'foundry_1', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'foundry_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'gear', tx: 6, ty: 10 },
      { kind: 'gear', tx: 17, ty: 10 },
      { kind: 'chain', tx: 11, ty: 2, suspended: true },
      { kind: 'chain', tx: 12, ty: 2, suspended: true },
    ],
  },

  // Room 9: Low heavy forge vault w/ wedges, bounce pads & Memory Shard
  {
    id: 'foundry_3',
    name: 'Crucible Core',
    subtitle: 'Deflector Vault',
    biome: 'foundry',
    cols: 24,
    rows: 14,
    mapX: 5,
    mapY: 3,
    archetype: 'vault',
    landmark: 'The Crucible Deflector Bell',
    inscription: 'Brass mirrors remember the angle of every spark.',
    tag: 'challenge',
    hint: 'Follow the wedges to the eastern alcove',
    atlasBounds: { x: 0, y: 0, w: 23, h: 13 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> observatory_1
      '#####T...T....T...T#####', // 1 carved jamb at (9,1)
      '#...7..............9..##', // 2 SE / SW wedges
      '#.....................##', // 3
      'A.....................##', // 4
      '......................##', // 5 exit L 5..7
      '..........P..P........##', // 6 bounce pair
      '......................##', // 7
      '###T...###....###...#.T#', // 8 solid sill under exit L(5..7)
      '#...1..###....###..3#..#', // 9 NE / NW wedges + relic vault ceiling
      '#...#..................#', // 10
      '#...#..^........^......#', // 11
      '#TTTTTTTTTTTTTTTTTTTTTT#', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'foundry_3_trail0', kind: 'coin', tx: 15, ty: 10 },
      { id: 'foundry_3_trail1', kind: 'coin', tx: 14, ty: 2 },
      { id: 'foundry_3_trail2', kind: 'coin', tx: 9, ty: 10 },
      { id: 'foundry_3_trail3', kind: 'coin', tx: 9, ty: 2 },
      { id: 'f3_relic', kind: 'relic', tx: 21, ty: 11, fragmentId: 'frag_foundry' },
      { id: 'f3_l1', kind: 'laser', tx: 7, ty: 2, endTx: 7, endTy: 5, period: 2.8, phase: 0.4 },
      { id: 'f3_c1', kind: 'coin', tx: 6, ty: 2 },
      { id: 'f3_c2', kind: 'coin', tx: 17, ty: 2 },
      { id: 'f3_c3', kind: 'coin', tx: 6, ty: 9 },
      { id: 'f3_c4', kind: 'coin', tx: 17, ty: 9 },
      { id: 'f3_c5', kind: 'coin', tx: 11, ty: 10 },
      { id: 'f3_c6', kind: 'coin', tx: 12, ty: 10 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'foundry_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'observatory_1', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'bell', tx: 15, ty: 3, suspended: true },
      { kind: 'gear', tx: 2, ty: 3, scale: 1.15 },
      { kind: 'chain', tx: 15, ty: 2, suspended: true },
      { kind: 'hearth', tx: 2, ty: 11 },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. MOONLIT ARCHIVE (archive) — Paired Runes, Sealed Folios & Lunar Core
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 10: Stepped reading gallery — Pell, Waystone & non-axis Rune pair
  {
    id: 'archive_1',
    name: 'Silver Index',
    subtitle: 'Reading Gallery',
    biome: 'archive',
    cols: 24,
    rows: 14,
    mapX: 1,
    mapY: 2,
    archetype: 'gallery',
    landmark: "Pell's Suspended Scroll Rack",
    inscription: 'Ink stays wet here, waiting to learn which way is down.',
    hint: 'Paired runes fold the floor — always across diagonal axes',
    atlasBounds: { x: 0, y: 0, w: 24, h: 13 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> jade_1
      '#####T...T....T...T#####', // 1 carved jamb at (9,1)
      '#..#................#..#', // 2
      '#..#.....######.....#..#', // 3
      'A......................A', // 4
      '........................', // 5 exit L/R 5..7
      '........................', // 6
      '........................', // 7
      '###T...#........#...T###', // 8 solid sills under L/R exits
      '#......#...##...#......#', // 9
      '#...#..............#...#', // 10
      '#...#..............#...#', // 11
      '#TTTTTTTTTTTTTTTTTTTTTT#', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'archive_1_guard', kind: 'retract_spike', tx: 8, ty: 11, side: 'down', period: 2.7, phase: 0.5 },
      { id: 'archive_1_trail0', kind: 'coin', tx: 18, ty: 2 },
      { id: 'archive_1_trail1', kind: 'coin', tx: 12, ty: 8 },
      { id: 'archive_1_trail2', kind: 'coin', tx: 15, ty: 8 },
      { id: 'archive_1_trail3', kind: 'coin', tx: 12, ty: 2 },
      { id: 'a1_waystone', kind: 'waystone', tx: 11, ty: 11, gateName: 'Silver Index' },
      { id: 'a1_carto', kind: 'npc_carto', tx: 15, ty: 11, label: 'Pell' },
      { id: 'a1_rr1', kind: 'rune_red', tx: 5, ty: 2, pair: 'a1_pair' },
      { id: 'a1_rr2', kind: 'rune_red', tx: 18, ty: 11, pair: 'a1_pair' },
      { id: 'a1_c1', kind: 'coin', tx: 8, ty: 2 },
      { id: 'a1_c2', kind: 'coin', tx: 15, ty: 2 },
      { id: 'a1_c3', kind: 'coin', tx: 11, ty: 5 },
      { id: 'a1_c4', kind: 'coin', tx: 12, ty: 5 },
      { id: 'a1_c5', kind: 'coin', tx: 9, ty: 11 },
      { id: 'a1_c6', kind: 'coin', tx: 13, ty: 11 },
    ],
    exits: [
      { dir: 'right', from: 5, to: 7, targetRoom: 'vermilion_1', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'left', from: 5, to: 7, targetRoom: 'archive_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'jade_1', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'scroll_rack', tx: 6, ty: 11, scale: 1.15 },
      { kind: 'scroll_rack', tx: 17, ty: 11, scale: 1.15 },
      { kind: 'lantern_hanging', tx: 11, ty: 4, suspended: true },
      { kind: 'banner', tx: 7, ty: 2, suspended: true },
      { kind: 'banner', tx: 16, ty: 2, suspended: true },
    ],
  },

  // Room 11: Cramped vaulted scriptorium —  Memory Shard a2_relic
  {
    id: 'archive_2',
    name: 'Folded Folio',
    subtitle: 'Sunken Scriptorium',
    biome: 'archive',
    cols: 24,
    rows: 14,
    mapX: 0,
    mapY: 2,
    archetype: 'vault',
    landmark: 'The Folded Margin Desk',
    inscription: 'Small scraps of paper outlast iron doors.',
    tag: 'secret',
    hint: 'Look beneath the western shelf for a shard',
    atlasBounds: { x: 1, y: 0, w: 23, h: 13 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> archive_3
      '######T..T....T..T######', // 1 carved jamb at (9,1)
      '##..###.#......#.###..##', // 2
      '#...#.#..........#.#...#', // 3
      '#......................A', // 4
      '#.......................', // 5 exit R 5..7
      '#.......................', // 6
      '#.......................', // 7
      '#...###..........###T###', // 8 solid sill under exit R(5..7)
      '#...###...####...###...#', // 9
      '#..................#...#', // 10
      '#.......#..^^..#...#...#', // 11
      '#TTTTTTT#..TT..#TTTTTTT#', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'archive_2_trail0', kind: 'coin', tx: 17, ty: 4 },
      { id: 'archive_2_trail1', kind: 'coin', tx: 17, ty: 7 },
      { id: 'archive_2_trail2', kind: 'coin', tx: 20, ty: 7 },
      { id: 'archive_2_trail3', kind: 'coin', tx: 22, ty: 7 },
      { id: 'a2_relic', kind: 'relic', tx: 2, ty: 11, fragmentId: 'frag_archive' },
      { id: 'a2_rj1', kind: 'rune_jade', tx: 6, ty: 5, pair: 'a2_j' },
      { id: 'a2_rj2', kind: 'rune_jade', tx: 17, ty: 11, pair: 'a2_j' },
      { id: 'a2_rs1', kind: 'retract_spike', tx: 10, ty: 8, side: 'down', period: 2.5, phase: 0.0 },
      { id: 'a2_rs2', kind: 'retract_spike', tx: 13, ty: 8, side: 'down', period: 2.5, phase: 1.25 },
      { id: 'a2_c1', kind: 'coin', tx: 9, ty: 4 },
      { id: 'a2_c2', kind: 'coin', tx: 14, ty: 4 },
      { id: 'a2_c3', kind: 'coin', tx: 11, ty: 3 },
      { id: 'a2_c4', kind: 'coin', tx: 12, ty: 3 },
      { id: 'a2_c5', kind: 'coin', tx: 6, ty: 11 },
      { id: 'a2_c6', kind: 'coin', tx: 16, ty: 11 },
    ],
    exits: [
      { dir: 'right', from: 5, to: 7, targetRoom: 'archive_1', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'archive_3', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'scroll_rack', tx: 7, ty: 11 },
      { kind: 'scroll_rack', tx: 16, ty: 11 },
      { kind: 'astrolabe', tx: 11, ty: 6 },
      { kind: 'inscription', tx: 21, ty: 11 },
      { kind: 'lantern_hanging', tx: 8, ty: 4, suspended: true },
    ],
  },

  // Room 12: Tall hushed reliquary chimney cradling the LUNAR CORE
  {
    id: 'archive_3',
    name: 'Moonlit Reliquary',
    subtitle: 'Lunar Core Sanctum',
    biome: 'archive',
    cols: 24,
    rows: 14,
    mapX: 0,
    mapY: 1,
    archetype: 'sanctum',
    landmark: 'The Moonlit Astrolabe Cradle',
    inscription: 'High north through the hush lies the Fracture.',
    tag: 'challenge',
    objective: 'Claim the Lunar Core',
    hint: 'Use the paired runes and crumble sill to reach the Lunar Core',
    atlasBounds: { x: 5, y: 0, w: 14, h: 14 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> fracture_1
      '#####T...T....T...T#####', // 1 carved jamb at (9,1)
      '#####T..RR.##.RR..T#####', // 2 narrow sanctum chimney!
      '#####T............T#####', // 3
      '#####T.T#......#T.T#####', // 4
      '#####T............T#####', // 5
      '#####T............T#####', // 6
      '#####T..#T....T#..T#####', // 7
      '#####T............T#####', // 8
      '#####T...R.##.R...T#####', // 9
      '#####T............T#####', // 10
      '#####T..^......^..T#####', // 11
      '#####TTTTT....TTTTT#####', // 12 exit D 10..13, solid jamb at (9,12)
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'archive_3_arc0', kind: 'coin', tx: 10, ty: 3 },
      { id: 'archive_3_arc1', kind: 'coin', tx: 13, ty: 3 },
      { id: 'archive_3_arc2', kind: 'coin', tx: 10, ty: 7 },
      { id: 'archive_3_arc3', kind: 'coin', tx: 13, ty: 7 },
      { id: 'archive_3_trail0', kind: 'coin', tx: 17, ty: 5 },
      { id: 'archive_3_trail1', kind: 'coin', tx: 17, ty: 8 },
      { id: 'archive_3_trail2', kind: 'coin', tx: 17, ty: 11 },
      { id: 'archive_3_trail3', kind: 'coin', tx: 15, ty: 8 },
      { id: 'a3_core', kind: 'core', tx: 11, ty: 5, coreId: 'lunar' },
      { id: 'a3_rr1', kind: 'rune_red', tx: 6, ty: 5, pair: 'a3_r' },
      { id: 'a3_rr2', kind: 'rune_red', tx: 11, ty: 8, pair: 'a3_r' },
      { id: 'a3_c1', kind: 'coin', tx: 7, ty: 2 },
      { id: 'a3_c2', kind: 'coin', tx: 16, ty: 2 },
      { id: 'a3_c3', kind: 'coin', tx: 9, ty: 5 },
      { id: 'a3_c4', kind: 'coin', tx: 14, ty: 5 },
      { id: 'a3_c5', kind: 'coin', tx: 11, ty: 10 },
      { id: 'a3_c6', kind: 'coin', tx: 12, ty: 10 },
    ],
    exits: [
      { dir: 'down', from: 10, to: 13, targetRoom: 'archive_2', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'fracture_1', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'astrolabe', tx: 11, ty: 5, scale: 1.35 },
      { kind: 'observatory_ring', tx: 11, ty: 5 },
      { kind: 'statue', tx: 7, ty: 11 },
      { kind: 'statue', tx: 16, ty: 11 },
      { kind: 'banner', tx: 8, ty: 2, suspended: true },
      { kind: 'banner', tx: 15, ty: 2, suspended: true },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. OVERGROWN CISTERN (jade) — Arched Basins, Saws, Coral & Tide Core
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 13: Arched flooded basin — Mina, Waystone & intro bronze saws
  {
    id: 'jade_1',
    name: 'Sluice Walk',
    subtitle: 'Mossy Cistern',
    biome: 'jade',
    cols: 24,
    rows: 14,
    mapX: 1,
    mapY: 1,
    archetype: 'cistern',
    landmark: "Mina's Mossy Tea Bench",
    inscription: 'Even sideways water remembers how to nurse a flower.',
    hint: 'Time the sweeping bronze blade-wheels between the coral piers',
    atlasBounds: { x: 0, y: 0, w: 24, h: 13 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> fracture_2
      '#####T...T....T...T#####', // 1 carved jamb at (9,1)
      '#...#..............#...#', // 2
      '#...#..............#...#', // 3
      'A......................A', // 4
      '#.......................', // 5 exit R 5..7
      '#.......................', // 6
      '#.......................', // 7
      '#...#..............#T###', // 8 Wait: close left wall cleanly below in edit? No, fix right now:
      '#...#..............#...#', // 9
      '#...#..............#...#', // 10
      '#...#...##....##...#...#', // 11
      '#TTTTTTTTT....TTTTTTTTT#', // 12 exit D 10..13 -> archive_1
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'jade_1_trail0', kind: 'coin', tx: 14, ty: 2 },
      { id: 'jade_1_trail1', kind: 'coin', tx: 9, ty: 2 },
      { id: 'jade_1_trail2', kind: 'coin', tx: 18, ty: 2 },
      { id: 'jade_1_trail3', kind: 'coin', tx: 5, ty: 2 },
      { id: 'j1_waystone', kind: 'waystone', tx: 2, ty: 11, gateName: 'Sluice Walk' },
      { id: 'j1_courier', kind: 'npc_courier', tx: 6, ty: 11, label: 'Mina' },
      { id: 'j1_saw1', kind: 'saw', tx: 11, ty: 4, dx: 1, dy: 0, range: 4, speed: 1.7 },
      { id: 'j1_saw2', kind: 'saw', tx: 11, ty: 8, dx: 1, dy: 0, range: 4, speed: 1.9 },
      { id: 'j1_c1', kind: 'coin', tx: 6, ty: 6 },
      { id: 'j1_c2', kind: 'coin', tx: 11, ty: 2 },
      { id: 'j1_c3', kind: 'coin', tx: 12, ty: 2 },
      { id: 'j1_c4', kind: 'coin', tx: 17, ty: 6 },
      { id: 'j1_c5', kind: 'coin', tx: 11, ty: 6 },
      { id: 'j1_c6', kind: 'coin', tx: 12, ty: 6 },
    ],
    exits: [
      { dir: 'down', from: 10, to: 13, targetRoom: 'archive_1', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'jade_2', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'fracture_2', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'bench', tx: 6, ty: 11 },
      { kind: 'teacup', tx: 7, ty: 11 },
      { kind: 'coral', tx: 3, ty: 11, scale: 1.15 },
      { kind: 'coral', tx: 20, ty: 11, scale: 1.2 },
      { kind: 'vine', tx: 8, ty: 1, suspended: true },
      { kind: 'vine', tx: 15, ty: 1, suspended: true },
      { kind: 'water_column', tx: 19, ty: 11 },
    ],
  },

  // Room 14: Deep flooded bell cistern — twin vertical saws & Memory Shard j2_relic
  {
    id: 'jade_2',
    name: 'Cistern Arch',
    subtitle: 'Flooded Basin',
    biome: 'jade',
    cols: 24,
    rows: 14,
    mapX: 2,
    mapY: 1,
    archetype: 'cistern',
    landmark: 'The Flooded Bell Cistern',
    inscription: 'Coral grows upward even when the sky forgets which way is up.',
    tag: 'secret',
    hint: 'Bounce cushions return your mid-air turn pearl',
    atlasBounds: { x: 0, y: 1, w: 24, h: 13 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '###TTTTT........TTTTT###', // 1
      '#..###............###..#', // 2
      '#......................#', // 3
      'A...#..............#...A', // 4
      '........................', // 5 exit L/R 5..7
      '..........P..P..........', // 6 bounce pair
      '........................', // 7
      '###T..............##T###', // 8 solid sills under L/R exits
      '#..#...................#', // 9
      '#...###..........###...#', // 10
      '#...#..............#...#', // 11
      '#TTTTTTTTT....TTTTTTTTT#', // 12 exit D 10..13 -> vermilion_1
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'jade_2_trail0', kind: 'coin', tx: 20, ty: 3 },
      { id: 'jade_2_trail1', kind: 'coin', tx: 3, ty: 3 },
      { id: 'jade_2_trail2', kind: 'coin', tx: 22, ty: 3 },
      { id: 'jade_2_trail3', kind: 'coin', tx: 1, ty: 3 },
      { id: 'j2_relic', kind: 'relic', tx: 11, ty: 1, fragmentId: 'frag_cistern' },
      { id: 'j2_saw1', kind: 'saw', tx: 8, ty: 4, dx: 0, dy: 1, range: 2, speed: 1.8 },
      { id: 'j2_saw2', kind: 'saw', tx: 15, ty: 4, dx: 0, dy: 1, range: 2, speed: 1.8 },
      { id: 'j2_c1', kind: 'coin', tx: 6, ty: 3 },
      { id: 'j2_c2', kind: 'coin', tx: 17, ty: 3 },
      { id: 'j2_c3', kind: 'coin', tx: 11, ty: 4 },
      { id: 'j2_c4', kind: 'coin', tx: 12, ty: 4 },
      { id: 'j2_c5', kind: 'coin', tx: 11, ty: 9 },
      { id: 'j2_c6', kind: 'coin', tx: 12, ty: 9 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'jade_1', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'down', from: 10, to: 13, targetRoom: 'vermilion_1', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'jade_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'bell', tx: 15, ty: 3, suspended: true },
      { kind: 'coral', tx: 6, ty: 11 },
      { kind: 'coral', tx: 17, ty: 11 },
      { kind: 'vine', tx: 12, ty: 1, suspended: true },
      { kind: 'water_column', tx: 18, ty: 11 },
    ],
  },

  // Room 15: Intimate DEAD-END Tide Core Sanctum (1 exit!)
  {
    id: 'jade_3',
    name: 'Tidebell Chamber',
    subtitle: 'Tide Core Sanctum',
    biome: 'jade',
    cols: 24,
    rows: 14,
    mapX: 3,
    mapY: 1,
    archetype: 'sanctum',
    landmark: 'The Singing Tidebell',
    inscription: 'Strike nothing — listen to the bell still dreaming of shore.',
    tag: 'challenge',
    objective: 'Claim the Tide Core',
    hint: 'Use the jade cushions and corner wedges to sweep the Tide Core',
    atlasBounds: { x: 0, y: 2, w: 19, h: 11 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '##7..............9######', // 2 SE/SW wedges, thick eastern sanctum stone!
      '#.................######', // 3
      'A....T#......#T...######', // 4
      '..................######', // 5 exit L 5..7
      '...P...........P..######', // 6 bounce pair
      '..................######', // 7
      '###T.T........T...######', // 8 solid sill under exit L(5..7)
      '#..1..###..###..3.######', // 9 NE/NW wedges
      '#.T..............T######', // 10
      '#...^..#.##.#..^..######', // 11
      '#TTTTTTTTTTTTTTTTT######', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'jade_3_arc0', kind: 'coin', tx: 4, ty: 5 },
      { id: 'jade_3_arc1', kind: 'coin', tx: 7, ty: 5 },
      { id: 'jade_3_arc2', kind: 'coin', tx: 12, ty: 5 },
      { id: 'jade_3_arc3', kind: 'coin', tx: 16, ty: 5 },
      { id: 'jade_3_trail0', kind: 'coin', tx: 14, ty: 9 },
      { id: 'jade_3_trail1', kind: 'coin', tx: 3, ty: 2 },
      { id: 'jade_3_trail2', kind: 'coin', tx: 16, ty: 2 },
      { id: 'jade_3_trail3', kind: 'coin', tx: 12, ty: 2 },
      { id: 'j3_core', kind: 'core', tx: 10, ty: 5, coreId: 'tide' },
      { id: 'j3_saw1', kind: 'saw', tx: 10, ty: 8, dx: 1, dy: 0, range: 3, speed: 2.0 },
      { id: 'j3_rs1', kind: 'retract_spike', tx: 9, ty: 10, side: 'down', period: 2.4, phase: 0.0 },
      { id: 'j3_c1', kind: 'coin', tx: 6, ty: 2 },
      { id: 'j3_c2', kind: 'coin', tx: 14, ty: 2 },
      { id: 'j3_c3', kind: 'coin', tx: 6, ty: 6 },
      { id: 'j3_c4', kind: 'coin', tx: 14, ty: 6 },
      { id: 'j3_c5', kind: 'coin', tx: 10, ty: 3 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'jade_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'bell', tx: 10, ty: 3, suspended: true, scale: 1.3 },
      { kind: 'coral', tx: 2, ty: 11, scale: 1.2 },
      { kind: 'coral', tx: 16, ty: 11, scale: 1.1 },
      { kind: 'vine', tx: 6, ty: 2, suspended: true },
      { kind: 'vine', tx: 13, ty: 2, suspended: true },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. THE HOLLOW OBSERVATORY (observatory) — Sentries, Lenses & Echo Spire
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 16: Domed cathedral balcony — The Pale Choir, Waystone & Sentries
  {
    id: 'observatory_1',
    name: 'Lens Balcony',
    subtitle: 'Starlit Observatory',
    biome: 'observatory',
    cols: 24,
    rows: 14,
    mapX: 5,
    mapY: 2,
    archetype: 'cathedral',
    landmark: 'The Cantilevered Star Telescope',
    inscription: 'Once an hour the dying star blinks, checking on us.',
    hint: 'Stone sentries flare amber before speaking in straight bolts',
    atlasBounds: { x: 0, y: 0, w: 22, h: 14 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> observatory_3
      '#####T...T....T...T#####', // 1 carved jamb at (9,1)
      '#...#..............#..##', // 2
      '#...#..............#..##', // 3
      'A.....................##', // 4
      '......................##', // 5 exit L 5..7 -> vermilion_3
      '......................##', // 6
      '......................##', // 7
      '###T..#..........#....##', // 8 solid sill under exit L(5..7)
      '#...#..............#..##', // 9
      '#...#..............#..##', // 10
      '#...#...##....##...#..##', // 11
      '#TTTTTTTTT....TTTTTTTT##', // 12 exit D 10..13 -> foundry_3
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'observatory_1_trail0', kind: 'coin', tx: 6, ty: 9 },
      { id: 'observatory_1_trail1', kind: 'coin', tx: 18, ty: 3 },
      { id: 'observatory_1_trail2', kind: 'coin', tx: 18, ty: 6 },
      { id: 'observatory_1_trail3', kind: 'coin', tx: 21, ty: 6 },
      { id: 'o1_waystone', kind: 'waystone', tx: 17, ty: 11, gateName: 'Lens Balcony' },
      { id: 'o1_guardian', kind: 'npc_guardian', tx: 6, ty: 11, label: 'The Pale Choir' },
      { id: 'o1_s1', kind: 'sentry', tx: 5, ty: 3, side: 'right', period: 2.5, phase: 0.0 },
      { id: 'o1_s2', kind: 'sentry', tx: 18, ty: 9, side: 'left', period: 2.5, phase: 1.25 },
      { id: 'o1_c1', kind: 'coin', tx: 9, ty: 3 },
      { id: 'o1_c2', kind: 'coin', tx: 14, ty: 3 },
      { id: 'o1_c3', kind: 'coin', tx: 11, ty: 5 },
      { id: 'o1_c4', kind: 'coin', tx: 12, ty: 5 },
      { id: 'o1_c5', kind: 'coin', tx: 9, ty: 9 },
      { id: 'o1_c6', kind: 'coin', tx: 14, ty: 9 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'vermilion_3', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'down', from: 10, to: 13, targetRoom: 'foundry_3', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'observatory_3', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'telescope', tx: 20, ty: 11, scale: 1.25 },
      { kind: 'observatory_ring', tx: 11, ty: 5 },
      { kind: 'astrolabe', tx: 11, ty: 6 },
      { kind: 'pillar', tx: 7, ty: 11 },
      { kind: 'pillar', tx: 15, ty: 11 },
    ],
  },

  // Room 17: High meridian bridge catwalk — vertical lasers, upper lens Relic o2_relic
  {
    id: 'observatory_2',
    name: 'Meridian Well',
    subtitle: 'Starlit Catwalk',
    biome: 'observatory',
    cols: 24,
    rows: 14,
    mapX: 4,
    mapY: 1,
    archetype: 'bridge',
    landmark: 'The Meridian Glass Ring',
    inscription: 'Frost glass remembers every constellation that drifted past.',
    tag: 'secret',
    hint: 'Slip between the lens beams — north rises directly to the Apex',
    atlasBounds: { x: 4, y: 0, w: 20, h: 11 },
    layout: [
      //012345678901234567890123
      '#########T....T#########', // 0 exit U 10..13 -> vault_2
      '####T....T....T........#', // 1 carved jamb at (9,1)
      '####T.#..........#.....#', // 2
      '####T..................#', // 3
      '####T.#..........#.....A', // 4
      '####T...................', // 5 exit R 5..7 -> observatory_3
      '####T...................', // 6
      '####T...................', // 7
      '####T.#..........#..T###', // 8 solid sill under exit R(5..7)
      '####T.#...#..#...#.....#', // 9
      '####T.^..........^.....#', // 10
      '########################', // 11 thick carved cliff floor!
      '########################', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'observatory_2_trail0', kind: 'coin', tx: 15, ty: 10 },
      { id: 'observatory_2_trail1', kind: 'coin', tx: 14, ty: 2 },
      { id: 'observatory_2_trail2', kind: 'coin', tx: 9, ty: 10 },
      { id: 'observatory_2_trail3', kind: 'coin', tx: 17, ty: 6 },
      { id: 'o2_relic', kind: 'relic', tx: 19, ty: 2, fragmentId: 'frag_observatory' },
      { id: 'o2_l1', kind: 'laser', tx: 8, ty: 2, endTx: 8, endTy: 6, period: 2.5, phase: 0.0 },
      { id: 'o2_l2', kind: 'laser', tx: 16, ty: 2, endTx: 16, endTy: 6, period: 2.5, phase: 1.25 },
      { id: 'o2_s1', kind: 'sentry', tx: 7, ty: 9, side: 'right', period: 2.4, phase: 0.6 },
      { id: 'o2_s2', kind: 'sentry', tx: 16, ty: 4, side: 'left', period: 2.4, phase: 1.8 },
      { id: 'o2_c1', kind: 'coin', tx: 11, ty: 2 },
      { id: 'o2_c2', kind: 'coin', tx: 12, ty: 2 },
      { id: 'o2_c3', kind: 'coin', tx: 11, ty: 6 },
      { id: 'o2_c4', kind: 'coin', tx: 14, ty: 6 },
      { id: 'o2_c5', kind: 'coin', tx: 11, ty: 10 },
      { id: 'o2_c6', kind: 'coin', tx: 12, ty: 10 },
    ],
    exits: [
      { dir: 'right', from: 5, to: 7, targetRoom: 'observatory_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'up', from: 10, to: 13, targetRoom: 'vault_2', targetTx: 10, targetTy: 12, targetAttach: 'left' },
    ],
    props: [
      { kind: 'observatory_ring', tx: 12, ty: 4 },
      { kind: 'telescope', tx: 21, ty: 10 },
      { kind: 'crystal', tx: 6, ty: 10 },
      { kind: 'crystal', tx: 18, ty: 10 },
    ],
  },

  // Room 18: Steep narrow obsidian spire chimney — Echo Wisp pursuit!
  {
    id: 'observatory_3',
    name: 'Echo Spire',
    subtitle: 'Delayed Pursuit',
    biome: 'observatory',
    cols: 24,
    rows: 14,
    mapX: 5,
    mapY: 1,
    archetype: 'shaft',
    landmark: 'The Echoing Spire Lens',
    inscription: 'The Echo only treads the footprints you left behind.',
    tag: 'challenge',
    hint: 'Keep moving — the Echo Wisp retraces your path after a delay',
    atlasBounds: { x: 0, y: 2, w: 20, h: 12 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '##..#....######....#####', // 2
      '#..................#####', // 3
      'A..................#####', // 4
      '...................#####', // 5 exit L 5..7 -> observatory_2
      '...................#####', // 6
      '...................#####', // 7
      '###T..#..........#.#####', // 8 solid sill under exit L(5..7)
      '#...#..............#####', // 9
      '#...#...RR....RR...#####', // 10
      '#...#..............#####', // 11
      '#TTTTTTTTT....TTTTT#####', // 12 exit D 10..13 -> observatory_1
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'o3_wisp', kind: 'wisp', tx: 17, ty: 11 },
      { id: 'o3_s1', kind: 'sentry', tx: 5, ty: 9, side: 'right', period: 2.6, phase: 0.2 },
      { id: 'o3_c1', kind: 'coin', tx: 7, ty: 3 },
      { id: 'o3_c2', kind: 'coin', tx: 15, ty: 3 },
      { id: 'o3_c3', kind: 'coin', tx: 11, ty: 5 },
      { id: 'o3_c4', kind: 'coin', tx: 12, ty: 5 },
      { id: 'o3_c5', kind: 'coin', tx: 11, ty: 9 },
      { id: 'o3_c6', kind: 'coin', tx: 12, ty: 9 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'observatory_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'down', from: 10, to: 13, targetRoom: 'observatory_1', targetTx: 10, targetTy: 1, targetAttach: 'left' },
    ],
    props: [
      { kind: 'astrolabe', tx: 11, ty: 6 },
      { kind: 'observatory_ring', tx: 11, ty: 4, suspended: true },
      { kind: 'crystal', tx: 16, ty: 3 },
      { kind: 'crystal', tx: 5, ty: 3 },
      { kind: 'telescope', tx: 17, ty: 11 },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. THE FRACTURE (fracture) — Rift Basalt, Wind-Rails & Zenith Core
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 19: Diagonal cracked basalt vault — Waystone & wind-rail skyline
  {
    id: 'fracture_1',
    name: 'First Seam',
    subtitle: 'Rift Vault',
    biome: 'fracture',
    cols: 24,
    rows: 14,
    mapX: 0,
    mapY: 0,
    archetype: 'vault',
    landmark: 'The First Rift Scar',
    inscription: 'Here stone forgot it had ever been one piece.',
    hint: 'Momentum survives the seam — ride the wind rails east',
    atlasBounds: { x: 2, y: 2, w: 22, h: 12 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '##..W......RR......D...#', // 2 wind rail skyline (clear >= 6)
      '##..#..................#', // 3
      '##.....................A', // 4
      '##......................', // 5 exit R 5..7 -> fracture_2
      '##......................', // 6
      '##......................', // 7
      '##..###..#....#..###T###', // 8 solid sill under exit R(5..7)
      '##...R............R....#', // 9
      '##...#..###..###..#....#', // 10
      '##...#............#....#', // 11
      '##TTTTTTTT....TTTTTTTTT#', // 12 exit D 10..13 -> archive_3
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'fr1_rail', kind: 'laser', tx: 17, ty: 7, endTx: 19, endTy: 7, period: 2.8, phase: 0.6 },
      { id: 'fracture_1_guard', kind: 'wisp', tx: 12, ty: 3 },
      { id: 'fracture_1_trail0', kind: 'coin', tx: 15, ty: 11 },
      { id: 'fracture_1_trail1', kind: 'coin', tx: 9, ty: 11 },
      { id: 'fracture_1_trail2', kind: 'coin', tx: 6, ty: 11 },
      { id: 'fracture_1_trail3', kind: 'coin', tx: 18, ty: 2 },
      { id: 'fr1_waystone', kind: 'waystone', tx: 4, ty: 11, gateName: 'First Seam' },
      { id: 'fr1_saw1', kind: 'saw', tx: 11, ty: 5, dx: 1, dy: 0, range: 4, speed: 2.1 },
      { id: 'fr1_l1', kind: 'laser', tx: 9, ty: 7, endTx: 14, endTy: 7, period: 2.5, phase: 0.4 },
      { id: 'fr1_c1', kind: 'coin', tx: 7, ty: 2 },
      { id: 'fr1_c2', kind: 'coin', tx: 16, ty: 2 },
      { id: 'fr1_c3', kind: 'coin', tx: 11, ty: 3 },
      { id: 'fr1_c4', kind: 'coin', tx: 12, ty: 3 },
      { id: 'fr1_c5', kind: 'coin', tx: 11, ty: 11 },
      { id: 'fr1_c6', kind: 'coin', tx: 12, ty: 11 },
    ],
    exits: [
      { dir: 'down', from: 10, to: 13, targetRoom: 'archive_3', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'fracture_2', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'crystal', tx: 7, ty: 11 },
      { kind: 'crystal', tx: 16, ty: 11 },
      { kind: 'chain', tx: 8, ty: 2, suspended: true },
      { kind: 'chain', tx: 15, ty: 2, suspended: true },
    ],
  },

  // Room 20: Narrow jagged bridge spanning basalt rift void
  {
    id: 'fracture_2',
    name: 'Prismatic Drift',
    subtitle: 'Basalt Span',
    biome: 'fracture',
    cols: 24,
    rows: 14,
    mapX: 1,
    mapY: 0,
    archetype: 'bridge',
    landmark: 'The Prismatic Rift Span',
    inscription: 'Light fractures softly where the pendulum tore free.',
    hint: 'Paired runes bridge the chasm diagonally across the saw line',
    atlasBounds: { x: 0, y: 1, w: 24, h: 13 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '###TT..............TT###', // 1
      '#..7................9..#', // 2 SE/SW wedges
      '#......................#', // 3
      'A......................A', // 4
      '........................', // 5 exit L/R 5..7
      '........................', // 6
      '........................', // 7
      '###T...#........#...T###', // 8 solid sills under L/R exits
      '#..#...###....###...#..#', // 9
      '#......................#', // 10
      '#..^................^..#', // 11
      '#TTTTTTTTT....TTTTTTTTT#', // 12 exit D 10..13 -> jade_1
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'fracture_2_trail0', kind: 'coin', tx: 19, ty: 2 },
      { id: 'fracture_2_trail1', kind: 'coin', tx: 14, ty: 10 },
      { id: 'fracture_2_trail2', kind: 'coin', tx: 9, ty: 10 },
      { id: 'fracture_2_trail3', kind: 'coin', tx: 4, ty: 2 },
      { id: 'fr2_rr1', kind: 'rune_red', tx: 4, ty: 4, pair: 'fr2_r' },
      { id: 'fr2_rr2', kind: 'rune_red', tx: 19, ty: 10, pair: 'fr2_r' },
      { id: 'fr2_saw1', kind: 'saw', tx: 11, ty: 4, dx: 1, dy: 0, range: 3, speed: 2.2 },
      { id: 'fr2_c1', kind: 'coin', tx: 7, ty: 2 },
      { id: 'fr2_c2', kind: 'coin', tx: 16, ty: 2 },
      { id: 'fr2_c3', kind: 'coin', tx: 11, ty: 6 },
      { id: 'fr2_c4', kind: 'coin', tx: 12, ty: 6 },
      { id: 'fr2_c5', kind: 'coin', tx: 17, ty: 10 },
      { id: 'fr2_c6', kind: 'coin', tx: 6, ty: 10 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'fracture_1', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'down', from: 10, to: 13, targetRoom: 'jade_1', targetTx: 10, targetTy: 1, targetAttach: 'left' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'fracture_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'crystal', tx: 11, ty: 1 },
      { kind: 'crystal', tx: 12, ty: 1 },
      { kind: 'crystal', tx: 5, ty: 11 },
      { kind: 'crystal', tx: 18, ty: 11 },
      { kind: 'chain', tx: 10, ty: 1, suspended: true },
    ],
  },

  // Room 21: DEAD-END Zenith Core Sanctum beneath The Severed Pendulum + Relic fr3_relic!
  {
    id: 'fracture_3',
    name: 'The Zenith Seam',
    subtitle: 'Zenith Core Sanctum',
    biome: 'fracture',
    cols: 24,
    rows: 14,
    mapX: 2,
    mapY: 0,
    archetype: 'sanctum',
    landmark: 'The Severed Pendulum',
    inscription: 'Cut to keep one gentle Tuesday forever.',
    tag: 'challenge',
    objective: 'Claim the Zenith Core',
    hint: 'Thread lasers and wind-rails to reach Zenith — check the upper alcove',
    atlasBounds: { x: 0, y: 1, w: 21, h: 12 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '##TTTT............TTT###', // 1
      '#..W...R..##..R...L..###', // 2 wind rails feed center (clear >= 3)
      '#....................###', // 3
      'A..T#...........#T...###', // 4
      '.....................###', // 5 exit L 5..7
      '.........P..P........###', // 6 bounce pair
      '................T....###', // 7
      '###T..###....###.....###', // 8 solid sill under exit L(5..7)
      '#...#............#...###', // 9
      '#...#..T......T..#...###', // 10
      '#...#..^......^..#...###', // 11
      '#TTTTTTTTTTTTTTTTTTTT###', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'fracture_3_arc0', kind: 'coin', tx: 3, ty: 5 },
      { id: 'fracture_3_arc1', kind: 'coin', tx: 6, ty: 5 },
      { id: 'fracture_3_arc2', kind: 'coin', tx: 14, ty: 5 },
      { id: 'fracture_3_arc3', kind: 'coin', tx: 18, ty: 5 },
      { id: 'fracture_3_trail0', kind: 'coin', tx: 13, ty: 7 },
      { id: 'fracture_3_trail1', kind: 'coin', tx: 13, ty: 1 },
      { id: 'fracture_3_trail2', kind: 'coin', tx: 10, ty: 1 },
      { id: 'fracture_3_trail3', kind: 'coin', tx: 8, ty: 7 },
      { id: 'fr3_core', kind: 'core', tx: 10, ty: 4, coreId: 'zenith' },
      { id: 'fr3_relic', kind: 'relic', tx: 19, ty: 3, fragmentId: 'frag_fracture' },
      { id: 'fr3_l1', kind: 'laser', tx: 6, ty: 3, endTx: 6, endTy: 7, period: 2.4, phase: 0.0 },
      { id: 'fr3_saw1', kind: 'saw', tx: 10, ty: 10, dx: 1, dy: 0, range: 2, speed: 2.2 },
      { id: 'fr3_c1', kind: 'coin', tx: 5, ty: 2 },
      { id: 'fr3_c2', kind: 'coin', tx: 16, ty: 2 },
      { id: 'fr3_c3', kind: 'coin', tx: 8, ty: 4 },
      { id: 'fr3_c4', kind: 'coin', tx: 13, ty: 4 },
      { id: 'fr3_c5', kind: 'coin', tx: 10, ty: 8 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'fracture_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'pendulum', tx: 10, ty: 3, suspended: true, scale: 1.4, label: 'Severed Pendulum' },
      { kind: 'astrolabe', tx: 10, ty: 4 },
      { kind: 'crystal', tx: 2, ty: 3 },
      { kind: 'crystal', tx: 18, ty: 11 },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. THE APEX HEART (vault) — Quiet Rest Alcove, Mirrored Span & Finale Apse
  // ═══════════════════════════════════════════════════════════════════════════

  // Room 22: Quiet dead-end ivory rest cloister (1 exit — Waystone calm breath!)
  {
    id: 'vault_1',
    name: 'Ivory Nave',
    subtitle: 'Rest Cloister',
    biome: 'vault',
    cols: 24,
    rows: 14,
    mapX: 3,
    mapY: 0,
    archetype: 'alcove',
    landmark: 'The Alabaster Still-Pool',
    inscription: 'Pause a heartbeat; east lies everything that waited for you.',
    hint: 'Return through the Waystone or carry all three Cores east',
    atlasBounds: { x: 6, y: 2, w: 18, h: 10 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '########################', // 1
      '######TTT........TTTT###', // 2
      '######T..............###', // 3
      '######T...##..##.....##A', // 4
      '######T.................', // 5 exit R 5..7 -> vault_2
      '######T.................', // 6
      '######T.................', // 7
      '######T...######.....T##', // 8 solid sill under exit R(5..7)
      '######T..............###', // 9
      '######T..............###', // 10
      '######TTTTTTTTTTTTTTTT##', // 11
      '########################', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'vault_1_guard', kind: 'laser', tx: 15, ty: 6, endTx: 19, endTy: 6, period: 2.8, phase: 0.8 },
      { id: 'vault_1_trail0', kind: 'coin', tx: 18, ty: 3 },
      { id: 'vault_1_trail1', kind: 'coin', tx: 15, ty: 3 },
      { id: 'vault_1_trail2', kind: 'coin', tx: 20, ty: 3 },
      { id: 'vault_1_trail3', kind: 'coin', tx: 10, ty: 3 },
      { id: 'va1_waystone', kind: 'waystone', tx: 12, ty: 10, gateName: 'Ivory Nave' },
      { id: 'va1_c1', kind: 'coin', tx: 9, ty: 6 },
      { id: 'va1_c2', kind: 'coin', tx: 12, ty: 6 },
      { id: 'va1_c3', kind: 'coin', tx: 15, ty: 6 },
      { id: 'va1_c4', kind: 'coin', tx: 18, ty: 6 },
      { id: 'va1_c5', kind: 'coin', tx: 12, ty: 3 },
    ],
    exits: [
      { dir: 'right', from: 5, to: 7, targetRoom: 'vault_2', targetTx: 1, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'astrolabe', tx: 12, ty: 5, scale: 1.25 },
      { kind: 'bench', tx: 9, ty: 10 },
      { kind: 'banner', tx: 10, ty: 2, suspended: true },
      { kind: 'banner', tx: 15, ty: 2, suspended: true },
      { kind: 'lantern_hanging', tx: 17, ty: 3, suspended: true },
    ],
  },

  // Room 23: Sweeping mirrored alabaster finale bridge — keeps world-check.mjs regression coords!
  {
    id: 'vault_2',
    name: 'Symmetry Span',
    subtitle: 'Final Synthesis',
    biome: 'vault',
    cols: 24,
    rows: 14,
    mapX: 4,
    mapY: 0,
    archetype: 'bridge',
    landmark: 'The Symmetry Archway',
    inscription: 'Every lesson learned below echoes in ivory above.',
    tag: 'challenge',
    hint: 'Ride the mirrored rails and cushions straight east to the Apex Heart',
    atlasBounds: { x: 0, y: 1, w: 24, h: 13 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '###TT..............TT###', // 1
      '#..7..W...D..D...L..9..#', // 2 exact W(6,2), D(10,2), D(13,2), L(17,2)!
      '#......................#', // 3
      'A......................A', // 4
      '........................', // 5 exit L/R 5..7
      '..........P..P..........', // 6 bounce center P(10,6), P(13,6)!
      '........................', // 7
      '###T................T###', // 8 solid sills under L/R exits
      'A..1...###....###...3..A', // 9 exact wedgeNE 1(3,9) with (2,10)&(3,10) empty!
      '#......................#', // 10
      '#...^...#......#...^...#', // 11
      '#TTTTTTTTT....TTTTTTTTT#', // 12 exit D 10..13 -> observatory_2
      '#########T....T#########', // 13
    ],
    entities: [
      { id: 'va2_l1', kind: 'laser', tx: 7, ty: 3, endTx: 7, endTy: 7, period: 2.3, phase: 0.0 },
      { id: 'va2_l2', kind: 'laser', tx: 16, ty: 3, endTx: 16, endTy: 7, period: 2.3, phase: 1.15 },
      { id: 'va2_saw1', kind: 'saw', tx: 11, ty: 4, dx: 1, dy: 0, range: 3, speed: 2.2 },
      { id: 'va2_saw2', kind: 'saw', tx: 11, ty: 8, dx: 1, dy: 0, range: 3, speed: 2.2 },
      { id: 'va2_c1', kind: 'coin', tx: 9, ty: 2 },
      { id: 'va2_c2', kind: 'coin', tx: 14, ty: 2 },
      { id: 'va2_c3', kind: 'coin', tx: 6, ty: 6 },
      { id: 'va2_c4', kind: 'coin', tx: 17, ty: 6 },
      { id: 'va2_c5', kind: 'coin', tx: 11, ty: 10 },
      { id: 'va2_c6', kind: 'coin', tx: 12, ty: 10 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'vault_1', targetTx: 22, targetTy: 7, targetAttach: 'down' },
      { dir: 'right', from: 5, to: 7, targetRoom: 'vault_3', targetTx: 1, targetTy: 7, targetAttach: 'down' },
      { dir: 'down', from: 10, to: 13, targetRoom: 'observatory_2', targetTx: 10, targetTy: 1, targetAttach: 'left' },
    ],
    props: [
      { kind: 'statue', tx: 2, ty: 11 },
      { kind: 'statue', tx: 21, ty: 11 },
      { kind: 'banner', tx: 11, ty: 1, suspended: true },
      { kind: 'banner', tx: 12, ty: 1, suspended: true },
      { kind: 'observatory_ring', tx: 11, ty: 5 },
    ],
  },

  // Room 24: DEAD-END Luminous Ivory Apex Heart Cathedral (1 exit — Finale!)
  {
    id: 'vault_3',
    name: 'The Apex Heart',
    subtitle: 'Heart of the Vessel',
    biome: 'vault',
    cols: 24,
    rows: 14,
    mapX: 5,
    mapY: 0,
    archetype: 'cathedral',
    landmark: 'The Apex Heart Orrery',
    inscription: 'When three rings answer one another, dust remembers the floor.',
    tag: 'finale',
    objective: 'Seat Tide, Lunar & Zenith Cores',
    hint: 'Step beside each alabaster cradle to let the final hour exhale',
    atlasBounds: { x: 0, y: 1, w: 23, h: 12 },
    layout: [
      //012345678901234567890123
      '########################', // 0
      '###TTTTT........TTTTT###', // 1
      '#T....................T#', // 2
      '#......................#', // 3
      'A......................#', // 4
      '.......................#', // 5 exit L 5..7 -> vault_2
      '.......................#', // 6
      '.......................#', // 7
      '###T.................T##', // 8 solid sill under exit L(5..7)
      '#.........####.........#', // 9 elevated central Lunar cradle
      '#......................#', // 10
      '#..###..##....##..###..#', // 11 side cradles Tide & Zenith
      '#TTTTTTTTTTTTTTTTTTTTTT#', // 12
      '########################', // 13
    ],
    entities: [
      { id: 'vault_3_trail0', kind: 'coin', tx: 15, ty: 1 },
      { id: 'vault_3_trail1', kind: 'coin', tx: 12, ty: 1 },
      { id: 'vault_3_trail2', kind: 'coin', tx: 9, ty: 1 },
      { id: 'vault_3_trail3', kind: 'coin', tx: 18, ty: 4 },
      { id: 'va3_waystone', kind: 'waystone', tx: 3, ty: 10, gateName: 'Apex Heart' },
      { id: 'va3_guardian', kind: 'npc_guardian', tx: 19, ty: 10, label: 'The Pale Choir' },
      { id: 'ped_tide', kind: 'pedestal', tx: 8, ty: 10, coreId: 'tide' },
      { id: 'ped_lunar', kind: 'pedestal', tx: 11, ty: 8, coreId: 'lunar' },
      { id: 'ped_zenith', kind: 'pedestal', tx: 15, ty: 10, coreId: 'zenith' },
      { id: 'va3_c1', kind: 'coin', tx: 8, ty: 4 },
      { id: 'va3_c2', kind: 'coin', tx: 11, ty: 3 },
      { id: 'va3_c3', kind: 'coin', tx: 12, ty: 3 },
      { id: 'va3_c4', kind: 'coin', tx: 15, ty: 4 },
    ],
    exits: [
      { dir: 'left', from: 5, to: 7, targetRoom: 'vault_2', targetTx: 22, targetTy: 7, targetAttach: 'down' },
    ],
    props: [
      { kind: 'astrolabe', tx: 11, ty: 5, scale: 1.55 },
      { kind: 'observatory_ring', tx: 11, ty: 5, suspended: true, scale: 1.45 },
      { kind: 'pendulum', tx: 11, ty: 3, suspended: true },
      { kind: 'statue', tx: 5, ty: 10 },
      { kind: 'statue', tx: 17, ty: 10 },
      { kind: 'banner', tx: 6, ty: 2, suspended: true },
      { kind: 'banner', tx: 17, ty: 2, suspended: true },
    ],
  },
];

export const ROOM_MAP: Record<string, RoomDef> = Object.fromEntries(
  WORLD_ROOMS.map((r) => [r.id, r]),
);

export const TOTAL_COINS = WORLD_ROOMS.reduce(
  (sum, r) => sum + r.entities.filter((e) => e.kind === 'coin').length,
  0,
);

export const TOTAL_RELICS = WORLD_ROOMS.reduce(
  (sum, r) => sum + r.entities.filter((e) => e.kind === 'relic').length,
  0,
);
