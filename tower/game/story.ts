import type { DialogueLine, MemoryFragmentDef, PortraitKind } from './types';

/**
 * SLIPVAULT — STORY BIBLE
 * "The Vessel of Still Hours"
 *
 * A colossal, forgotten astronomical ark built by vanished Architects to hold
 * a dying star's gravity inside eight concentric Vaults. When the central
 * pendulum — The Equilibrium — was intentionally severed to freeze the final
 * hour before the core ran cold, gravity bled away. Dust hangs motionless.
 * Five organic caretakers remain behind.
 *
 * Protagonist: VESP (The Last Thread) — a small silent porcelain-masked
 * wanderer woven from star-silk and obsidian, awakened by a single chime,
 * carrying six luminous living hair-tendrils that remember the touch of stone.
 */

export const STORY_TITLE = 'SLIPVAULT';
export const STORY_SUBTITLE = 'The Vessel of Still Hours';
export const PROTAGONIST_NAME = 'VESP';

export const STORY_OPENING_HOOK =
  'Dash from wall to wall. Get past three guardians and bring their cores back to the Apex Heart to restart the clock.';

export const STORY_EPILOGUE_LINES = [
  'You restored all three cores. Time is moving again.',
  'Orin catches the drop of tea in his cup.',
  'Some of the song is still missing. Gather every coin and all six shards, then speak to the Choir here.',
];

export interface NpcProfile {
  kind: 'npc_keeper' | 'npc_carto' | 'npc_mechanic' | 'npc_courier' | 'npc_guardian';
  name: string;
  role: string;
  portrait: PortraitKind;
  voice: 'orin' | 'pell' | 'taro' | 'mina' | 'choir';
  /** Base frequency (Hz) for gentle musical voice synth timbre */
  voiceHz: number;
}

export const NPC_PROFILES: Record<NpcProfile['kind'], NpcProfile> = {
  npc_keeper: {
    kind: 'npc_keeper',
    name: 'Orin',
    role: 'The Drowsy Bell-Keeper',
    portrait: 'keeper',
    voice: 'orin',
    voiceHz: 196,
  },
  npc_carto: {
    kind: 'npc_carto',
    name: 'Pell',
    role: 'The Moth-Ink Archivist',
    portrait: 'carto',
    voice: 'pell',
    voiceHz: 330,
  },
  npc_mechanic: {
    kind: 'npc_mechanic',
    name: 'Taro',
    role: 'The Ember-Tender',
    portrait: 'mechanic',
    voice: 'taro',
    voiceHz: 164,
  },
  npc_courier: {
    kind: 'npc_courier',
    name: 'Mina',
    role: 'The Seed Courier',
    portrait: 'courier',
    voice: 'mina',
    voiceHz: 415,
  },
  npc_guardian: {
    kind: 'npc_guardian',
    name: 'The Pale Choir',
    role: 'Keeper of the Still Hour',
    portrait: 'guardian',
    voice: 'choir',
    voiceHz: 262,
  },
};

export const MEMORY_FRAGMENTS: MemoryFragmentDef[] = [
  {
    id: 'frag_threshold',
    relicEntityId: 'g2_relic',
    title: 'I. Note on a Sundial',
    location: 'The Quiet Threshold',
    lines: [
      'When we cut the weight free, the shadow stopped at noon.',
      'Nobody argued. Nobody wanted to hear the afternoon strike.',
    ],
  },
  {
    id: 'frag_cistern',
    relicEntityId: 'j2_relic',
    title: 'II. Glass Bottle in the Cistern',
    location: 'Overgrown Cistern',
    lines: [
      'The water forgets which way is down, yet the coral still grows upward.',
      'Even stubborn things remember a direction.',
    ],
  },
  {
    id: 'frag_foundry',
    relicEntityId: 'f3_relic',
    title: 'III. Chalk Inside a Furnace',
    location: 'The Hanging Foundry',
    lines: [
      'Do not blame the Architects for leaving the fires warm.',
      'It is hard to extinguish the last room you were happy in.',
    ],
  },
  {
    id: 'frag_archive',
    relicEntityId: 'a2_relic',
    title: 'IV. Torn Margin, Folio IX',
    location: 'Moonlit Archive',
    lines: [
      'We kept the Vessel paused for a century of quiet Tuesdays.',
      'Tell whoever wakes the thread that we were simply afraid of goodbye.',
    ],
  },
  {
    id: 'frag_observatory',
    relicEntityId: 'o2_relic',
    title: 'V. Lens Grinding Log',
    location: 'The Hollow Observatory',
    lines: [
      'Through the frost glass, the dying star still blinks once every hour.',
      'As if checking whether anyone left a light on.',
    ],
  },
  {
    id: 'frag_fracture',
    relicEntityId: 'fr3_relic',
    title: 'VI. Under the Severed Pendulum',
    location: 'The Fracture',
    lines: [
      'To turn the clock forward is to let every grain of dust finally land.',
      'Let it fall softly. It has been holding its breath a long time.',
    ],
  },
];

export const FRAGMENT_BY_RELIC: Record<string, MemoryFragmentDef> = Object.fromEntries(
  MEMORY_FRAGMENTS.map((f) => [f.relicEntityId, f]),
);

export const ROOM_FIRST_DIALOGUES: Record<string, DialogueLine[]> = {
  gate_1: [
    {
      speaker: 'Orin',
      portrait: 'keeper',
      voice: 'orin',
      text: 'See that drop of tea, Vesp? It’s been hanging there since the Choir stopped the clock. My daughter was halfway through a tune.',
    },
    {
      speaker: 'Orin',
      portrait: 'keeper',
      voice: 'orin',
      text: 'There’s no gravity here. Dash right. Your threads will grip the wall. If it breaks, you’ll drift feet first.',
    },
    {
      speaker:'Orin', portrait:'keeper', voice:'orin',
      text:'Three guardians hold the clock’s cores. Bring them to the Apex Heart. And if you find any gold seconds… I’d like to hear the rest of her tune.',
    },
  ],
  vermilion_1: [
    {
      speaker: 'Orin',
      portrait: 'keeper',
      voice: 'orin',
      text: 'Dash straight up through the blue light. Once it catches your threads, you can turn once before you land.',
    },
  ],
  vault_3: [
    {
      speaker: 'The Pale Choir',
      portrait: 'guardian',
      voice: 'choir',
      text: 'We cut the pendulum ourselves. The star had one hour left, and we thought we could keep it.',
    },
    {
      speaker: 'The Pale Choir',
      portrait: 'guardian',
      voice: 'choir',
      text: 'Press E by each stand to return its core. The three cores restart time. The six shards and the gold seconds bring back what we forgot.',
    },
  ],
};

export interface DialogueContext {
  roomId: string;
  visits: number;
  hasTurn: boolean;
  cores: Array<'tide' | 'lunar' | 'zenith'>;
  placedCores: Array<'tide' | 'lunar' | 'zenith'>;
  relics: number;
  keys: string[];
  victory: boolean;
}

export function buildNpcLines(
  kind: NpcProfile['kind'],
  ctx: DialogueContext,
): DialogueLine[] {
  const {name:speaker, portrait, voice} = NPC_PROFILES[kind];
  const say = (...lines:string[]): DialogueLine[] => lines.map(text=>({speaker,portrait,voice,text}));
  if (ctx.victory) return say({
    npc_keeper: 'My cup just landed on the saucer. Didn’t spill a drop.',
    npc_carto: 'A drop of ink fell on my map. I’m leaving it there.',
    npc_mechanic: 'Hear that knock? I’ve got a shift again.',
    npc_courier: 'I can finally put this bag down.',
    npc_guardian: 'We spent a century saving an hour. I think I’ll spend mine outside.'
  }[kind]);

  switch (kind) {
    case 'npc_keeper':
      if (ctx.roomId === 'vermilion_1') return say(ctx.hasTurn
        ? 'One turn per dash. Land, bounce, or take a portal and you’ve got another.'
        : 'Touch the blue shrine first. Then you can turn once in the air.');
      return say(ctx.visits ? 'Still here. Still waiting for the tea.' : 'Light the stone beside me. Next time you open the map, you can travel straight back.');
    case 'npc_carto':
      if (ctx.cores.includes('lunar')) return say('You got past the Index? I’ll put that route back on the map.');
      return say('The Lunar Core is up in the Reliquary. When the red band appears, dash sideways.',
        'Take the core out through the top or the bottom. Either way, stay ahead of the ink.');
    case 'npc_mechanic':
      return say('When that blue light wakes up, keep moving. Let it get close, then turn. It takes a moment to swing around.');
    case 'npc_courier':
      if (ctx.cores.includes('tide')) return say('You made it back! I was halfway through writing an apology to your family.');
      return say('The Tide Core is east of here. When the bell takes aim, go up or down.',
        'Once you grab it, head left. I’ve ruined two pairs of boots in that ink.');
    case 'npc_guardian':
      if (ctx.roomId !== 'vault_3') return say('The wisp follows your last few steps. Double back too soon and you’ll meet it.');
      if (ctx.cores.length<3) return say('You’re missing ' + ['Tide','Lunar','Zenith'].filter((_,i)=>!ctx.cores.includes((['tide','lunar','zenith'] as const)[i])).join(' and ') + '. Bring all three back here.');
      return say('Stand beside each empty cradle and press E. We’ll take care of the rest.');
  }
}

export const ENDING_CINEMATIC_LINES: DialogueLine[] = [
  {
    speaker: 'The Pale Choir',
    portrait: 'guardian',
    voice: 'choir',
    text: 'Tide. Lunar. Zenith. All three are home. Listen to the clock.',
  },
  {
    speaker: 'The Pale Choir',
    portrait: 'guardian',
    voice: 'choir',
    text: 'The Vessel has its last hour back. What we do with it is up to us.',
  },
];

export const LAST_CHIME: DialogueLine[] = [
  {speaker:'The Pale Choir', portrait:'guardian', voice:'choir', text:'The three cores have started the clock. But listen. That second sound isn’t the bell.'},
  {speaker:'Orin', portrait:'keeper', voice:'orin', text:'Two short notes. A long one. She always ran out of breath just there.'},
  {speaker:'The Pale Choir', portrait:'guardian', voice:'choir', text:'Six shards held the shape of the song. You brought back every second of it.'},
  {speaker:'Orin', portrait:'keeper', voice:'orin', text:'There. She got the last note. All these years I thought she never did.'},
  {speaker:'Orin', portrait:'keeper', voice:'orin', text:'Give me a moment, Vesp. I want to whistle it back.'},
];
