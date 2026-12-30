import '@fontsource/cinzel/latin-400.css';
import '@fontsource/cinzel/latin-500.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import '@fontsource-variable/dm-sans';
import '@fontsource/anton/latin-400.css';
import './style.css';
import './field.css';
import './chamber.css';
import './interface.css';
import './atlas.css';
import { renderHearts, heartIcon } from './hearts';
import { installRipple } from './game/ripple';
import { setupPractice } from './practice';
import { GameEngine, MAX_HEALTH, COINS_PER_HEART } from './game/engine';
import { SpriteAtlas } from './game/sprites';
import { BIOME_PALETTES } from './game/palettes';
import {
  MEMORY_FRAGMENTS,
  NPC_PROFILES,
  STORY_EPILOGUE_LINES,
  STORY_OPENING_HOOK,
  STORY_SUBTITLE,
} from './game/story';
import { ROOM_MAP, TOTAL_COINS, TOTAL_RELICS, WORLD_ROOMS, parseRoomTiles } from './game/world';
import type { DialogueLine, Dir, GameSettings, PortraitKind, RoomDef, SaveData, TileKind } from './game/types';

const SETTINGS_KEY = 'slipvault_settings_v2';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const atlas = new SpriteAtlas();
// The guide samples the live sprite atlas so every illustration stays in sync.
import { TilesetAtlas } from './game/tileset';
import { Warden } from './game/warden';
const guideTiles = new TilesetAtlas();
function guardianIcon(id:'lunar'|'tide'|'zenith'){
  return (c:CanvasRenderingContext2D)=>{
    const boss=new Warden(id);
    boss.attack=.86;
    boss.targetX=boss.seal.x;
    boss.targetY=boss.seal.y;
    c.scale(.48,.48);
    c.translate(-boss.seal.x,-boss.seal.y);
    boss.draw(c,true);
  };
}
type Icon = (c: CanvasRenderingContext2D) => void;
const items: [string,string,Icon][] = [
  ['Memory core','Dodge the red band. Grab the glowing orb and escape through a doorway before the ink catches you.', c=>atlas.drawCore(c,0,0,'tide',.2)],
  ['Coin','Every fifth coin restores one heart. You keep your coins even if you lose your last heart.', c=>atlas.drawCoin(c,0,0,.15,0)],
  ['Memory shard','Each of the six shards adds a story to the Atlas. Find all six and every coin for the secret ending.',c=>atlas.drawRelic(c,0,0,.25)],
  ['Waystone','Touch it to light it. Stop beside it and press E to refill your hearts. Select a lit stone in the Atlas to travel.',c=>atlas.drawWaystone(c,0,9,.2,true,BIOME_PALETTES.gate)],
  ['Turn shrine','Touch the shrine in room four to learn the mid-air turn.',c=>atlas.drawShrineTurn(c,0,10,false,.3)],
  ['Homing wisp','The blue hunter wakes when you move. It flies through walls. Dash past it and turn sharply to lose it.',c=>atlas.drawWisp(c,0,0,true,.4)],
  ['Bounce pad','Hit the teal diamond to bounce straight back. You get another midair turn.',c=>guideTiles.drawBounceTile(c,-16,-16,.3)],
  ['Booster','The arrow redirects your dash. Check the lane for a beam before you ride it. Save your turn for the escape.',c=>guideTiles.drawArrowTile(c,-16,-16,'arrowR',.3)],
  ['Cracked stone','Dash away when it rattles. If it breaks, you drift feet first until your threads catch another surface.',c=>guideTiles.drawCrumbleTile(c,-16,-16,'foundry',.82,false,.1)],
  ['Wedge','Strike the sloped face to turn a corner and recharge. The flat back stops you.',c=>guideTiles.drawWedgeTile(c,-16,-16,'wedgeNE',.4)],
  ['Portal','Enter a ring to emerge at its twin with a fresh turn.',c=>atlas.drawRune(c,0,0,'red',.6)],
  ['Spikes','Avoid the tips. Find a bare stretch of wall to land on.',c=>guideTiles.drawSpikeTile(c,-16,-16,'spikeU',BIOME_PALETTES.gate)],
  ['Retracting spikes','Wait for the points to slide back into the wall, then cross.',c=>atlas.drawRetractTrap(c,0,0,'up','active',1,.3)],
  ['Saw','Watch it travel along its track. Cross just after it passes.',c=>atlas.drawSaw(c,0,0,.4)],
  ['Sentry','The barrel flashes before it fires. Leave its line of fire.',c=>atlas.drawSentry(c,0,0,'right','warn',.4)],
  ['Timed beam','A thin line warns you. Cross after the bright beam fades.',c=>{c.fillStyle='#ff615c';c.fillRect(-19,-2,38,4);c.fillStyle='#fff1b0';c.fillRect(-19,-.6,38,1.2);atlas.drawLaserEmitter(c,-18,0,18,0,'active',1,.3)}],
  ['The Drowned Bell','Tide fires across your row. Dash up or down when the red band locks on.',guardianIcon('tide')],
  ['The Index','Lunar targets your column. Move sideways, then take the core through a vertical exit.',guardianIcon('lunar')],
  ['The Split Hour','Zenith alternates columns and rows. Follow the small arrows out of the band. Take the core and outrun the ink.',guardianIcon('zenith')],
];
const tip=document.createElement('aside');
tip.id='item-tip';
tip.setAttribute('role','tooltip');
tip.hidden=true;
document.body.append(tip);
let activeItem: HTMLElement | null=null;
let tipTimeout = 0;
function dismissTip(){
  window.clearTimeout(tipTimeout);
  activeItem?.removeAttribute('aria-describedby');
  activeItem=null;
  tip.hidden=true;
}
function describeItem(el:HTMLElement,label:string,copy:string){
  const show=()=>{
    if (!el.getClientRects().length) return;
    dismissTip();
    activeItem=el;
    el.setAttribute('aria-describedby',tip.id);
    const heading=document.createElement('strong');
    heading.textContent=label;
    tip.replaceChildren(heading,copy);
    tip.hidden=false;
    if (matchMedia('(pointer:coarse)').matches) tipTimeout=window.setTimeout(dismissTip,4800);
    const r=el.getBoundingClientRect();
    tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,r.left+r.width/2-tip.offsetWidth/2))+'px';
    tip.style.top=(r.bottom+12+tip.offsetHeight<innerHeight?r.bottom+10:r.top-tip.offsetHeight-10)+'px';
  };
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show();});
  el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse' && activeItem===el)dismissTip();});
  el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))show();});
  el.addEventListener('blur',()=>{if(activeItem===el)dismissTip();});
  el.addEventListener('click',show);
}
window.addEventListener('pointerdown',e=>{if(!activeItem?.contains(e.target as Node))dismissTip();},true);
window.addEventListener('scroll',dismissTip,true);
window.addEventListener('resize',dismissTip);
for (const small of [false,true]) {
  const root = $(small ? 'mission-items' : 'item-guide');
  if (!small) {
    const note=document.createElement('div');
    note.className='life-guide';
    note.innerHTML=`<span aria-hidden="true">${heartIcon}</span>
      <div><strong>Five hearts</strong>Each hit costs one heart. Lose the last one and your shards and cores return to their rooms, including cores already on stands. You keep your coins, map and abilities.</div>`;
    root.append(note);
  }
  for (const [label,copy,draw] of items.slice(0,small?3:items.length)) {
    const row = document.createElement(small?'button':'div');
    const icon = document.createElement('canvas');
    icon.width=icon.height=120;
    const ctx=icon.getContext('2d')!;
    ctx.translate(60,60);
    const scale = small ? 3.4 : 2.35;
    ctx.scale(scale,scale);
    draw(ctx);
    const text=document.createElement('div');
    const title=document.createElement('strong');
    title.textContent=label;
    text.append(title);
    if(!small) text.append(copy);
    row.append(icon,text);
    root.append(row);
    if (small) describeItem(row,label,copy);
  }
}
const gameCanvas = $<HTMLCanvasElement>('game-canvas');
const portraitCanvas = $<HTMLCanvasElement>('portrait-canvas');
const mapCanvas = $<HTMLCanvasElement>('map-canvas');

const titleScreen = $('title-screen');
const vaultNav = $('vault-nav');
const hud = $('hud');
const hudCoins = $('hud-coins');
const hudRelics = $('hud-relics');
const hudCores = $('hud-cores');
const hudCoreTriad = $('hud-core-triad');
const hudTimer = $('hud-timer');
const hudDeaths = $('hud-deaths');
const slotTurn = $('slot-turn');
const locationEl = $('location');
const objectiveBanner = $('objective-banner');
const regionPlaque = $('region-plaque');
const regionPlaqueName = $('region-plaque-name');
const regionPlaqueSub = $('region-plaque-sub');
const achToast = $('achievement-toast');
const achTitle = $('ach-title');
const achDesc = $('ach-desc');
const bottomToast = $('bottom-toast');
const bottomToastText = $('bottom-toast-text');
const touchControls = $('touch-controls');
const touchAction = $('touch-action');

const dialogueOverlay = $('dialogue-overlay');
const dialogueSpeaker = $('dialogue-speaker');
const dialogueRole = $('dialogue-role');
const dialogueText = $('dialogue-text');

const unlockModal = $('unlock-modal');
const unlockTitle = $('unlock-title');
const unlockDesc = $('unlock-desc');

const mapOverlay = $('map-overlay');
const mapSheet = mapOverlay.querySelector('.map-sheet') as HTMLElement;
const mapStats = $('map-stats');
const btnMemoriesToggle = $('btn-memories-toggle');
const memoriesCount = $('memories-count');
const memoriesList = $('memories-list');

const pauseOverlay = $('pause-overlay');
const pauseRoomLabel = $('pause-room-label');
const controlsOverlay = $('controls-overlay');
const lbOverlay = $('leaderboard-overlay');
const lbBody = $('leaderboard-body');
const victoryOverlay = $('victory-overlay');
const victoryCopy = $('victory-copy');
const victoryStats = $('victory-stats');
const confirmRun = $<HTMLDialogElement>('restart-dialog');

const soundToggle = $('sound-toggle');
const previewSound = $('preview-sound');
const optMusic = $<HTMLInputElement>('opt-music');
const optSfx = $<HTMLInputElement>('opt-sfx');
const optTimer = $<HTMLInputElement>('opt-timer');
const optReduced = $<HTMLInputElement>('opt-reduced');
const optLowPower = $<HTMLInputElement>('opt-lowpower');
const optSlowMo = $<HTMLInputElement>('opt-slowmo');
const optInvincible = $<HTMLInputElement>('opt-invincible');

const isStandalone = parent === window;

// Sync poetic story copy from the single source of truth
const speechEl = document.getElementById('speech');
if (speechEl) speechEl.textContent = STORY_OPENING_HOOK;
const subtitleEl = document.querySelector('.title-subtitle');
if (subtitleEl) subtitleEl.textContent = STORY_SUBTITLE;

let toastTimer: number | undefined;
let achTimer: number | undefined;
let plaqueTimer: number | undefined;
let mapRaf: number | undefined;

// Role lookup by speaker portrait
const ROLE_BY_PORTRAIT: Record<PortraitKind, string> = {
  player: 'The Last Thread',
  keeper: NPC_PROFILES.npc_keeper.role,
  carto: NPC_PROFILES.npc_carto.role,
  mechanic: NPC_PROFILES.npc_mechanic.role,
  courier: NPC_PROFILES.npc_courier.role,
  guardian: NPC_PROFILES.npc_guardian.role,
};

// Solid tile check for carving true room silhouettes inside Vault Atlas
const SOLID_SILHOUETTE: ReadonlySet<TileKind> = new Set(['solid', 'trim', 'crate', 'keyblock']);

// Cache parsed tile arrays once for zero-overhead Atlas painting
const parsedTileCache = new Map<string, TileKind[][]>();
function getRoomTiles(r: RoomDef): TileKind[][] {
  let cached = parsedTileCache.get(r.id);
  if (!cached) {
    cached = parseRoomTiles(r);
    parsedTileCache.set(r.id, cached);
  }
  return cached;
}

// Compute subtle deterministic paper-grain texture for the parchment-ink Atlas
const atlasGrainCanvas = document.createElement('canvas');
atlasGrainCanvas.width = 160;
atlasGrainCanvas.height = 160;
(() => {
  const gctx = atlasGrainCanvas.getContext('2d');
  if (!gctx) return;
  let seed = 4219;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const px = rnd() * 160;
    const py = rnd() * 160;
    const bright = rnd() > 0.5;
    gctx.fillStyle = bright ? 'rgba(244, 236, 220, 0.032)' : 'rgba(8, 6, 12, 0.055)';
    gctx.fillRect(px, py, 1 + rnd() * 1.4, 1 + rnd() * 1.4);
  }
})();

// Dialogue state
let dlgLines: DialogueLine[] = [];
let dlgIdx = 0;
let dlgChar = 0;
let dlgDoneCb: (() => void) | undefined;
let dlgTypeTimer: number | undefined;

// Settings
const sysReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const settings: GameSettings = {
  music: 0.48,
  sfx: 0.72,
  muted: false,
  showTimer: true,
  reducedMotion: sysReduced,
  lowPower: false,
  slowMo: false,
  invincible: false,
  swipeControls: true,
};

try {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    if (typeof parsed.music === 'number') settings.music = Math.max(0, Math.min(1, parsed.music));
    if (typeof parsed.sfx === 'number') settings.sfx = Math.max(0, Math.min(1, parsed.sfx));
    if (typeof parsed.muted === 'boolean') settings.muted = parsed.muted;
    if (typeof parsed.showTimer === 'boolean') settings.showTimer = parsed.showTimer;
    if (typeof parsed.reducedMotion === 'boolean') settings.reducedMotion = parsed.reducedMotion;
    if (typeof parsed.lowPower === 'boolean') settings.lowPower = parsed.lowPower;
  }
} catch {
  // Ignore unavailable/corrupt storage
}

function formatMs(ms: number): string {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const millis = Math.floor(ms % 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function showRegionPlaque(room: RoomDef) {
  const pal = BIOME_PALETTES[room.biome];
  regionPlaqueName.textContent = pal.name;
  regionPlaqueSub.textContent = `${room.name} · ${pal.subtitle}`;
  regionPlaque.classList.remove('hidden');
  if (!settings.reducedMotion) {
    regionPlaque.style.animation = 'none';
    void regionPlaque.offsetWidth;
    regionPlaque.style.animation = 'plaqueAnim 3.4s cubic-bezier(0.22, 1, 0.36, 1) forwards';
  }
  window.clearTimeout(plaqueTimer);
  plaqueTimer = window.setTimeout(() => regionPlaque.classList.add('hidden'), settings.reducedMotion ? 2300 : 3450);
}

function showBottomToast(text: string) {
  bottomToastText.textContent = text;
  bottomToast.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => bottomToast.classList.add('hidden'), 2400);
}

function showAchievement(title: string, desc: string) {
  achTitle.textContent = title;
  achDesc.textContent = desc;
  achToast.classList.remove('hidden');
  window.clearTimeout(achTimer);
  achTimer = window.setTimeout(() => achToast.classList.add('hidden'), 3600);
}

let lastHud = '';
function updateHud(save: SaveData, room: RoomDef, midAirReady: boolean) {
  const state = [room.id,save.coins.length,save.relics.length,save.cores.join(),save.placedCores.join(),
    save.health,save.deaths,save.hasMidAirTurn,midAirReady,save.keys.length,settings.showTimer,save.victory,
    engine.warden?.escaping,engine.trialHits.size].join('|');
  if (state === lastHud) return;
  lastHud = state;
  renderHearts(save.health,save.coins.length % COINS_PER_HEART);
  hudCoins.textContent = `${save.coins.length}/${TOTAL_COINS}`;
  hudRelics.textContent = `${save.relics.length}/${TOTAL_RELICS}`;

  // Core pearl triad: ○○○ → ●●● subtly colored per core
  const coreOrder: Array<'tide' | 'lunar' | 'zenith'> = ['tide', 'lunar', 'zenith'];
  const pearls = hudCoreTriad.querySelectorAll<HTMLElement>('.core-pearl');
  pearls.forEach((el, i) => {
    const id = coreOrder[i];
    el.classList.toggle('held', save.cores.includes(id));
    el.classList.toggle('placed', save.placedCores.includes(id));
  });
  const coresCount = Math.max(save.cores.length, save.placedCores.length);
  hudCores.textContent = `${save.placedCores.length === 3 ? 3 : coresCount}/3`;

  const locked = !save.hasMidAirTurn;
  slotTurn.classList.toggle('locked', locked);
  slotTurn.classList.toggle('spent', !locked && !midAirReady);
  slotTurn.title = locked
    ? 'Mid-Air Turn (locked)'
    : midAirReady
      ? 'Mid-Air Turn ready'
      : 'Mid-Air Turn spent — land to restore';


  hudTimer.classList.toggle('hidden', !settings.showTimer);
  hudDeaths.classList.toggle('hidden', save.deaths === 0);
  if (settings.showTimer && !save.elapsedMs) hudTimer.textContent = formatMs(0);
  hudDeaths.textContent = `× ${save.deaths}`;

  const loc = room.name;
  if (locationEl.textContent !== loc) locationEl.textContent = loc;
  pauseRoomLabel.textContent = room.name + '  ·  ' + save.health + '/' + MAX_HEALTH + ' hearts';

  let hint = '';
  if (save.victory) hint = save.coins.length === TOTAL_COINS && save.relics.length === TOTAL_RELICS
    ? save.seenDialogues.includes('last-chime') ? 'Every memory restored' : 'Speak to the Pale Choir in the Apex Heart' : 'Seek the missing seconds and six shards';
  else if (engine.warden?.escaping) hint = engine.warden.id === 'lunar' ? 'Escape ↑ or ↓ before the ink' : 'Escape ← before the ink';
  else if (engine.warden) hint = engine.warden.seal.name + ' · evade the red band and seize the core';
  else if (engine.trial.length) hint = 'Optional · touch all rings in one life · ' + engine.trialHits.size + '/' + engine.trial.length;
  else if (room.id === 'vermilion_1' && !save.hasMidAirTurn) hint = 'Awaken the Turn Dais';
  else if (room.id === 'vault_3') hint = `${save.placedCores.length}/3 Memory Cores seated`;
  else if (room.objective) hint = room.objective;

  if (objectiveBanner.textContent !== hint) objectiveBanner.textContent = hint;
  objectiveBanner.classList.toggle('hidden', !hint);
}

function openDialogue(lines: DialogueLine[], onDone?: () => void) {
  dlgLines = lines;
  dlgIdx = 0;
  dlgDoneCb = onDone;
  dialogueOverlay.classList.remove('hidden');
  renderDialogueLine();
}

function renderDialogueLine() {
  const line = dlgLines[dlgIdx];
  if (!line) {
    closeDialogue();
    return;
  }
  dialogueSpeaker.textContent = line.speaker;
  dialogueRole.textContent = ROLE_BY_PORTRAIT[line.portrait] ?? '';
  atlas.drawPortrait(portraitCanvas, line.portrait);
  dlgChar = 0;
  dialogueText.textContent = '';
  window.clearInterval(dlgTypeTimer);
  if (settings.reducedMotion) {
    dlgChar = line.text.length;
    dialogueText.textContent = line.text;
    return;
  }
  const audioAny = engine.audio as unknown as {
    playVoice?: (voice?: DialogueLine['voice']) => void;
    talkBlip?: (speaker: string) => void;
  };
  dlgTypeTimer = window.setInterval(() => {
    dlgChar++;
    dialogueText.textContent = line.text.slice(0, dlgChar);
    if (dlgChar % 3 === 0) {
      if (typeof audioAny.playVoice === 'function' && line.voice) {
        audioAny.playVoice(line.voice);
      } else {
        audioAny.talkBlip?.(line.speaker);
      }
    }
    if (dlgChar >= line.text.length) window.clearInterval(dlgTypeTimer);
  }, 18);
}

function advanceDialogue(skipAll = false) {
  if (dialogueOverlay.classList.contains('hidden')) return;
  if (skipAll) {
    closeDialogue();
    return;
  }
  const line = dlgLines[dlgIdx];
  if (line && dlgChar < line.text.length) {
    window.clearInterval(dlgTypeTimer);
    dlgChar = line.text.length;
    dialogueText.textContent = line.text;
    return;
  }
  dlgIdx++;
  if (dlgIdx >= dlgLines.length) closeDialogue();
  else renderDialogueLine();
}

function closeDialogue() {
  window.clearInterval(dlgTypeTimer);
  dialogueOverlay.classList.add('hidden');
  const cb = dlgDoneCb;
  dlgDoneCb = undefined;
  cb?.();
}

const engine = new GameEngine(gameCanvas, {
  onHudUpdate: updateHud,
  onRegionEnter: showRegionPlaque,
  onAchievement: showAchievement,
  onBottomToast: showBottomToast,
  onDialogue: openDialogue,
  onUnlock: () => {
    const seal=document.createElement('div');
    seal.className='turn-award';
    seal.setAttribute('role','status');
    seal.innerHTML=`<svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="none" stroke="#89ede6"/>
      <path d="M13 36V22Q13 15 20 15H35M28 8L35 15L28 22" fill="none" stroke="#fff4b2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>
      <path d="M13 29L18 36L13 43L8 36Z" fill="#9efff5"/></svg>
      <div><strong>Midair turn learned</strong><br>Change direction once per flight.</div>`;
    hud.append(seal);
    window.setTimeout(()=>seal.remove(),3600);
  },
  onVictory: (save) => {
    hudTimer.textContent = formatMs(save.elapsedMs);
    engine.paused = true;
    const secret = save.coins.length === TOTAL_COINS && save.relics.length === TOTAL_RELICS;
    victoryOverlay.classList.toggle('last-chime', secret);
    victoryOverlay.querySelector('h2')!.textContent = secret ? 'THE LAST CHIME' : 'DUST BEGINS TO FALL';
    victoryCopy.textContent = secret
      ? 'Orin whistles the last note. Somewhere below the arches, a small voice whistles it back. For the first time in a century, the clock ticks twice.'
      : STORY_EPILOGUE_LINES.join(' ');
    victoryStats.innerHTML = `
      <div class="victory-stat">Time<strong>${formatMs(save.elapsedMs)}</strong></div>
      <div class="victory-stat">Falls<strong>${save.deaths}</strong></div>
      <div class="victory-stat">Coins<strong>${save.coins.length}/${TOTAL_COINS}</strong></div>
      <div class="victory-stat">Shards<strong>${save.relics.length}/${TOTAL_RELICS}</strong></div>
    `;
    victoryOverlay.querySelector('.sheet-eyebrow')!.textContent=secret?'Secret ending  ·  100% recovered':'The Apex Heart  ·  3 cores restored';
    victoryOverlay.classList.remove('hidden');
  },
});

for(const [id,index] of [['hud-coins',1],['hud-relics',2],['hud-cores',0]] as const){
  const cell=$(id).closest<HTMLElement>('.hud-readout')!;
  const badge=document.createElement('canvas');
  badge.width=badge.height=120;
  badge.className='seal-art';
  badge.setAttribute('aria-hidden','true');
  const brush=badge.getContext('2d')!;
  brush.save();
  brush.translate(60,60);
  brush.scale(4,4);
  items[index][2](brush);
  brush.restore();
  cell.prepend(badge);
  cell.tabIndex=0;
  cell.setAttribute('role','button');
  cell.dataset.item = id;
  cell.removeAttribute('title');
  cell.setAttribute('aria-label',items[index][0]+' details');
  cell.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.stopPropagation();e.preventDefault();cell.click();}};
  describeItem(cell,items[index][0],items[index][1]);
}
gameCanvas.addEventListener('contextlost',()=>{
  engine.renderer.invalidateLayers();
  if (!engine.inTitle) togglePause(true);
});
gameCanvas.addEventListener('contextrestored',()=>{
  engine.renderer.invalidateLayers();
  engine.lowPower=true;
  optLowPower.checked=true;
  engine.render();
});
const disposeRipple = installRipple(engine, gameCanvas);
const disposePractice = setupPractice(engine, atlas);

function refreshCheckpoint(){
  const run=engine.savedRun();
  $('btn-continue').classList.toggle('hidden', !run);
  $('checkpoint').hidden=!run;
  $('btn-play').querySelector('span')!.textContent=run?'New run':'Begin run';
  if(run) $('checkpoint').textContent='Saved in '+ROOM_MAP[run.roomId].name+' · '+run.health+'/'+MAX_HEALTH+' hearts · '+run.coins.length+' coins · '+formatMs(run.elapsedMs);
}
refreshCheckpoint();
if (isStandalone) {
  $('dismiss').title = 'Back to portfolio home';

}

// ============================================================================
// Cartographic Vault Atlas + Integrated Memory Fragments Drawer
// ============================================================================
interface WaystoneHit { x: number; y: number; r: number; roomId: string; tx: number; ty: number; }
interface RoomBox { x: number; y: number; w: number; h: number; sx: number; sy: number; sw: number; sh: number; room: RoomDef; }
let waystoneHits: WaystoneHit[] = [];
let roomBoxes: RoomBox[] = [];
let hoveredRoomId: string | null = null;

const CORE_COLORS: Record<'tide' | 'lunar' | 'zenith', string> = {
  tide: '#7de8c2',
  lunar: '#d0c8ff',
  zenith: '#f5dc93',
};

function getUnlockedAnchorIds(): Set<string> {
  const e = engine as unknown as {
    getUnlockedWaystones?: () => string[];
    getUnlockedMoongates?: () => string[];
  };
  const list = e.getUnlockedWaystones?.() ?? e.getUnlockedMoongates?.() ?? engine.save.unlockedGates ?? [];
  return new Set(list);
}

function warpToWaystone(roomId: string, tx: number, ty: number) {
  const e = engine as unknown as {
    teleportToWaystone?: (roomId: string, tx: number, ty: number) => void;
    teleportToMoongate?: (roomId: string, tx: number, ty: number) => void;
  };
  if (typeof e.teleportToWaystone === 'function') e.teleportToWaystone(roomId, tx, ty);
  else e.teleportToMoongate?.(roomId, tx, ty);
}

function isWaystoneKind(kind: string): boolean {
  return kind === 'waystone' || kind === 'moongate' || kind === 'lantern';
}

function renderMemoriesDrawer() {
  const relics = engine.save.relics;
  const foundCount = MEMORY_FRAGMENTS.filter((f) => relics.includes(f.relicEntityId)).length;
  memoriesCount.textContent = `${foundCount}/${MEMORY_FRAGMENTS.length}`;

  mapSheet.querySelector('.drawer-sub')!.textContent = foundCount + ' of ' + MEMORY_FRAGMENTS.length + ' recovered';
  mapSheet.querySelector('.sheet-eyebrow')!.textContent = engine.room.name;
  memoriesList.innerHTML = MEMORY_FRAGMENTS.map((frag) => {
    const found = relics.includes(frag.relicEntityId);
    return `
      <article class="memory-entry${found ? '' : ' locked'}">
        <div class="memory-entry-head">
          <span class="memory-diamond" aria-hidden="true"></span>
          <h3 class="memory-title">${frag.title}</h3>
        </div>
        <div class="memory-loc">${frag.location}</div>
        ${found ? `<p class="memory-lines">${frag.lines.join(' ')}</p>` : ''}
      </article>`;
  }).join('');
}

const chartWidth=900, chartHeight=520;
function mapCoordsFromEvent(ev: MouseEvent) {
  const rect = mapCanvas.getBoundingClientRect();
  const scale = Math.min(rect.width / chartWidth, rect.height / chartHeight);
  return {
    x: (ev.clientX - rect.left - rect.width / 2) / scale + chartWidth / 2,
    y: (ev.clientY - rect.top - rect.height / 2) / scale + chartHeight / 2,
  };
}

function drawCompassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(216, 183, 116, 0.14)';
  ctx.fillStyle = 'rgba(216, 183, 116, 0.16)';
  ctx.lineWidth = 0.8;

  // Outer rings
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // 8 cardinal ticks
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? r * 1.18 : r * 0.88;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }

  // Slender cardinal diamond needle
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.96);
  ctx.lineTo(3.5, 0);
  ctx.lineTo(0, r * 0.96);
  ctx.lineTo(-3.5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.font = '500 8px Cinzel, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(216, 183, 116, 0.42)';
  ctx.fillText('N', 0, -r * 1.38);
  ctx.fillText('S', 0, r * 1.38);
  ctx.fillText('E', r * 1.38, 0);
  ctx.fillText('W', -r * 1.38, 0);
  ctx.restore();
}

// Only chart visited rooms and one frontier hop. No spoilers beyond the door.
function routeTo(goal: string | null) {
  if (!goal || goal === engine.room.id) return [];
  type Hop = {from: string; to: string; arrow: string};
  const arrows = {left:'←',right:'→',up:'↑',down:'↓'};
  const queue: {id:string; path:Hop[]}[] = [{id:engine.room.id,path:[]}];
  const seen = new Set([engine.room.id]);
  for (const {id,path} of queue) {
    for (const {targetRoom:to,dir} of ROOM_MAP[id].exits) {
      if (seen.has(to)) continue;
      const next = [...path,{from:id,to,arrow:arrows[dir]}];
      if (to === goal) return next;
      seen.add(to);
      if (engine.save.visitedRooms.includes(to)) queue.push({id:to,path:next});
    }
  }
  return [];
}

function drawMap(timeSec = performance.now() / 1000) {
  const ctx = mapCanvas.getContext('2d');
  if (!ctx) return;
  const W = chartWidth, H = chartHeight;
  if (mapCanvas.width !== W*2) {
    mapCanvas.width = W*2;
    mapCanvas.height = H*2;
  }
  ctx.setTransform(2,0,0,2,0,0);
  ctx.clearRect(0,0,W,H);
  const unlockedSet = getUnlockedAnchorIds();
  drawCompassRose(ctx,W-32,H-31,18);
  waystoneHits = [];
  roomBoxes = [];

  // Zoom the survey to the known passages, keeping an unseen door on each frontier.
  const visitedIds=new Set(engine.save.visitedRooms);
  const charted=WORLD_ROOMS.filter(r=>visitedIds.has(r.id)||r.exits.some(e=>visitedIds.has(e.targetRoom)));
  if(!charted.length)return;
  const left=Math.min(...charted.map(r=>r.mapX)),top=Math.min(...charted.map(r=>r.mapY));
  const cols=Math.max(...charted.map(r=>r.mapX))-left+1;
  const rows=Math.max(...charted.map(r=>r.mapY))-top+1;
  const gapX=22, gapY=42;
  const cellW=Math.min((W-56-gapX*(cols-1))/cols,335);
  const cellH=Math.min((H-82-gapY*(rows-1))/rows,cellW*.84);
  const padX=(W-cols*cellW-gapX*(cols-1))/2, padY=(H-rows*cellH-gapY*(rows-1))/2;
  const silOf=(r:RoomDef)=>{
    const x=padX+(r.mapX-left)*(cellW+gapX);
    const y=padY+(r.mapY-top)*(cellH+gapY) + Math.sin(r.mapX*2.5+r.mapY)*6;
    return {x,y,w:cellW,h:cellH,sx:x,sy:y,sw:cellW,sh:cellH};
  };
  const inks={gate:'#efbe82',vermilion:'#fa8978',jade:'#88dabe',archive:'#bcb9fc',
    observatory:'#86d2f4',foundry:'#f39957',fracture:'#d99cdf',vault:'#f6de98'};
  const regions=new Set<string>();
  // A faint survey of the strata beyond the cut walls.
  ctx.save();
  ctx.strokeStyle='#f4d7a213';
  ctx.lineWidth=.7;
  for(let i=0;i<13;i++){
    ctx.beginPath();
    for(let a=0;a<Math.PI*2;a+=.035){
      const r=110+29*i+18*Math.sin(a*5+i*.21)+9*Math.sin(a*9);
      ctx.lineTo(W*.48+r*1.55*Math.cos(a),H*.52+r*.82*Math.sin(a));
    }
    ctx.closePath();ctx.stroke();
  }
  ctx.restore();
  // Pass 1: Doorway bridges & dashed peek lines to undiscovered adjacent chambers
  const route = routeTo(hoveredRoomId);
  const drawn = new Set<string>();
  for (const r of WORLD_ROOMS) {
    const a = silOf(r);
    const visA = engine.save.visitedRooms.includes(r.id);
    for (const ex of r.exits) {
      const target = ROOM_MAP[ex.targetRoom];
      if (!target) continue;
      const key = r.id < target.id ? `${r.id}:${target.id}` : `${target.id}:${r.id}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      const b = silOf(target);
      const visB = engine.save.visitedRooms.includes(target.id);
      const both = visA && visB;
      const either = visA || visB;
      if (!either) continue;

      let x1 = a.sx + a.sw * 0.5, y1 = a.sy + a.sh * 0.5;
      let x2 = b.sx + b.sw * 0.5, y2 = b.sy + b.sh * 0.5;
      if (ex.dir === 'right') {
        x1 = a.sx + a.sw; x2 = b.sx;
        y1 = a.sy + a.sh * ((ex.from + ex.to + 1) / (2 * r.rows));
        y2 = b.sy + b.sh * 0.5;
      } else if (ex.dir === 'left') {
        x1 = a.sx; x2 = b.sx + b.sw;
        y1 = a.sy + a.sh * ((ex.from + ex.to + 1) / (2 * r.rows));
        y2 = b.sy + b.sh * 0.5;
      } else if (ex.dir === 'down') {
        y1 = a.sy + a.sh; y2 = b.sy;
        x1 = a.sx + a.sw * ((ex.from + ex.to + 1) / (2 * r.cols));
        x2 = b.sx + b.sw * 0.5;
      } else if (ex.dir === 'up') {
        y1 = a.sy; y2 = b.sy + b.sh;
        x1 = a.sx + a.sw * ((ex.from + ex.to + 1) / (2 * r.cols));
        x2 = b.sx + b.sw * 0.5;
      }

      ctx.save();
      ctx.strokeStyle = both
        ? 'rgba(216, 183, 116, 0.72)'
        : 'rgba(244, 236, 220, 0.28)';
      ctx.lineWidth = both ? 2.2 : 1.1;
      if (route.some(h => (h.from===r.id && h.to===target.id) || (h.to===r.id && h.from===target.id))) {
        ctx.strokeStyle = '#ffe090';
        ctx.lineWidth = 4;
      } else if (!both) ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      if(ex.dir==='right'||ex.dir==='left')ctx.bezierCurveTo(x2,y1,x1,y2,x2,y2);
      else ctx.bezierCurveTo(x1,y2,x2,y1,x2,y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // Pass 2: True Room Silhouettes painted from carved tile geometry
  for (const r of WORLD_ROOMS) {
    const s = silOf(r);

    const visited = engine.save.visitedRooms.includes(r.id);
    const current = r.id === engine.room.id;
    const hovered = r.id === hoveredRoomId;
    const adjacent = !visited && r.exits.some((ex) => engine.save.visitedRooms.includes(ex.targetRoom));
    if (!visited && !adjacent) continue;

    const pal = BIOME_PALETTES[r.biome];

    roomBoxes.push({...s,room:r});
    const grid=getRoomTiles(r);
    const tw=s.sw/r.cols,th=s.sh/r.rows;
    const ink=inks[r.biome];
    const open=(x:number,y:number)=>x>=0&&x<r.cols&&y>=0&&y<r.rows&&!SOLID_SILHOUETTE.has(grid[y][x]);
    ctx.save();
    ctx.beginPath();
    const tint=ctx.createLinearGradient(0,s.sy,0,s.sy+s.sh);
    tint.addColorStop(0,ink+(current?'91':hovered?'70':'55'));
    tint.addColorStop(1,ink+'1a');
    ctx.fillStyle=visited?tint:'#ffffff05';
    for(let y=0;y<r.rows;y++)for(let x=0;x<r.cols;x++){
      if(!open(x,y))continue;
      const a=s.sx+x*tw,b=s.sy+y*th;
      ctx.fillRect(a,b,tw+.15,th+.15);
      if(!open(x-1,y)){ctx.moveTo(a,b);ctx.lineTo(a,b+th)}
      if(!open(x+1,y)){ctx.moveTo(a+tw,b);ctx.lineTo(a+tw,b+th)}
      if(!open(x,y-1)){ctx.moveTo(a,b);ctx.lineTo(a+tw,b)}
      if(!open(x,y+1)){ctx.moveTo(a,b+th);ctx.lineTo(a+tw,b+th)}
    }
    ctx.strokeStyle=visited?(current||hovered?'#fff8da':ink):'#77707e';
    ctx.lineWidth=current?2:1.25;
    ctx.lineJoin='round';ctx.lineCap='round';
    if(!visited)ctx.setLineDash([2,4]);
    ctx.stroke();
    if(!visited){
      ctx.fillStyle='#c5bfcb';ctx.font='italic 14px Georgia';ctx.textAlign='center';
      ctx.fillText('?',s.sx+s.sw/2,s.sy+s.sh/2+4);
      ctx.restore();continue;
    }
    // Engraved regional landmarks in the open interior.
    ctx.save();
    ctx.translate(s.sx+s.sw/2,s.sy+s.sh*.51);
    const glyphSize=Math.min(2.6,cellW/130);
    ctx.scale(glyphSize,glyphSize);
    ctx.strokeStyle=ink;ctx.globalAlpha=current?.5:.66;ctx.lineWidth=1;
    const motif={
      gate:'M-19 11H19M-12 11V-5H12V11M-19 -5L0 -14L19 -5ZM-6 11V0H6V11M0 -14V-19',
      vermilion:'M-19 -12Q0 -5 19 -12M-16 -5H16M-10 -10V13M10 -10V13M0 -8V-2L-4 5H4L0 -2',
      archive:'M0 12Q-7 5 -19 7V-11Q-7 -12 0 -6Q7 -12 19 -11V7Q7 5 0 12V-6M-14 -5L-5 -3M5 -3L14 -5',
      foundry:'M-15 12V-10H-9V0L0 -6V0L10 -6V12ZM-12 -14Q-16 -18 -9 -20M-7 6H-3M2 6H6',
      jade:'M-21 1Q-16 -4 -11 1T-1 1T9 1T19 1M-21 7Q-16 2 -11 7T-1 7T9 7T19 7M0 -16Q-8 -5 0 -5Q8 -5 0 -16',
      fracture:'M-16 -8L-2 -14L-6 -4L-1 1L-11 12ZM3 -13L14 -8L9 9L-3 14L4 1L0 -4Z',
      observatory:'M-12 0A12 12 0 1 0 12 0A12 12 0 1 0 -12 0M-20 9Q-22 1 17 -11Q26 -8 -20 9',
      vault:'M-12 -14H12L-7 14H7L-12 -14M0 -13V6M-16 14H16'
    };
    ctx.stroke(new Path2D(motif[r.biome]));
    ctx.restore();
    if(!regions.has(r.biome)){
      regions.add(r.biome);
      ctx.textAlign='center';ctx.fillStyle=ink;ctx.font='600 '+Math.min(18,12+Math.round((cellW-125)*.035))+'px Cinzel,serif';
      ctx.fillText(pal.name,s.sx+s.sw/2,s.sy-6,s.sw+5);
    }
    // Doorway notch ticks aligned to real exit openings
    ctx.fillStyle = '#f0d79c';
    for (const ex of r.exits) {
      if (ex.dir === 'right') ctx.fillRect(s.sx + s.sw - 1.5, s.sy + s.sh * ((ex.from + ex.to + 1) / (2 * r.rows)) - 4, 3, 8);
      else if (ex.dir === 'left') ctx.fillRect(s.sx - 1.5, s.sy + s.sh * ((ex.from + ex.to + 1) / (2 * r.rows)) - 4, 3, 8);
      else if (ex.dir === 'up') ctx.fillRect(s.sx + s.sw * ((ex.from + ex.to + 1) / (2 * r.cols)) - 4, s.sy - 1.5, 8, 3);
      else if (ex.dir === 'down') ctx.fillRect(s.sx + s.sw * ((ex.from + ex.to + 1) / (2 * r.cols)) - 4, s.sy + s.sh - 1.5, 8, 3);
    }

    // Current room animated hairline compass ring
    if (current) {
      const cx=s.sx+engine.px/32*tw;
      const cy=s.sy+engine.py/32*th;
      const pulse = settings.reducedMotion ? 0 : Math.sin(timeSec * 2.8) * 1.6;
      const rot = settings.reducedMotion ? 0 : timeSec * 0.45;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = 'rgba(244, 236, 220, 0.72)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 11 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.fillStyle = '#f4ecdc';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8b774';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Markers positioned delicately inside silhouette
    let mx=0,my=0;
    const pin=(entity:{tx:number;ty:number})=>{
      mx=s.sx+(entity.tx+.5)*tw;
      my=s.sy+(entity.ty+.5)*th;
      ctx.fillStyle='#100e1c';
      ctx.beginPath();ctx.arc(mx,my,6,0,Math.PI*2);ctx.fill();
    };
    const ws = r.entities.find((e) => isWaystoneKind(e.kind) && unlockedSet.has(e.id));
    if (ws) {
      pin(ws);
      const glow = settings.reducedMotion ? 0.5 : 0.4 + Math.sin(timeSec * 3.1 + r.mapX) * 0.25;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = `rgba(240, 215, 156, ${glow * 0.45})`;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f0d79c';
      ctx.strokeStyle = '#f4ecdc';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -5.8);
      ctx.lineTo(5.8, 0);
      ctx.lineTo(0, 5.8);
      ctx.lineTo(-5.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      waystoneHits.push({ x: mx, y: my, r: 15, roomId: r.id, tx: ws.tx, ty: ws.ty });
    }

    const uncollectedCore = r.entities.find(
      (e) => e.kind === 'core' && e.coreId && !engine.save.cores.includes(e.coreId) && !engine.save.placedCores.includes(e.coreId),
    );
    if (uncollectedCore?.coreId) {
      pin(uncollectedCore);
      ctx.save();
      ctx.translate(mx, my);
      ctx.strokeStyle = CORE_COLORS[uncollectedCore.coreId];
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -4.8);
      ctx.lineTo(4.8, 0);
      ctx.lineTo(0, 4.8);
      ctx.lineTo(-4.8, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    const shrine = r.entities.find((e) => e.kind === 'shrine_turn' && !engine.save.hasMidAirTurn);
    if (shrine) {
      pin(shrine);
      ctx.fillStyle = '#82ebff';
      ctx.beginPath();
      ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const shard = r.entities.find((e) => e.kind === 'relic' && !engine.save.relics.includes(e.id));
    if (shard) {
      pin(shard);
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = '#e69d5c';
      ctx.beginPath();
      ctx.moveTo(0, -3.8);
      ctx.lineTo(3.8, 0);
      ctx.lineTo(0, 3.8);
      ctx.lineTo(-3.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle room caption tucked softly above silhouette (only on hover or current)
    if (current || hovered) {
      ctx.fillStyle = 'rgba(244, 236, 220, 0.88)';
      ctx.font = '600 11px "DM Sans Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, s.sx + s.sw * 0.5, s.sy + s.sh + 13, s.sw + 10);
    }

    ctx.restore();
  }

  // Pass 3: Interactive Hover Tooltip
  if (hoveredRoomId) {
    const box = roomBoxes.find((b) => b.room.id === hoveredRoomId);
    if (box) {
      const r = box.room;
      const visited = engine.save.visitedRooms.includes(r.id);
      const pal = BIOME_PALETTES[r.biome];
      const roomCoins = r.entities.filter((e) => e.kind === 'coin');
      const got = roomCoins.filter((e) => engine.save.coins.includes(e.id)).length;
      const hasWs = r.entities.some((e) => isWaystoneKind(e.kind) && unlockedSet.has(e.id));
      const text = visited
        ? `${r.name} · ${pal.name} · ${got}/${roomCoins.length} coins${hasWs ? ' · Click Waystone to travel' : ''}`
        : 'Uncharted chamber';
      ctx.font = '400 10.5px "DM Sans Variable", sans-serif';
      const tw = ctx.measureText(text).width + 24;
      const tx = Math.max(16, Math.min(W - tw - 16, box.sx + box.sw * 0.5 - tw * 0.5));
      const ty = Math.max(16, box.sy - 30);
      ctx.fillStyle = 'rgba(16, 13, 23, 0.96)';
      ctx.strokeStyle = 'rgba(216, 183, 116, 0.65)';
      ctx.lineWidth = 1;
      ctx.fillRect(tx, ty, tw, 22);
      ctx.strokeRect(tx, ty, tw, 22);
      ctx.fillStyle = '#f4ecdc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx + tw * 0.5, ty + 11.5);
    }
  }

  const stats = route.length ? 'From here  ' + route.map(h=>h.arrow).join('  ') : `${engine.save.visitedBiomes.length}/8 regions · ${engine.save.visitedRooms.length}/${WORLD_ROOMS.length} chambers · ${engine.save.coins.length}/${TOTAL_COINS} coins`;
  if (mapStats.textContent !== stats) mapStats.textContent = stats;
}

// Keep the active vault in view when rotating a phone or returning from Memories.
function centerChart(){
  const wrap=mapCanvas.parentElement!;
  const focus=roomBoxes.find(b=>b.room.id===engine.room.id);
  if(!focus || !wrap.clientWidth)return;
  const scale=Math.min(mapCanvas.clientWidth/chartWidth,mapCanvas.clientHeight/chartHeight);
  wrap.scrollLeft=(mapCanvas.clientWidth-wrap.clientWidth)/2+(focus.sx+focus.sw/2-chartWidth/2)*scale;
}
new ResizeObserver(centerChart).observe(mapCanvas.parentElement!);

function startMapLoop() {
  let lastFrame=-100;
  stopMapLoop();
  const tick = (now: number) => {
    if (mapOverlay.classList.contains('hidden')) return;
    if(now-lastFrame>50){drawMap(now / 1000);lastFrame=now}
    if (!settings.reducedMotion) {
      mapRaf = requestAnimationFrame(tick);
    }
  };
  mapRaf = requestAnimationFrame(tick);
}

function stopMapLoop() {
  if (mapRaf !== undefined) {
    cancelAnimationFrame(mapRaf);
    mapRaf = undefined;
  }
}

mapCanvas.addEventListener('mousemove', (ev) => {
  if (mapOverlay.classList.contains('hidden')) return;
  const { x, y } = mapCoordsFromEvent(ev);
  const hit = roomBoxes.find((b) => x >= b.sx && x <= b.sx + b.sw && y >= b.sy && y <= b.sy + b.sh);
  const nextId = hit ? hit.room.id : null;
  if (nextId !== hoveredRoomId) {
    hoveredRoomId = nextId;
    if (settings.reducedMotion) drawMap();
  }
  const overWs = waystoneHits.some((g) => Math.hypot(x - g.x, y - g.y) <= g.r + 6);
  mapCanvas.style.cursor = overWs ? 'pointer' : 'default';
});

mapCanvas.addEventListener('mouseleave', () => {
  if (hoveredRoomId) {
    hoveredRoomId = null;
    if (settings.reducedMotion) drawMap();
  }
});

mapCanvas.addEventListener('click', (ev) => {
  const { x, y } = mapCoordsFromEvent(ev);
  for (const h of waystoneHits) {
    if (Math.hypot(x - h.x, y - h.y) <= h.r + 6) {
      engine.audio.menuMove();
      toggleMap(false);
      if (engine.warden?.escaping) showBottomToast('Carry the core through a doorway first');
      else warpToWaystone(h.roomId, h.tx, h.ty);
      return;
    }
  }
  hoveredRoomId = roomBoxes.find(b=>x>=b.sx && x<=b.sx+b.sw && y>=b.sy && y<=b.sy+b.sh)?.room.id ?? null;
  drawMap();
});

btnMemoriesToggle.addEventListener('click', () => {
  const open = mapSheet.classList.toggle('show-memories');
  btnMemoriesToggle.setAttribute('aria-expanded', String(open));
  if (!open) startMapLoop();
  else stopMapLoop();
});

// ============================================================================
// UI Toggles & Settings
// ============================================================================
let adaptive = false, autoAllowed = true;
function syncSettingsUI() {
  optMusic.value = String(Math.round(settings.music * 100));
  optSfx.value = String(Math.round(settings.sfx * 100));
  optTimer.checked = settings.showTimer;
  optReduced.checked = settings.reducedMotion;
  optLowPower.checked = settings.lowPower || engine.lowPower;
  optSlowMo.checked = settings.slowMo;
  optInvincible.checked = settings.invincible;
}

function applySettings() {
  engine.setSettings({...settings, lowPower:settings.lowPower || adaptive});
  const label = settings.muted ? 'Sound off' : 'Sound on';
  soundToggle.setAttribute('aria-pressed', String(!settings.muted));
  soundToggle.title = label;
  previewSound.textContent = label;
  previewSound.setAttribute('aria-pressed', String(!settings.muted));
  updateHud(engine.save, engine.room, engine.midAirReady);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      music: settings.music,
      sfx: settings.sfx,
      muted: settings.muted,
      showTimer: settings.showTimer,
      reducedMotion: settings.reducedMotion,
      lowPower: settings.lowPower,
    }));
  } catch {
    // ignore storage errors
  }
}

syncSettingsUI();
applySettings();

function toggleMap(open?: boolean) {
  hoveredRoomId = null;
  if (engine.inTitle || engine.dialogueActive) return;
  if (engine.paused && mapOverlay.classList.contains('hidden')) return;
  const show = open ?? mapOverlay.classList.contains('hidden');
  mapOverlay.classList.toggle('hidden', !show);
  engine.paused = show;
  engine.audio.setPaused(show);
  if (show) {
    mapSheet.classList.remove('show-memories');
    btnMemoriesToggle.setAttribute('aria-expanded', 'false');
    engine.audio.menuMove();
    renderMemoriesDrawer();
    drawMap();
    centerChart();
    startMapLoop();
  } else {
    stopMapLoop();
  }
}

function togglePause(open?: boolean) {
  if (engine.inTitle || engine.dialogueActive) return;
  if (engine.paused && pauseOverlay.classList.contains('hidden')) return;
  const show = open ?? pauseOverlay.classList.contains('hidden');
  pauseOverlay.classList.toggle('hidden', !show);
  engine.paused = show;
  engine.audio.setPaused(show);
  if (show) { dismissTip(); engine.audio.menuMove(); }
}

function renderLeaderboards() {
  const list = engine.getLeaderboards();
  if (list.length === 0) {
    lbBody.innerHTML = `<div class="lb-row lb-empty"><span>Finish a run to see your time here. Bring all three cores to the Apex Heart.</span></div>`;
    return;
  }
  lbBody.replaceChildren(...list.map((e,i) => {
    const row = document.createElement('div');
    row.className = 'lb-row tabular';
    const label = document.createElement('span'), score = document.createElement('span');
    label.textContent = `#${i+1} · ${e.category} · ${e.date}`;
    score.textContent = `${formatMs(e.timeMs)} · ×${e.deaths} · ${e.coins}c · ${e.relics}s`;
    row.append(label,score);
    return row;
  }));
}

function begin(resume: boolean) {
  dismissTip();
  if (parent !== window && !document.fullscreenElement) parent.postMessage('vault-start',location.origin);
  titleScreen.classList.add('hidden');
  for (const el of [vaultNav, hud, touchControls, touchAction]) el.classList.remove('hidden');
  engine.audio.unlock();
  engine.audio.setPaused(false);
  if (resume) engine.loadSavedGame();
  else engine.startNewGame();
  gameCanvas.focus?.();
}

function requestRestart() {
  if (!engine.hasSavedGame()) {
    begin(false);
    return;
  }
  confirmRun.returnValue = 'cancel';
  confirmRun.showModal();
}

confirmRun.onclose = () => {
  if (confirmRun.returnValue !== 'restart') return;
  pauseOverlay.classList.add('hidden');
  engine.audio.menuMove();
  begin(false);
};

$('btn-play').onclick = () => { engine.audio.menuMove(); requestRestart(); };
$('btn-continue').onclick = () => { engine.audio.menuMove(); begin(true); };
let guideReturn: HTMLElement | null = null;
function closeGuide(){
  controlsOverlay.classList.add('hidden');
  guideReturn?.focus({preventScroll:true});
}
for (const id of ['btn-controls','pause-guide']) {
  $(id).onclick=()=>{
    dismissTip();
    guideReturn=$(id);
    engine.audio.menuMove();
    controlsOverlay.classList.remove('hidden');
    $('btn-controls-close').focus();
  };
}
$('btn-controls-close').onclick=closeGuide;
$('btn-leaderboard').addEventListener('click', () => {
  engine.audio.menuMove();
  renderLeaderboards();
  lbOverlay.classList.remove('hidden');
});
$('btn-lb-close').addEventListener('click', () => lbOverlay.classList.add('hidden'));
$('btn-map').addEventListener('click', () => toggleMap());
$('btn-map-close').addEventListener('click', () => toggleMap(false));
$('btn-pause-close').addEventListener('click', () => togglePause(false));
$('btn-resume').addEventListener('click', () => togglePause(false));
$('btn-respawn').addEventListener('click', () => {
  togglePause(false);
  engine.resetToCheckpoint();
});
$('btn-restart').onclick = requestRestart;
$('btn-title').addEventListener('click', () => {
  togglePause(false);
  dismissTip();
  engine.inTitle = true;
  engine.audio.setPaused(true);
  for (const el of [vaultNav, hud, touchControls, touchAction]) el.classList.add('hidden');
  titleScreen.classList.remove('hidden');
  refreshCheckpoint();
});
$('btn-unlock-ok').addEventListener('click', () => {
  unlockModal.classList.add('hidden');
  engine.paused = false;
  engine.audio.setPaused(false);
});
$('btn-victory-continue').addEventListener('click', () => {
  victoryOverlay.classList.add('hidden');
  engine.paused = false;
  engine.audio.setPaused(false);
});
$('btn-victory-restart').addEventListener('click', () => {
  victoryOverlay.classList.add('hidden');
  engine.startNewGame();
});
dialogueOverlay.addEventListener('click', () => advanceDialogue(false));

soundToggle.onclick = previewSound.onclick = () => {
  settings.muted = !settings.muted;
  engine.audio.unlock();
  applySettings();
};
optMusic.oninput = () => {
  settings.music = Number(optMusic.value) / 100;
  settings.muted = false;
  applySettings();
};
optSfx.oninput = () => {
  settings.sfx = Number(optSfx.value) / 100;
  settings.muted = false;
  applySettings();
};
optTimer.onchange = () => { settings.showTimer = optTimer.checked; applySettings(); };
optReduced.onchange = () => { settings.reducedMotion = optReduced.checked; applySettings(); };
optLowPower.onchange = () => { adaptive = false; autoAllowed = false; settings.lowPower = optLowPower.checked; applySettings(); };
optSlowMo.onchange = () => { settings.slowMo = optSlowMo.checked; applySettings(); };
optInvincible.onchange = () => { settings.invincible = optInvincible.checked; applySettings(); };

$('dismiss').onclick = $('return-site').onclick = () => {
  if (parent !== window) parent.postMessage('vault-close', location.origin);
  else location.assign('/');
};
$('vault-full').onclick = async () => {
  if (parent !== window) {
    parent.postMessage('vault-full', location.origin);
    return;
  }
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    showBottomToast('Fullscreen unavailable');
  }
};
if (!document.fullscreenEnabled) $('vault-full').classList.add('hidden');
$('vault-pause').onclick = () => togglePause();
touchAction.onclick = () => {
  if (!engine.paused && !engine.dialogueActive) engine.interact();
};

// Touch D-Pad
touchControls.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const dir = (btn as HTMLButtonElement).dataset.dir as Dir;
    engine.inputDir(dir);
  });
});

// Touch Swipe Anywhere on Canvas
let drag: [number, number, number] | null = null;
gameCanvas.addEventListener('pointerdown', (e) => {
  if (engine.paused || engine.inTitle || engine.dialogueActive) return;
  gameCanvas.setPointerCapture?.(e.pointerId);
  drag = [e.clientX, e.clientY, e.pointerId];
});
gameCanvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag[2]) return;
  const dx = e.clientX - drag[0];
  const dy = e.clientY - drag[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  drag = null;
  engine.inputDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
});
gameCanvas.addEventListener('pointerup', () => { drag = null; });
gameCanvas.addEventListener('pointercancel', () => { drag = null; });

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  if (confirmRun.open || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if(activeItem && k==='escape'){e.preventDefault();dismissTip();return;}
  if (e.repeat) {
    if (k.startsWith('arrow') || k === ' ' || k === 'tab') e.preventDefault();
    return;
  }

  if (!controlsOverlay.classList.contains('hidden')) {
    if (k==='escape') { e.preventDefault(); closeGuide(); }
    if (k==='tab') { e.preventDefault(); $('btn-controls-close').focus(); }
    return;
  }
  // Dev-only debug toggle (F3 or backtick)
  if (import.meta.env.DEV && (e.key === 'F3' || k === '`')) {
    e.preventDefault();
    toggleDebugPanel();
    return;
  }

  if (e.repeat && ['escape', 'tab', 'm', 'enter', ' ', 'p'].includes(k)) return;
  if (k === 'tab' && (engine.inTitle || (engine.paused && mapOverlay.classList.contains('hidden')))) return;

  if (engine.dialogueActive) {
    if (k === 'escape') { e.preventDefault(); advanceDialogue(true); return; }
    if (k === 'arrowdown' || k === 's') { e.preventDefault(); advanceDialogue(true); return; }
    if (k === ' ' || k === 'enter' || k === 'e') { e.preventDefault(); advanceDialogue(false); return; }
    return;
  }

  if (engine.inTitle && k === 'escape' && controlsOverlay.classList.contains('hidden') && lbOverlay.classList.contains('hidden')) {
    $('return-site').click();
    return;
  }
  if (k === 'p' && !engine.inTitle) {
    e.preventDefault();
    if (!e.repeat) togglePause();
    return;
  }
  if (k === 'tab' || k === 'm') {
    e.preventDefault();
    if (!engine.inTitle && pauseOverlay.classList.contains('hidden')) toggleMap();
    return;
  }
  if (k === 'escape') {
    e.preventDefault();
    if (!mapOverlay.classList.contains('hidden')) toggleMap(false);
    else if (!controlsOverlay.classList.contains('hidden')) controlsOverlay.classList.add('hidden');
    else if (!lbOverlay.classList.contains('hidden')) lbOverlay.classList.add('hidden');
    else if (!unlockModal.classList.contains('hidden')) {
      unlockModal.classList.add('hidden');
      engine.paused = false;
      engine.audio.setPaused(false);
    } else togglePause();
    return;
  }
  if (engine.inTitle || engine.paused || e.repeat) return;

  if (k === 'w' || k === 'arrowup') { e.preventDefault(); engine.inputDir('up'); }
  else if (k === 's' || k === 'arrowdown') { e.preventDefault(); engine.inputDir('down'); }
  else if (k === 'a' || k === 'arrowleft') { e.preventDefault(); engine.inputDir('left'); }
  else if (k === 'd' || k === 'arrowright') { e.preventDefault(); engine.inputDir('right'); }
  else if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); engine.interact(); }
  else if (k === 'r') { e.preventDefault(); engine.resetToCheckpoint(); }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !engine.inTitle) togglePause(true);
  engine.audio.setPaused(document.hidden || engine.paused);
});

// ============================================================================
// Dev-Only QA Debug Panel (strictly gated by import.meta.env.DEV)
// ============================================================================
let debugOpen = false;
const debugPanel = $('debug-panel');
function toggleDebugPanel() {
  if (!import.meta.env.DEV) return;
  debugOpen = !debugOpen;
  debugPanel.classList.toggle('hidden', !debugOpen);
  if (debugOpen && !debugPanel.dataset.ready) {
    debugPanel.dataset.ready = '1';
    const opts = WORLD_ROOMS.map((r) => `<option value="${r.id}">${r.id} (${r.biome})</option>`).join('');
    debugPanel.innerHTML = `
      <strong>SLIPVAULT QA DEBUG</strong>
      <div id="dbg-stats"></div>
      <label><input id="dbg-hit" type="checkbox" /> Hitboxes</label>
      <label><input id="dbg-coord" type="checkbox" /> Coords</label><br/>
      <select id="dbg-room">${opts}</select>
      <button id="dbg-tp" type="button">Teleport</button>
      <button id="dbg-turn" type="button">Toggle Turn</button>
    `;
    $('dbg-hit').addEventListener('change', (ev) => {
      engine.debugShowHitboxes = (ev.target as HTMLInputElement).checked;
    });
    $('dbg-coord').addEventListener('change', (ev) => {
      engine.debugShowCoords = (ev.target as HTMLInputElement).checked;
    });
    $('dbg-tp').addEventListener('click', () => {
      const id = ($('dbg-room') as HTMLSelectElement).value;
      const room = ROOM_MAP[id];
      if (!room) return;
      const ex = room.exits[0];
      const target = ex ? ROOM_MAP[ex.targetRoom]?.exits.find((e) => e.targetRoom === id) : undefined;
      const tx = target?.targetTx ?? 11;
      const ty = target?.targetTy ?? 7;
      engine.loadRoom(id, tx, ty, 'down', true);
    });
    $('dbg-turn').addEventListener('click', () => {
      engine.save.hasMidAirTurn = !engine.save.hasMidAirTurn;
      engine.midAirReady = engine.save.hasMidAirTurn;
      updateHud(engine.save, engine.room, engine.midAirReady);
    });
  }
}

// ============================================================================
// Main Loop
// ============================================================================
let last = performance.now();
let dbgTick = 0;
let slowFrames = 0, lastPaint = 0, timerPaint = 0;
let idleFrame = false;
function loop(now: number) {
  rafId = requestAnimationFrame(loop);
  if (document.hidden || now-last < 1000/60-1) return;
  const dt = Math.min(0.08, Math.max(0, (now - last) / 1000));
  last = now;
  if (!engine.inTitle) {
    const idle = engine.paused || engine.dialogueActive;
    if (autoAllowed && !idle && !engine.lowPower) {
      slowFrames = Math.max(0, slowFrames + (dt > .032 ? 2 : -1));
      if (slowFrames >= 32) {
        engine.lowPower = adaptive = true;
        optLowPower.checked = true;
        slowFrames = 0;
      }
    }
    engine.update(dt);
    // Keep the last frame behind dialogs rather than compositing every layer.
    if (!idle || !idleFrame || now-lastPaint > 500) {
      engine.render();
      lastPaint = now;
    }
    idleFrame = idle;
    if (settings.showTimer && !idle && now-timerPaint >= 80) {
      timerPaint = now;
      hudTimer.textContent = formatMs(engine.save.elapsedMs);
    }
    if (import.meta.env.DEV && debugOpen && ++dbgTick % 6 === 0) {
      const s = engine.getDebugSnapshot() as ReturnType<typeof engine.getDebugSnapshot> & {
        vestibuleActive?: boolean;
        crumbleFalling?: boolean;
      };
      const statsEl = document.getElementById('dbg-stats');
      if (statsEl) {
        statsEl.textContent =
          `${s.roomId} · ${s.biome}\n` +
          `pos (${s.px.toFixed(1)}, ${s.py.toFixed(1)}) t(${s.tx},${s.ty})\n` +
          `att:${s.attach} dir:${s.dashDir ?? '-'} chg:${s.midAirReady ? '1' : '0'}/${s.hasMidAirTurn ? '1' : '0'}\n` +
          `vest:${s.vestibuleActive ? '1' : '0'} crumb:${s.crumbleFalling ? '1' : '0'} anim:${s.animState}\n` +
          `fps:${s.fps.toFixed(0)} pt:${s.particleCount} hz:${s.hazardCount}`;
      }
    }
  }
}
let rafId = requestAnimationFrame(loop);

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(rafId);
  stopMapLoop();
  disposePractice();
  disposeRipple();
  engine.dispose();
});
