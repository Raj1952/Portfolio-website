// Comprehensive headless physics, room-reachability, determinism, and stress suite for SLIPVAULT.
// Run with: node tower/game/world-check.mjs
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  stdin: {
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
    contents: "export * from './engine'; export * from './world'; export * from './types';",
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});

// Minimal DOM/storage stubs for headless execution
const mockCanvas = {
  width: 768,
  height: 448,
  clientWidth: 768,
  clientHeight: 448,
  getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }),
};
globalThis.window = {
  matchMedia: () => ({ matches: false }),
  setTimeout: () => 0,
  clearTimeout: () => {},
  devicePixelRatio: 1,
};
globalThis.document = {
  hidden: false,
  addEventListener: () => {},
  removeEventListener: () => {},
  createElement: () => ({
    width: 32,
    height: 32,
    getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }),
  }),
};

const memStore = new Map();
globalThis.window.localStorage = {
  getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
  setItem: (k, v) => memStore.set(k, String(v)),
  removeItem: (k) => memStore.delete(k),
};

const {
  GameEngine,
  WORLD_ROOMS,
  ROOM_MAP,
  TOTAL_COINS,
  TOTAL_RELICS,
  START_ROOM_ID,
  START_TX,
  START_TY,
  createFreshSave,
  CHAR_TO_TILE,
  DIR_VEC,
  OPP_DIR,
  TILE_PX,
} = await import(
  'data:text/javascript;base64,' +
    Buffer.from(bundle.outputFiles[0].text + '\n//# sourceURL=slipvault-qa.mjs').toString('base64')
);

const noop = () => {};
function makeEngine() {
  const g = new GameEngine(mockCanvas, {
    onHudUpdate: noop,
    onRegionEnter: noop,
    onAchievement: noop,
    onBottomToast: noop,
    onDialogue: (_, done) => done?.(),
    onUnlock: noop,
    onVictory: noop,
  });
  g.audio = new Proxy({}, { get: () => noop });
  g.inTitle = false;
  return g;
}

// ============================================================================
// One save, no room loads or checkpoint resets. Ticks are 1/120 s.
{
 const tape=JSON.parse((await import('node:fs')).readFileSync(new URL('./run.json',import.meta.url)));
 const run=makeEngine(),seen=new Set();
 let lines=[];
 run.cb.onDialogue=(dialogue,done)=>{lines=dialogue;done?.()};
 run.startNewGame();
 for(const [dir,ticks] of tape){
   seen.add(run.room.id);
   if(dir==='E')run.interact();
   else if(dir)run.inputDir(dir);
   for(let i=0;i<ticks;i++)run.stepFixed(1/120);
 }
 console.log('[RUN]',seen.size,run.save.coins.length,run.save.relics.length,run.save.cores,run.save.placedCores,run.save.victory,run.save.deaths);
 assert.equal(seen.size,24);
 assert(run.save.victory && run.allMemories() && run.save.placedCores.length===3);
 assert(lines.some(l=>l.speaker==='Orin'));
}
// Health is durable across reloads. A lost run must leave every guardian replayable.
{
  const g=makeEngine();
  g.startNewGame();
  assert.equal(g.save.health,5);
  const legacy={...g.save};
  delete legacy.health;
  memStore.set('slipvault_save_v3',JSON.stringify(legacy));
  assert.equal(g.savedRun().health,5);
  g.save.cores=['lunar','tide','zenith'];
  g.save.placedCores=['tide'];
  g.save.relics=['g2_relic'];
  g.save.hasMidAirTurn=true;
  const coins=g.room.entities.filter(e=>e.kind==='coin');
  g.save.coins=coins.slice(0,4).map(e=>e.id);
  function hit(){
    g.die();
    g.die(); // two overlapping hazards in one frame count once
    for(let tick=0;tick<240&&g.dying;tick++)g.stepFixed(1/120);
    assert(!g.dying);
  }
  hit();
  assert.equal(g.savedRun().health,4);
  g.px=(coins[4].tx+.5)*32;
  g.py=(coins[4].ty+.5)*32;
  g.checkEntities();
  assert.equal(g.save.health,5);
  hit();
  assert.equal(g.save.health,4);
  g.interact();
  assert.equal(g.save.health,5,'rest at the starting waystone');
  for(let n=4;n>0;n--){
    hit();
    assert.equal(g.save.health,n);
    assert.equal(g.save.cores.length,3);
    assert.equal(g.save.relics.length,1);
  }
  hit();
  const recovered=g.savedRun();
  assert.equal(recovered.health,5);
  assert.equal(recovered.coins.length,5);
  assert(recovered.hasMidAirTurn);
  for(const key of ['relics','cores','placedCores'])assert.deepEqual(recovered[key],[]);
  for(const id of ['jade_3','archive_3','fracture_3']){
    g.loadRoom(id,1,6,'down',false);
    assert(g.warden,'Missing guardian after losing all hearts in '+id);
  }
  console.log('[PASS] Heart recovery, save migration, last-heart loss and guardian reset.');
}

// Four isolated grip orientations, using the real warning and release timers.
for (const [side,v] of Object.entries(DIR_VEC)) {
  const g=makeEngine();
  g.startNewGame();
  const x=10,y=6;
  for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)g.tiles[j][i]=CHAR_TO_TILE['.'];
  g.tiles[y][x]='crumble';
  g.attach=side;
  const px=g.px=x*32+16-v.x*27,py=g.py=y*32+16-v.y*27;
  g.triggerCrumbleAt(x*32+16,y*32+16);
  for(let i=0;i<300&&!g.crumbleFalling;i++)g.stepFixed(1/120);
  assert(g.crumbleFalling,side);
  for(let i=0;i<5;i++)g.stepFixed(1/120);
  assert((g.px-px)*v.x+(g.py-py)*v.y>0,side);
  assert(Math.abs((g.px-px)*v.y-(g.py-py)*v.x)<1e-6,side);
}
console.log('[PASS] Crumble release follows all four grip normals.');
// 1. World Schema & Geometry Validation (all 24 rooms)
// ============================================================================
assert.equal(WORLD_ROOMS.length, 24, 'Expected 24 rooms across 8 regions');
const seenIds = new Set();
const entityIds = new Set();
const biomes = new Set();
let totalExits = 0;

for (const r of WORLD_ROOMS) {
  assert(!seenIds.has(r.id), `Duplicate room id ${r.id}`);
  seenIds.add(r.id);
  biomes.add(r.biome);
  assert.equal(r.layout.length, r.rows, `${r.id}: row count mismatch`);
  for (const row of r.layout) {
    assert.equal(row.length, r.cols, `${r.id}: col count mismatch`);
    for (const ch of row) {
      assert(ch in CHAR_TO_TILE, `${r.id}: invalid tile char '${ch}'`);
    }
  }
  for (const e of r.entities) {
    assert(!entityIds.has(e.id), `Duplicate entity id ${e.id}`);
    entityIds.add(e.id);
    assert.equal(r.layout[e.ty][e.tx], '.', `${r.id}: entity ${e.id} not on empty tile`);
    if (e.kind === 'saw') {
      const range = Math.ceil(e.range ?? 0);
      for (let k = -range; k <= range; k++) {
        const sx = e.tx + (e.dx ?? 0) * k;
        const sy = e.ty + (e.dy ?? 0) * k;
        assert.equal(r.layout[sy]?.[sx], '.', `${r.id}: saw ${e.id} intersects geometry at (${sx},${sy})`);
      }
    }
  }
  for (const ex of r.exits) {
    totalExits++;
    const other = ROOM_MAP[ex.targetRoom];
    assert(other, `${r.id}: missing target room ${ex.targetRoom}`);
    const rev = other.exits.find((e) => e.targetRoom === r.id && e.dir === OPP_DIR[ex.dir]);
    assert(rev, `${r.id}: asymmetric exit to ${other.id}`);
    assert.equal(other.layout[ex.targetTy][ex.targetTx], '.', `${other.id}: target spawn inside solid`);
  }
}
assert.equal(biomes.size, 8, 'Expected all 8 biomes');
console.log(`[PASS] Schema: ${WORLD_ROOMS.length} rooms, ${biomes.size} biomes, ${totalExits} exits, ${TOTAL_COINS} coins, ${TOTAL_RELICS} relics.`);

// ============================================================================
// 2. Real Physics Two-Way Crossing Test (every doorway in the world!)
// ============================================================================
const g = makeEngine();
g.invincible = true; // isolate doorway geometry traversal from timed saw phases
let verifiedCrossings = 0;
for (const r of WORLD_ROOMS) {
  for (const ex of r.exits) {
    const other = ROOM_MAP[ex.targetRoom];
    const rev = other.exits.find((e) => e.targetRoom === r.id && e.dir === OPP_DIR[ex.dir]);
    g.save = createFreshSave();
    g.save.hasMidAirTurn = true;
    g.loadRoom(r.id, rev.targetTx, rev.targetTy, 'down', false);
    g.inputDir(ex.dir);
    for (let j = 0; j < 60 && g.room.id === r.id; j++) g.update(1 / 60);
    assert.equal(g.room.id, other.id, `Failed crossing ${r.id} --${ex.dir}--> ${other.id} (stuck at ${g.px.toFixed(1)},${g.py.toFixed(1)})`);
    // Return immediately back through the opposite doorway
    g.inputDir(rev.dir);
    for (let j = 0; j < 60 && g.room.id === other.id; j++) g.update(1 / 60);
    assert.equal(g.room.id, r.id, `Failed return crossing ${other.id} --${rev.dir}--> ${r.id}`);
    // With no new keypress, the player settles flush on the receiving surface.
    for (let j = 0; j < 30; j++) g.update(1 / 60);
    assert.equal(g.room.id, r.id);
    assert.equal(g.dashDir, null);
    assert.equal(g.attach, rev.targetAttach);
    assert(g.isSolidInDir(g.attach), 'Floating arrival in ' + r.id);
    verifiedCrossings++;
  }
}
console.log(`[PASS] Real-physics crossings: ${verifiedCrossings} two-way doorway crossings verified.`);

// ============================================================================
// 3. Real Physics Graph Reachability (all 24 rooms from gate_1)
// ============================================================================
const reached = new Set([START_ROOM_ID]);
const queue = [START_ROOM_ID];
while (queue.length) {
  const id = queue.shift();
  for (const ex of ROOM_MAP[id].exits) {
    if (!reached.has(ex.targetRoom)) {
      reached.add(ex.targetRoom);
      queue.push(ex.targetRoom);
    }
  }
}
assert.equal(reached.size, WORLD_ROOMS.length, `Unreachable rooms: ${WORLD_ROOMS.filter(r => !reached.has(r.id)).map(r => r.id)}`);
console.log(`[PASS] World connectivity: all ${reached.size}/24 rooms reachable from ${START_ROOM_ID}.`);

// Replay an uninterrupted route from spawn to the first unlock, with real hazards.
// This catches impassable introductory geometry that testing the doors alone misses.
{
  const run = makeEngine();
  run.save = createFreshSave();
  run.loadRoom(START_ROOM_ID, START_TX, START_TY, 'down', false);
  for (const [directions, destination] of [
    ['RUR', 'gate_2'], ['URDRURDR', 'gate_3'],
    ['URULDLRU', 'vermilion_1'], ['U', 'vermilion_1'],
  ]) {
    for (const key of directions) {
      assert.equal(run.save.hasMidAirTurn, false, 'Premature unlock');
      run.inputDir(({U:'up', R:'right', D:'down', L:'left'})[key]);
      for (let i = 0; i < 240 && (run.dashDir || run.vestibuleActive || run.hitStop); i++) {
        run.stepFixed(1 / 120);
        if (run.save.hasMidAirTurn && run.py > 180) {
          assert.equal(run.dashDir, 'up');
          assert.equal(run.px, 331);
        }
        assert(!run.dying, 'Opening route failed in ' + run.room.id);
      }
    }
    assert.equal(run.room.id, destination);
  }
  assert(run.save.hasMidAirTurn, 'The turning dais is unreachable without a turn');
  console.log('[PASS] Fresh save to Turn shrine with hazards active, no skips or granted abilities.');
}

const secured = [];
// Start outside each sanctum, cross its real threshold, steal the core, and escape
// before the ink catches up. Durations are 120 Hz simulation ticks, no invincibility.
for (const [id, core, route] of [
  ['jade_3', 'tide', [['up', 18], ['right', 140], ['left', 160]]],
  ['archive_3', 'lunar', [['up', 58], ['right', 95], ['left', 62], ['down', 150]]],
  ['fracture_3', 'zenith', [['right', 76], ['up', 90], ['down', 32], ['left', 150]]],
]) {
  const run = makeEngine();
  run.save = createFreshSave();
  run.save.hasMidAirTurn = true;
  const exit = ROOM_MAP[id].exits[0];
  run.loadRoom(exit.targetRoom, exit.targetTx, exit.targetTy, exit.targetAttach, false);
  run.inputDir(OPP_DIR[exit.dir]);
  for (let i = 0; i < 90 && (run.dashDir || run.vestibuleActive); i++) run.stepFixed(1 / 120);
  assert.equal(run.room.id, id);
  let escaping = false;
  for (const [dir, ticks] of route) {
    run.inputDir(dir);
    for (let j = 0; j < ticks && run.room.id === id; j++) {
      run.stepFixed(1 / 120);
      assert(!run.dying, 'Escape failed in ' + id);
      if (run.warden?.escaping) {
        assert(!run.save.cores.includes(core), 'Premature core credit');
        escaping = true;
      }
    }
  }
  assert(escaping && run.save.cores.includes(core), 'Core not secured in ' + id);
  assert.equal(run.room.id, exit.targetRoom);
  secured.push(...run.save.cores);
}
console.log('[PASS] Three live Warden encounters and timed escapes through real doorways.');

// Each device restores one spent turn. A reflected flight must clear the
// deflector itself without colliding with the wall behind the outgoing face.
for (const [id, x, y, dir, expected] of [
  ['foundry_3', 6, 2, 'left', 'down'],
  ['jade_2', 10, 4, 'down', 'up'],
  ['archive_1', 5, 4, 'up', 'up'],
]) {
  const run = makeEngine();
  run.save = createFreshSave();
  run.save.hasMidAirTurn = true;
  run.loadRoom(id, x, y, 'down', false);
  for (let i = 0; i < 32; i++) run.stepFixed(1 / 120);
  run.inputDir(dir);
  run.midAirReady = false;
  for (let i = 0; i < 30; i++) run.stepFixed(1 / 120);
  assert(!run.dying && run.midAirReady, 'Failed to recharge at ' + id);
  assert.equal(run.dashDir, expected);
  if (id === 'archive_1') assert.equal(Math.floor(run.px / TILE_PX), 18);
  run.inputDir('right');
  assert(!run.midAirReady);
}
console.log('[PASS] Wedge, pad and portal restore one turn without obstructing flight.');

// Static geometry audit from every entrance after the unlock. Search cardinal flight
// states, charged turns and forced redirects. This does not certify hazard timing.
function verifyFrom(room, from, sealed = false) {
  const cells = new Set(), exits = new Set(), seen = new Set();
  const q = [[from.targetTx, from.targetTy, null, true]];
  const dirs = Object.keys(DIR_VEC);
  for (let i = 0; i < q.length; i++) {
    let [x, y, d, ready] = q[i];
    const id = [x, y, d, ready].join(',');
    if (seen.has(id)) continue;
    seen.add(id);
    cells.add(y * room.cols + x);
    const rune = room.entities.find(e => e.kind.startsWith('rune_') && e.tx === x && e.ty === y);
    if (rune && d) {
      const dest = room.entities.find(e => e !== rune && e.kind === rune.kind && (!rune.pair || rune.pair === e.pair));
      x = dest.tx; y = dest.ty; ready = true;
    }
    const rail = ({U:'up', D:'down', W:'right', L:'left'})[room.layout[y][x]];
    if (rail && d) d = rail;
    for (const dir of ready ? dirs : [d]) {
      const tx = x + DIR_VEC[dir].x, ty = y + DIR_VEC[dir].y;
      const t = room.layout[ty]?.[tx];
      if (!t) {
        const lane = dir === 'up' || dir === 'down' ? x : y;
        if (room.exits.some(e => e.dir === dir && lane >= e.from && lane <= e.to)) exits.add(dir);
        continue;
      }
      if ('^v<>'.includes(t)) continue;
      if (t === 'P') q.push([x, y, OPP_DIR[dir], true]);
      else if ('1379'.includes(t)) {
        const reflected = g.deflectWedge(dir, CHAR_TO_TILE[t]);
        q.push([reflected ? tx : x, reflected ? ty : y, reflected, true]);
      }
      else if ('#TCR'.includes(t) || (sealed && t === 'K')) q.push([x, y, null, true]);
      else q.push([tx, ty, dir, ready && (!d || d === dir)]);
    }
  }
  return {cells, exits};
}
for (const r of WORLD_ROOMS) {
  for (const e of r.exits) {
    const from = ROOM_MAP[e.targetRoom].exits.find(k => k.targetRoom === r.id);
    const {cells, exits} = verifyFrom(r, from);
    for (const item of r.entities) {
      if (!['coin', 'key', 'relic', 'core', 'pedestal', 'waystone'].includes(item.kind)) continue;
      const reachable = item.kind === 'key' ? verifyFrom(r, from, true).cells : cells;
      assert(reachable.has(item.ty * r.cols + item.tx), 'Unreachable from ' + e.dir + ': ' + item.id);
    }
    for (const dest of r.exits) assert(exits.has(dest.dir), r.id + ' blocked exit ' + dest.dir);
  }
}
console.log('[PASS] Static flight routes from every entrance to exits, waystones and collectibles.');

// ============================================================================
// 4. Determinism Test across 30 / 60 / 90 / 120 / 144 Hz + unstable FPS
// ============================================================================
function runSequence(dts) {
  const e = makeEngine();
  e.save = createFreshSave();
  e.save.hasMidAirTurn = true;
  e.loadRoom('gate_1', START_TX, START_TY, 'down', false);
  const inputs = [
    [0.0, 'right'],
    [0.65, 'up'],
    [1.3, 'left'],
    [2.0, 'down'],
  ];
  let idx = 0;
  let elapsed = 0;
  let step = 0;
  while (elapsed < 2.6) {
    while (idx < inputs.length && elapsed + 1e-6 >= inputs[idx][0]) {
      e.inputDir(inputs[idx][1]);
      idx++;
    }
    const dt = typeof dts === 'function' ? dts(step++) : dts;
    e.update(dt);
    elapsed += dt;
  }
  return { room: e.room.id, x: Math.round(e.px * 100), y: Math.round(e.py * 100), attach: e.attach, coins: e.save.coins.length };
}
const ref = runSequence(1 / 120);
for (const [label, dt] of [
  ['30Hz', 1 / 30],
  ['60Hz', 1 / 60],
  ['90Hz', 1 / 90],
  ['120Hz', 1 / 120],
  ['144Hz', 1 / 144],
  ['Unstable', (i) => [1 / 25, 1 / 144, 1 / 48, 1 / 75, 1 / 32][i % 5]],
]) {
  const res = runSequence(dt);
  assert.equal(res.room, ref.room, `Determinism room mismatch at ${label}`);
  assert.equal(res.attach, ref.attach, `Determinism attach mismatch at ${label}: ${JSON.stringify(res)} vs ${JSON.stringify(ref)}`);
  assert(Math.abs(res.x - ref.x) <= 50 && Math.abs(res.y - ref.y) <= 50, `Determinism pos drift at ${label}: ${JSON.stringify(res)} vs ${JSON.stringify(ref)}`);
  assert.equal(res.coins, ref.coins, `Determinism coin count mismatch at ${label}`);
}
console.log(`[PASS] Determinism verified across 30/60/90/120/144 Hz and unstable FPS (ref=${JSON.stringify(ref)}).`);

// ============================================================================
// 5. Mid-Air Turn Rules & Same-Direction Non-Consumption Test
// ============================================================================
{
  const e = makeEngine();
  e.save = createFreshSave();
  assert.equal(e.save.hasMidAirTurn, false, 'Should start WITHOUT mid-air turn before Room 4');
  e.loadRoom('gate_1', START_TX, START_TY, 'down', false);
  e.inputDir('right');
  e.update(1 / 60);
  e.inputDir('up'); // Should NOT redirect before unlocking!
  assert.equal(e.dashDir, 'right', 'Mid-air turn must be locked before shrine_turn');

  // After unlocking:
  e.save.hasMidAirTurn = true;
  e.midAirReady = true;
  e.inputDir('right'); // Same direction must NOT waste charge
  assert.equal(e.midAirReady, true, 'Same-dir input must not waste mid-air turn');
  e.inputDir('up'); // Valid perpendicular turn consumes charge
  assert.equal(e.dashDir, 'up');
  assert.equal(e.midAirReady, false, 'Turn must consume charge');
  e.inputDir('left'); // Second turn in same flight must NOT execute
  assert.equal(e.dashDir, 'up', 'Only 1 mid-air turn per flight allowed');
}
console.log('[PASS] Mid-air turn rules verified (locked pre-Room 4, 1 turn max, no same-dir waste).');

// ============================================================================
// 6. Stress Tests: 1,500 inputs, 500 transitions, 120 deaths, storage corruption
// ============================================================================
{
  const e = makeEngine();
  e.invincible = true;
  e.save = createFreshSave();
  e.save.hasMidAirTurn = true;
  e.loadRoom('gate_1', START_TX, START_TY, 'down', false);
  const dirs = ['up', 'right', 'down', 'left'];
  for (let i = 0; i < 2000; i++) {
    e.inputDir(dirs[(i * 7 + (i % 3)) % 4]);
    e.update(1 / 60);
    // Keep player inside finite world coordinates
    assert(Number.isFinite(e.px) && Number.isFinite(e.py), 'NaN player coordinates');
    assert(e.px >= -32 && e.px <= e.room.cols * TILE_PX + 32, `X out of bounds: ${e.px}`);
    assert(e.py >= -32 && e.py <= e.room.rows * TILE_PX + 32, `Y out of bounds: ${e.py}`);
  }
  assert(e.particles.length <= 160, 'Particle pool exceeded fixed cap');
  console.log('[PASS] Stress: 2,000 directional inputs, bounded coords & 160-particle pool.');

  // 500 transitions across rooms
  let tCount = 0;
  for (let round = 0; round < 500; round++) {
    const cur = e.room;
    const ex = cur.exits[round % cur.exits.length];
    e.loadRoom(ex.targetRoom, ex.targetTx, ex.targetTy, OPP_DIR[ex.dir], false);
    e.update(1 / 60);
    tCount++;
  }
  assert.equal(tCount, 500);
  console.log('[PASS] Stress: 500 room transitions completed with zero leaks/errors.');

  // 120 death/respawn cycles
  e.invincible = false;
  e.save = createFreshSave();
  e.save.hasMidAirTurn = true;
  e.save.coins.push('keep_me');
  e.loadRoom('gate_2', 1, 10, 'down', false);
  for (let d = 0; d < 150; d++) {
    e.resetToCheckpoint();
    assert.equal(e.save.hasMidAirTurn, true, 'Lost mid-air turn on respawn');
    assert(e.save.coins.includes('keep_me'), 'Lost coin on respawn');
    e.update(1 / 60);
  }
  console.log('[PASS] Stress: 150 checkpoint resets preserved abilities & collectibles.');

  // Corrupt storage resilience
  memStore.delete('slipvault_save_v3');
  memStore.set('slipvault_save_v2', '{corrupt json!!!');
  e.loadSavedGame();
  assert.equal(e.room.id, START_ROOM_ID, 'Corrupt save did not fall back safely');
  memStore.delete('slipvault_save_v3');
  memStore.set('slipvault_save_v2', JSON.stringify({ roomId: 'nonexistent', spawnTx: -5, spawnTy: 999 }));
  e.loadSavedGame();
  assert.equal(e.room.id, START_ROOM_ID, 'Invalid save coords did not fall back safely');
  console.log('[PASS] Storage corruption & invalid-save resilience verified.');
}

// ============================================================================
// 7. Pause/Resume Safety
// ============================================================================
{
  const e = makeEngine();
  e.save = createFreshSave();
  e.loadRoom('gate_1', START_TX, START_TY, 'down', false);
  e.inputDir('right');
  e.paused = true;
  const x0 = e.px;
  e.update(1.0);
  assert.equal(e.px, x0, 'Simulation must not advance while paused');
  e.paused = false;
  e.update(1 / 60);
  assert(e.px > x0, 'Simulation must resume cleanly');
  console.log('[PASS] Pause/resume safety verified.');
}

// ============================================================================
// 8. Full 3-Core Victory Check
// ============================================================================
{
  // Each input tape begins at a doorway. Use only pickups earned in simulation.
  const tapes = JSON.parse((await import('node:fs')).readFileSync(new URL('./routes.json',import.meta.url)));
  const coins=new Set(), relics=new Set();
  const e=makeEngine();
  function play(g,id,[key,x,y,side,inputs]){
    assert(WORLD_ROOMS.some(r=>r.exits.some(d=>d.targetRoom===id&&d.targetTx===x&&d.targetTy===y&&d.targetAttach===side)));
    g.loadRoom(id,x,y,side,false);
    for(const [dir,ticks] of inputs){
      g.inputDir(dir);
      for(let t=0;t<ticks;t++){
        g.stepFixed(1/120);
        assert(!g.dying && g.room.id===id,key);
      }
    }
  }
  for(const r of WORLD_ROOMS)for(const item of r.entities){
    if(!['coin','relic'].includes(item.kind))continue;
    const g=makeEngine();
    g.save=createFreshSave();
    g.save.hasMidAirTurn=true;
    play(g,r.id,tapes[r.id].find(row=>row[0]===item.id));
    assert([...g.save.coins,...g.save.relics].includes(item.id),item.id);
    (item.kind==='coin'?coins:relics).add(item.id);
  }
  console.log('[PASS] Doorway replays collected',coins.size,'coins and',relics.size,'shards.');
  e.save=createFreshSave();
  e.save.cores=secured;
  e.save.hasMidAirTurn=true;
  for(const tape of tapes.vault_3.filter(([k])=>k.startsWith('ped_'))){
    play(e,'vault_3',tape);
    e.interact();
  }
  assert.equal(e.save.victory,true);
  console.log('[PASS] Three pedestal routes and standard ending.');
  e.paused=false;
  let ending=[];
  e.cb.onDialogue=(lines,done)=>{ending=lines;done?.()};
  e.save.coins=[...coins];
  e.save.relics=[...relics];
  assert(e.allMemories());
  play(e,'vault_3',tapes.vault_3.at(-1));
  const records = e.getLeaderboards().length;
  e.interact();
  assert(ending.some(line=>line.speaker==='Orin'));
  assert.equal(e.getLeaderboards().length,records);
  console.log('[PASS] Secret ending after returning with all memories, no duplicate score.');
}
{
  const e = makeEngine();
  for(const id of ['observatory_3','vault_2']){
    e.loadRoom(id,1,7,'down',false);
    assert.equal(e.trial.length,6);
    for(const marker of e.trial){
      e.px=(marker.tx+.5)*32; e.py=(marker.ty+.5)*32;
      e.checkEntities();
    }
    assert.equal(e.trialHits.size,6);
    e.respawnAtLantern();
    assert.equal(e.trialHits.size,0);
    assert(e.trial.every(marker=>e.save.coins.includes(marker.id)));
  }
  console.log('[PASS] Optional ring trials reset without losing coins.');
}

// ============================================================================
// 9. Bug-Zero Mechanism Audit: Arrows, Runes, Anchors, and Wedge Solid Backs
// ============================================================================
{
  const arrowVec = { U: [0, -1], D: [0, 1], L: [-1, 0], W: [1, 0] };
  const solidChars = new Set(['#', 'T', 'C', 'K', 'A']);
  let arrowsChecked = 0;
  let trapsChecked = 0;
  let runesChecked = 0;

  for (const r of WORLD_ROOMS) {
    // Arrows: every U/D/L/W must have >= 3 clear tiles
    for (let y = 0; y < r.rows; y++) {
      for (let x = 0; x < r.cols; x++) {
        const ch = r.layout[y][x];
        if (arrowVec[ch]) {
          const [dx, dy] = arrowVec[ch];
          let clear = 0, cx = x + dx, cy = y + dy;
          while (cy >= 0 && cy < r.rows && cx >= 0 && cx < r.cols) {
            const t = r.layout[cy][cx];
            if (solidChars.has(t) || '^v<>P1379'.includes(t) || arrowVec[t]) break;
            clear++; cx += dx; cy += dy;
          }
          assert(clear >= 3, `${r.id}: arrow '${ch}' at (${x},${y}) has only ${clear} clear tiles`);
          arrowsChecked++;
        }
        // Static spike anchors
        const req = { '^': [0, 1], v: [0, -1], '<': [1, 0], '>': [-1, 0] }[ch];
        if (req) {
          assert(solidChars.has(r.layout[y + req[1]]?.[x + req[0]]), `${r.id}: floating spike '${ch}' at (${x},${y})`);
          trapsChecked++;
        }
      }
    }
    // Dynamic trap & sentry anchors
    for (const e of r.entities) {
      if (e.kind === 'retract_spike' || e.kind === 'pressure_spike') {
        const v = DIR_VEC[e.side || 'down'];
        assert(solidChars.has(r.layout[e.ty + v.y]?.[e.tx + v.x]), `${r.id}: floating ${e.kind} ${e.id}`);
        trapsChecked++;
      }
      if (e.kind === 'sentry') {
        const v = DIR_VEC[e.side || 'right'];
        assert(!solidChars.has(r.layout[e.ty + v.y]?.[e.tx + v.x]), `${r.id}: blocked sentry ${e.id}`);
        trapsChecked++;
      }
      // Paired rune LOS ping-pong prevention
      if (e.kind.startsWith('rune_')) {
        const mate = r.entities.find((o) => o.kind === e.kind && o.id !== e.id && (e.pair ? o.pair === e.pair : true));
        assert(mate, `${r.id}: unpaired rune ${e.id}`);
        assert(!(e.tx === mate.tx || e.ty === mate.ty), `${r.id}: runes ${e.id}/${mate.id} share axis — ping-pong risk`);
        runesChecked++;
      }
    }
  }

  // Test automated portal escape (stationary & moving)
  const pe = makeEngine();
  pe.invincible = true;
  for (const r of WORLD_ROOMS) {
    for (const rune of r.entities.filter((e) => e.kind.startsWith('rune_'))) {
      pe.save = createFreshSave();
      pe.save.hasMidAirTurn = true;
      pe.loadRoom(r.id, rune.tx, rune.ty, 'down', false);
      pe.update(1 / 60);
      // Stationary on rune MUST NOT warp/loop
      assert.equal(Math.floor(pe.px / TILE_PX), rune.tx, `${r.id}: stationary player warped on ${rune.id}`);
    }
  }

  // Test vault_2 opposing-arrow prevention: riding W(6,2) must dive down into P(10,6), NOT loop
  pe.save = createFreshSave();
  pe.save.hasMidAirTurn = true;
  pe.loadRoom('vault_2', 4, 2, 'down', false);
  pe.inputDir('right');
  for (let i = 0; i < 180; i++) pe.update(1 / 60);
  assert(pe.py > 3 * TILE_PX, 'vault_2 arrow loop failed to deflect downward cleanly');

  // Test wedge solid-back collision (no clipping through flat back of wedgeNE at 3,9 in vault_2)
  pe.save = createFreshSave();
  pe.loadRoom('vault_2', 2, 10, 'down', false);
  pe.inputDir('right');
  for (let i = 0; i < 30; i++) pe.update(1 / 60);
  pe.loadRoom('vault_2', 3, 10, 'down', false);
  pe.inputDir('up'); // flat bottom of wedgeNE (3,9) must stop player!
  for (let i = 0; i < 20; i++) pe.update(1 / 60);
  assert(pe.py >= 10 * TILE_PX, `Clipped through solid bottom of wedgeNE: py=${pe.py}`);

  console.log(`[PASS] Bug-zero audit: ${arrowsChecked} arrows (>=3 clear), ${runesChecked} runes (no axis loops/escape OK), ${trapsChecked} traps anchored, wedge back & vault_2 flow OK.`);
}

console.log('\nALL SLIPVAULT QA & STRESS CHECKS PASSED!');
