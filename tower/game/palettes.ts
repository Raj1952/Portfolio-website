import type { BiomeId } from './types';

export interface BiomePalette {
  name: string;
  subtitle: string;
  /** Atmospheric sky / watercolor paper washes */
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  /** Watercolor pigment-bleed washes across the far sky */
  washA: string;
  washB: string;
  washC: string;
  /** Far/mid architectural silhouettes */
  silhouetteFar: string;
  silhouetteMid: string;
  /** Volumetric light rays */
  rayColor: string;
  /** Ambient lighting wash */
  ambientLight: string;
  ambientAlpha: number;
  /** Waystone / accent light color */
  glowColor: string;
  /** Ligne-claire ink outline & diagonal cross-hatching shadow */
  inkColor: string;
  hatchColor: string;
  /** Paper-grain overlay tint & opacity */
  paperTint: string;
  paperAlpha: number;
  /** Interactive masonry colors */
  tileBase: string;
  tileLight: string;
  tileDark: string;
  tileEdge: string;
  mortar: string;
  /** Trim / brass / accent block */
  trimBase: string;
  trimLight: string;
  trimDark: string;
  accent: string;
  /** Overgrown nature accents (moss, coral, vines, roots) */
  moss?: string;
  floraAccent?: string;
  /** Hazard metal */
  spikeColor: string;
  spikeEdge: string;
  spikeGlow: string;
  /** Region plaque styling (ivory/ink/gold editorial harmony) */
  plaqueBg: string;
  plaqueBorder: string;
  plaqueText: string;
  /** Ambient mote style */
  moteColor: string;
  moteKind: 'dust' | 'petal' | 'ember' | 'mist' | 'star' | 'shard' | 'spark' | 'spore';
  /** Pentatonic / modal musical identity */
  musicRoot: number;
  musicScale: number[];
  /** Bleeding watercolor ripple tint when entering this region */
  rippleTint: string;
  /** Soft map ink-wash tint for the Vault Atlas */
  atlasWash: string;
}

/**
 * Eight completely original painterly palettes inspired by European bande dessinée
 * ligne claire + matte watercolor washes on cotton rag paper.
 * High figure-ground clarity guarantees VESP's dark-ink horned porcelain mask and
 * luminous cyan/ivory tendrils read instantaneously on every surface.
 */
export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  // 1. THE QUIET THRESHOLD — Sunlit parchment, warm ochre stone, sage moss, faded brass
  gate: {
    name: 'THE QUIET THRESHOLD',
    subtitle: 'Outer Vessel · Still Air',
    bgTop: '#2f2936',
    bgMid: '#685049',
    bgBottom: '#d8b78c',
    washA: 'rgba(232, 198, 152, 0.24)',
    washB: 'rgba(138, 162, 134, 0.14)',
    washC: 'rgba(84, 58, 66, 0.26)',
    silhouetteFar: 'rgba(42, 33, 44, 0.42)',
    silhouetteMid: 'rgba(66, 48, 46, 0.50)',
    rayColor: 'rgba(255, 240, 206, 0.16)',
    ambientLight: '#211820',
    ambientAlpha: 0.14,
    glowColor: '#f7d083',
    inkColor: '#17141f',
    hatchColor: 'rgba(23, 20, 31, 0.30)',
    paperTint: '#f4ead6',
    paperAlpha: 0.085,
    tileBase: '#725d4e',
    tileLight: '#a68b72',
    tileDark: '#41332b',
    tileEdge: '#e6cfa8',
    mortar: '#1f181a',
    trimBase: '#bfa05e',
    trimLight: '#f0dba4',
    trimDark: '#745929',
    accent: '#f0d48f',
    moss: '#7c946b',
    floraAccent: '#d9c6a3',
    spikeColor: '#d7d1d6',
    spikeEdge: '#17141f',
    spikeGlow: '#e86852',
    plaqueBg: 'rgba(27, 22, 31, 0.88)',
    plaqueBorder: '#d9be82',
    plaqueText: '#f6ecd7',
    moteColor: 'rgba(255, 242, 204, 0.62)',
    moteKind: 'dust',
    musicRoot: 220, // A3
    musicScale: [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    rippleTint: '#e9cfa2',
    atlasWash: 'rgba(216, 183, 140, 0.22)',
  },

  // 2. VERMILION CONCOURSE — Muted rose-terracotta lacquer, charcoal ink hatching, warm gold leaf
  vermilion: {
    name: 'VERMILION CONCOURSE',
    subtitle: 'Processional Nave · Timed Wards',
    bgTop: '#231620',
    bgMid: '#592b2e',
    bgBottom: '#a65548',
    washA: 'rgba(214, 114, 92, 0.22)',
    washB: 'rgba(235, 194, 134, 0.14)',
    washC: 'rgba(42, 18, 28, 0.28)',
    silhouetteFar: 'rgba(28, 14, 22, 0.48)',
    silhouetteMid: 'rgba(54, 22, 28, 0.56)',
    rayColor: 'rgba(255, 218, 172, 0.13)',
    ambientLight: '#1c0f15',
    ambientAlpha: 0.18,
    glowColor: '#f5a96b',
    inkColor: '#17141f',
    hatchColor: 'rgba(23, 20, 31, 0.36)',
    paperTint: '#f2dfd2',
    paperAlpha: 0.08,
    tileBase: '#49363a',
    tileLight: '#73565a',
    tileDark: '#261b1f',
    tileEdge: '#d9b171',
    mortar: '#150f14',
    trimBase: '#b84940',
    trimLight: '#e38068',
    trimDark: '#69201c',
    accent: '#edd086',
    moss: '#8c6958',
    floraAccent: '#f2c1a7',
    spikeColor: '#e0d6d4',
    spikeEdge: '#17141f',
    spikeGlow: '#f25c4b',
    plaqueBg: 'rgba(34, 16, 22, 0.88)',
    plaqueBorder: '#e2bd72',
    plaqueText: '#f7ece0',
    moteColor: 'rgba(255, 210, 176, 0.58)',
    moteKind: 'petal',
    musicRoot: 246.94, // B3
    musicScale: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
    rippleTint: '#e39a7d',
    atlasWash: 'rgba(184, 73, 64, 0.22)',
  },

  // 3. OVERGROWN CISTERN — Deep petrol-teal water, seafoam watercolor mist, pale coral blooms
  jade: {
    name: 'OVERGROWN CISTERN',
    subtitle: 'Flooded Vault · Coral & Blades',
    bgTop: '#10272d',
    bgMid: '#1d4d52',
    bgBottom: '#4b8f89',
    washA: 'rgba(130, 224, 206, 0.20)',
    washB: 'rgba(240, 184, 172, 0.12)',
    washC: 'rgba(12, 34, 42, 0.28)',
    silhouetteFar: 'rgba(9, 28, 34, 0.50)',
    silhouetteMid: 'rgba(16, 52, 56, 0.50)',
    rayColor: 'rgba(190, 245, 232, 0.14)',
    ambientLight: '#0c1e22',
    ambientAlpha: 0.18,
    glowColor: '#82f0da',
    inkColor: '#12181f',
    hatchColor: 'rgba(15, 22, 28, 0.34)',
    paperTint: '#e1f2ec',
    paperAlpha: 0.08,
    tileBase: '#335954',
    tileLight: '#588a80',
    tileDark: '#1c3331',
    tileEdge: '#a8dcc8',
    mortar: '#111e20',
    trimBase: '#b89b63',
    trimLight: '#ebd6a0',
    trimDark: '#69532c',
    accent: '#7de8c2',
    moss: '#5ba880',
    floraAccent: '#f2afa4',
    spikeColor: '#cfe3e0',
    spikeEdge: '#12181f',
    spikeGlow: '#f07865',
    plaqueBg: 'rgba(14, 34, 38, 0.88)',
    plaqueBorder: '#8ed9be',
    plaqueText: '#e6f7f2',
    moteColor: 'rgba(176, 245, 228, 0.52)',
    moteKind: 'spore',
    musicRoot: 261.63, // C4
    musicScale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    rippleTint: '#7edcc8',
    atlasWash: 'rgba(91, 168, 128, 0.22)',
  },

  // 4. THE HANGING FOUNDRY — Burnished sienna copper, dusty plum shadows, glowing apricot vents
  foundry: {
    name: 'THE HANGING FOUNDRY',
    subtitle: 'Suspended Forge · Warm Iron',
    bgTop: '#231b24',
    bgMid: '#522f2d',
    bgBottom: '#a6623d',
    washA: 'rgba(245, 168, 108, 0.22)',
    washB: 'rgba(130, 88, 124, 0.16)',
    washC: 'rgba(30, 16, 22, 0.28)',
    silhouetteFar: 'rgba(22, 14, 20, 0.54)',
    silhouetteMid: 'rgba(48, 26, 24, 0.56)',
    rayColor: 'rgba(255, 210, 146, 0.14)',
    ambientLight: '#1c1214',
    ambientAlpha: 0.20,
    glowColor: '#f7ac65',
    inkColor: '#17141f',
    hatchColor: 'rgba(23, 20, 31, 0.36)',
    paperTint: '#f2e0d0',
    paperAlpha: 0.08,
    tileBase: '#4c3e42',
    tileLight: '#756060',
    tileDark: '#261e22',
    tileEdge: '#e09d65',
    mortar: '#161116',
    trimBase: '#bf7645',
    trimLight: '#f0b67d',
    trimDark: '#693618',
    accent: '#f5b86e',
    moss: '#8c755e',
    floraAccent: '#f5b282',
    spikeColor: '#d9cbc6',
    spikeEdge: '#17141f',
    spikeGlow: '#f5763b',
    plaqueBg: 'rgba(34, 20, 22, 0.88)',
    plaqueBorder: '#e6a664',
    plaqueText: '#f7ead9',
    moteColor: 'rgba(255, 190, 120, 0.72)',
    moteKind: 'ember',
    musicRoot: 196.0, // G3
    musicScale: [196.0, 233.08, 261.63, 293.66, 349.23, 392.0, 466.16],
    rippleTint: '#e8a26a',
    atlasWash: 'rgba(191, 118, 69, 0.22)',
  },

  // 5. MOONLIT ARCHIVE — Powder-indigo paper, silver ink filigree, dusty lavender light wells
  archive: {
    name: 'MOONLIT ARCHIVE',
    subtitle: 'Quiet Stacks · Folded Space',
    bgTop: '#1c1a33',
    bgMid: '#373561',
    bgBottom: '#7871a3',
    washA: 'rgba(208, 198, 245, 0.20)',
    washB: 'rgba(148, 166, 214, 0.14)',
    washC: 'rgba(24, 20, 46, 0.26)',
    silhouetteFar: 'rgba(18, 16, 38, 0.50)',
    silhouetteMid: 'rgba(34, 30, 68, 0.48)',
    rayColor: 'rgba(232, 224, 255, 0.13)',
    ambientLight: '#141229',
    ambientAlpha: 0.19,
    glowColor: '#d0c8ff',
    inkColor: '#161421',
    hatchColor: 'rgba(22, 20, 33, 0.34)',
    paperTint: '#eae8f5',
    paperAlpha: 0.085,
    tileBase: '#403e61',
    tileLight: '#686594',
    tileDark: '#232138',
    tileEdge: '#d6d2f0',
    mortar: '#141224',
    trimBase: '#8a86b5',
    trimLight: '#d4d0f5',
    trimDark: '#474569',
    accent: '#ddd2ff',
    moss: '#6a7899',
    floraAccent: '#e2c9f2',
    spikeColor: '#e4e2f2',
    spikeEdge: '#161421',
    spikeGlow: '#eb759c',
    plaqueBg: 'rgba(24, 22, 46, 0.88)',
    plaqueBorder: '#c4bded',
    plaqueText: '#f2f0fa',
    moteColor: 'rgba(230, 224, 255, 0.58)',
    moteKind: 'dust',
    musicRoot: 293.66, // D4
    musicScale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    rippleTint: '#c9c0f5',
    atlasWash: 'rgba(138, 134, 181, 0.24)',
  },

  // 6. THE HOLLOW OBSERVATORY — Deep Prussian night, luminous ice-cyan rings, pale amber starlight
  observatory: {
    name: 'THE HOLLOW OBSERVATORY',
    subtitle: 'Starlit Well · Echoes & Lenses',
    bgTop: '#0b1829',
    bgMid: '#153454',
    bgBottom: '#2d6285',
    washA: 'rgba(138, 224, 255, 0.18)',
    washB: 'rgba(245, 222, 166, 0.12)',
    washC: 'rgba(8, 18, 36, 0.30)',
    silhouetteFar: 'rgba(6, 16, 30, 0.56)',
    silhouetteMid: 'rgba(14, 34, 58, 0.52)',
    rayColor: 'rgba(182, 236, 255, 0.12)',
    ambientLight: '#071220',
    ambientAlpha: 0.22,
    glowColor: '#82ebff',
    inkColor: '#101622',
    hatchColor: 'rgba(16, 22, 34, 0.38)',
    paperTint: '#e2f0f5',
    paperAlpha: 0.075,
    tileBase: '#263f59',
    tileLight: '#466c91',
    tileDark: '#132233',
    tileEdge: '#a2e2f7',
    mortar: '#0b1521',
    trimBase: '#b89b63',
    trimLight: '#edd59c',
    trimDark: '#634f29',
    accent: '#7de6ff',
    moss: '#4f7a8a',
    floraAccent: '#f2dfab',
    spikeColor: '#d0e8f2',
    spikeEdge: '#101622',
    spikeGlow: '#f26685',
    plaqueBg: 'rgba(10, 24, 42, 0.88)',
    plaqueBorder: '#7ad8f5',
    plaqueText: '#e8f7fc',
    moteColor: 'rgba(196, 242, 255, 0.70)',
    moteKind: 'star',
    musicRoot: 220, // A3 minor celestial
    musicScale: [220, 246.94, 261.63, 329.63, 392.0, 440.0, 493.88],
    rippleTint: '#7ddbf5',
    atlasWash: 'rgba(69, 138, 178, 0.24)',
  },

  // 7. THE FRACTURE — Inked obsidian, muted magenta/teal watercolor rift bleeds, drifting shards
  fracture: {
    name: 'THE FRACTURE',
    subtitle: 'Severed Pendulum · Drift Rift',
    bgTop: '#161121',
    bgMid: '#2c1c38',
    bgBottom: '#4e2f54',
    washA: 'rgba(206, 134, 214, 0.18)',
    washB: 'rgba(92, 194, 196, 0.14)',
    washC: 'rgba(18, 10, 28, 0.30)',
    silhouetteFar: 'rgba(12, 8, 20, 0.62)',
    silhouetteMid: 'rgba(28, 16, 38, 0.56)',
    rayColor: 'rgba(206, 168, 240, 0.10)',
    ambientLight: '#0f0a17',
    ambientAlpha: 0.24,
    glowColor: '#dc99f5',
    inkColor: '#120d1a',
    hatchColor: 'rgba(18, 13, 26, 0.42)',
    paperTint: '#e9dff0',
    paperAlpha: 0.08,
    tileBase: '#2d2738',
    tileLight: '#504563',
    tileDark: '#161221',
    tileEdge: '#c6a2e0',
    mortar: '#0c0812',
    trimBase: '#6f5680',
    trimLight: '#c4a2d9',
    trimDark: '#342440',
    accent: '#df99f5',
    moss: '#4f7a7c',
    floraAccent: '#a8e3de',
    spikeColor: '#dcd2e8',
    spikeEdge: '#120d1a',
    spikeGlow: '#f26296',
    plaqueBg: 'rgba(22, 14, 32, 0.88)',
    plaqueBorder: '#c994e3',
    plaqueText: '#f4eafa',
    moteColor: 'rgba(224, 178, 245, 0.54)',
    moteKind: 'shard',
    musicRoot: 185.0, // F#3
    musicScale: [185.0, 220.0, 246.94, 277.18, 329.63, 369.99, 440.0],
    rippleTint: '#cf95eb',
    atlasWash: 'rgba(138, 92, 168, 0.24)',
  },

  // 8. THE APEX HEART — Luminous ivory alabaster, starry slate void, antique gold astrolabe rings
  vault: {
    name: 'THE APEX HEART',
    subtitle: 'Equilibrium Orrery · Still Hour',
    bgTop: '#141726',
    bgMid: '#2a2e45',
    bgBottom: '#5a5469',
    washA: 'rgba(250, 232, 182, 0.22)',
    washB: 'rgba(176, 198, 224, 0.14)',
    washC: 'rgba(20, 22, 42, 0.22)',
    silhouetteFar: 'rgba(14, 16, 32, 0.48)',
    silhouetteMid: 'rgba(32, 32, 54, 0.44)',
    rayColor: 'rgba(255, 244, 212, 0.16)',
    ambientLight: '#101220',
    ambientAlpha: 0.15,
    glowColor: '#f5dc93',
    inkColor: '#1b1724',
    hatchColor: 'rgba(27, 23, 36, 0.22)',
    paperTint: '#faf3e3',
    paperAlpha: 0.09,
    tileBase: '#e3ddd0',
    tileLight: '#f8f4ea',
    tileDark: '#b3a995',
    tileEdge: '#fffaf0',
    mortar: '#665e50',
    trimBase: '#cca452',
    trimLight: '#fae7a8',
    trimDark: '#7e5f24',
    accent: '#f5d87a',
    moss: '#8c9c80',
    floraAccent: '#f5e7c4',
    spikeColor: '#363142',
    spikeEdge: '#17141f',
    spikeGlow: '#eb5e52',
    plaqueBg: 'rgba(22, 22, 36, 0.90)',
    plaqueBorder: '#ecd080',
    plaqueText: '#f7efd7',
    moteColor: 'rgba(255, 240, 188, 0.68)',
    moteKind: 'spark',
    musicRoot: 261.63, // C4 luminous
    musicScale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25],
    rippleTint: '#f2dc96',
    atlasWash: 'rgba(224, 198, 128, 0.28)',
  },
};

export const BIOME_ORDER: BiomeId[] = [
  'gate',
  'vermilion',
  'jade',
  'foundry',
  'archive',
  'observatory',
  'fracture',
  'vault',
];
