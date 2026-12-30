import type { BiomeId } from './types';
import { BIOME_PALETTES } from './palettes';

export type VoiceId = 'orin' | 'pell' | 'taro' | 'mina' | 'choir' | 'vesp';
type IntensityLevel = 0 | 1 | 2;
type VowelShape = 'mm' | 'oo' | 'ah';

const INTENSE_BIOMES = new Set<BiomeId>(['foundry', 'observatory', 'fracture']);
const ACTIVE_PULSE_BIOMES = new Set<BiomeId>(['vermilion', 'foundry', 'observatory', 'fracture']);

const STEP_MS = 460; // Lyrical ~65 BPM half-note pulse
const COIN_COMBO_WINDOW_MS = 720;
const MUSIC_BUS_SCALE = 0.27;
const SFX_BUS_SCALE = 0.44;

interface VowelFormants {
  f1: number;
  f2: number;
  f3: number;
  q1: number;
  q2: number;
  q3: number;
  gain: number;
}

const VOWELS: Record<VowelShape, VowelFormants> = {
  mm: { f1: 270, f2: 720, f3: 2150, q1: 3.4, q2: 4.4, q3: 4.8, gain: 0.78 },
  oo: { f1: 330, f2: 830, f3: 2290, q1: 3.8, q2: 4.8, q3: 5.0, gain: 0.92 },
  ah: { f1: 680, f2: 1180, f3: 2560, q1: 3.6, q2: 4.6, q3: 5.2, gain: 0.85 },
};

const VOWEL_CYCLE: readonly VowelShape[] = ['mm', 'oo', 'ah', 'oo'];

interface DiziPhrase {
  notes: Array<{ deg: number; beats: number; offset?: number; vel?: number; grace?: boolean }>;
}

// Original sparse modal/pentatonic chord progressions (scale degree indices)
const BIOME_CHORDS: Record<BiomeId, ReadonlyArray<readonly [number, number, number]>> = {
  gate: [
    [0, 2, 4],
    [3, 5, 0],
    [1, 3, 5],
    [0, 4, 6],
  ],
  vermilion: [
    [0, 2, 4],
    [4, 6, 1],
    [2, 4, 6],
    [3, 5, 0],
  ],
  jade: [
    [0, 2, 4],
    [2, 4, 6],
    [3, 5, 1],
    [1, 3, 5],
  ],
  foundry: [
    [0, 2, 4],
    [5, 0, 2],
    [3, 5, 0],
    [4, 6, 1],
  ],
  archive: [
    [0, 2, 4],
    [1, 4, 6],
    [3, 5, 0],
    [2, 4, 6],
  ],
  observatory: [
    [0, 2, 4],
    [5, 1, 3],
    [4, 6, 2],
    [2, 4, 0],
  ],
  fracture: [
    [0, 3, 4],
    [1, 4, 5],
    [2, 5, 0],
    [0, 2, 4],
  ],
  vault: [
    [0, 2, 4],
    [4, 6, 1],
    [5, 0, 2],
    [3, 5, 0],
  ],
};

// Original delicate harp / guzheng arpeggio patterns (scale degrees)
const HARP_PATTERNS: ReadonlyArray<ReadonlyArray<number | null>> = [
  [0, null, 2, 4, null, 5, 4, null],
  [0, 4, null, 2, 3, null, 5, 4],
  [2, null, 4, 6, 4, null, 2, null],
  [0, null, 5, 4, 2, null, 1, 2],
  [0, 2, null, 4, 5, null, 4, null],
];

const HARP_PASSING: ReadonlyArray<ReadonlyArray<number | null>> = [
  [null, 1, null, null, 4, null, 2, null],
  [null, 2, null, 5, null, 4, null, 1],
  [null, 0, 2, null, null, 3, 4, null],
];

// Poetic sparse breathy dizi flute counter-melodies
const DIZI_PHRASES: readonly DiziPhrase[] = [
  {
    notes: [
      { deg: 4, beats: 2.3, vel: 0.84, grace: true },
      { deg: 5, beats: 1.1, vel: 0.72 },
      { deg: 4, beats: 1.7, vel: 0.78 },
      { deg: 2, beats: 2.8, vel: 0.64 },
    ],
  },
  {
    notes: [
      { deg: 0, beats: 2.4, vel: 0.76 },
      { deg: 2, beats: 1.2, vel: 0.72 },
      { deg: 3, beats: 1.2, vel: 0.75, grace: true },
      { deg: 4, beats: 3.0, vel: 0.86 },
    ],
  },
  {
    notes: [
      { deg: 6, beats: 1.7, vel: 0.72 },
      { deg: 4, beats: 1.6, vel: 0.76 },
      { deg: 2, beats: 2.6, vel: 0.68 },
    ],
  },
  {
    notes: [
      { deg: 2, beats: 1.8, vel: 0.74 },
      { deg: 4, beats: 1.4, vel: 0.82, grace: true },
      { deg: 5, beats: 2.9, vel: 0.8 },
    ],
  },
  {
    notes: [
      { deg: 5, beats: 1.5, vel: 0.7 },
      { deg: 4, beats: 1.5, vel: 0.76 },
      { deg: 3, beats: 1.3, vel: 0.68 },
      { deg: 2, beats: 2.5, vel: 0.72 },
    ],
  },
];

interface AmbientBedProfile {
  noiseType: BiquadFilterType;
  noiseFreq: number;
  noiseQ: number;
  noiseVol: number;
  subFreqMult: number;
  subVol: number;
  subDetuneHz: number;
  modRate: number;
  modDepth: number;
  shimmerVol: number;
}

const AMBIENT_BEDS: Record<BiomeId, AmbientBedProfile> = {
  // High-altitude sunlit wind hiss
  gate: {
    noiseType: 'bandpass',
    noiseFreq: 640,
    noiseQ: 0.9,
    noiseVol: 0.055,
    subFreqMult: 0.5,
    subVol: 0.025,
    subDetuneHz: 0.3,
    modRate: 0.14,
    modDepth: 210,
    shimmerVol: 0.014,
  },
  // Distant resonant reed-bell sigh
  vermilion: {
    noiseType: 'bandpass',
    noiseFreq: 520,
    noiseQ: 2.6,
    noiseVol: 0.044,
    subFreqMult: 0.5,
    subVol: 0.036,
    subDetuneHz: 0.6,
    modRate: 0.11,
    modDepth: 140,
    shimmerVol: 0.022,
  },
  // Hushed cistern damp air (+ water droplet plinks)
  jade: {
    noiseType: 'lowpass',
    noiseFreq: 420,
    noiseQ: 0.7,
    noiseVol: 0.04,
    subFreqMult: 0.5,
    subVol: 0.03,
    subDetuneHz: 0.25,
    modRate: 0.09,
    modDepth: 110,
    shimmerVol: 0.012,
  },
  // Muffled warm furnace rumble (+ distant soft anvil clinks)
  foundry: {
    noiseType: 'lowpass',
    noiseFreq: 135,
    noiseQ: 1.1,
    noiseVol: 0.11,
    subFreqMult: 0.25,
    subVol: 0.065,
    subDetuneHz: 0.5,
    modRate: 0.18,
    modDepth: 36,
    shimmerVol: 0.006,
  },
  // Hushed crystalline stillness (+ antique clockwork ticks)
  archive: {
    noiseType: 'bandpass',
    noiseFreq: 1180,
    noiseQ: 1.9,
    noiseVol: 0.024,
    subFreqMult: 0.5,
    subVol: 0.02,
    subDetuneHz: 0.18,
    modRate: 0.08,
    modDepth: 160,
    shimmerVol: 0.028,
  },
  // Airy starlit harmonic shimmer
  observatory: {
    noiseType: 'highpass',
    noiseFreq: 1850,
    noiseQ: 0.7,
    noiseVol: 0.022,
    subFreqMult: 0.5,
    subVol: 0.032,
    subDetuneHz: 0.35,
    modRate: 0.13,
    modDepth: 380,
    shimmerVol: 0.044,
  },
  // Low slow sub-harmonic gravity tremor
  fracture: {
    noiseType: 'lowpass',
    noiseFreq: 190,
    noiseQ: 1.6,
    noiseVol: 0.065,
    subFreqMult: 0.25,
    subVol: 0.082,
    subDetuneHz: 1.9,
    modRate: 0.07,
    modDepth: 55,
    shimmerVol: 0.016,
  },
  // Radiant ascending choral overtone bed
  vault: {
    noiseType: 'bandpass',
    noiseFreq: 1420,
    noiseQ: 1.5,
    noiseVol: 0.03,
    subFreqMult: 0.5,
    subVol: 0.042,
    subDetuneHz: 0.28,
    modRate: 0.12,
    modDepth: 280,
    shimmerVol: 0.055,
  },
};

const VALID_BIOMES = new Set<string>(Object.keys(BIOME_PALETTES));

function jitter(amount: number): number {
  return 1 + (Math.random() * 2 - 1) * amount;
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

function safeFreq(f: number): number {
  return Number.isFinite(f) ? Math.max(24, Math.min(16000, f)) : 220;
}

function safeGain(g: number): number {
  return Number.isFinite(g) ? Math.max(0.0001, g) : 0.0001;
}

/**
 * Zero-asset procedural Web Audio engine for SLIPVAULT: Zero-Gravity Festival Edition.
 * Inspired by *MIO: Memories in Orbit* (Nicolas Gueguen) — intimate chamber synthesis
 * with morphing wordless choir formants, delicate harp/guzheng plucks, breathy dizi
 * counter-melodies, warm lo-fi filtered pulse, living biome ambient beds, and
 * material-specific porcelain/stone SFX.
 *
 * All compositions and synthesis patches are 100% original.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private sfxReverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  // Persistent layered wordless choir formant pad (true triple-bandpass vowel morph)
  private choirBus: GainNode | null = null;
  private choirOscRoot: OscillatorNode | null = null;
  private choirOscMid: OscillatorNode | null = null;
  private choirOscHigh: OscillatorNode | null = null;
  private choirF1: BiquadFilterNode | null = null;
  private choirF2: BiquadFilterNode | null = null;
  private choirF3: BiquadFilterNode | null = null;
  private choirF1Gain: GainNode | null = null;
  private choirF2Gain: GainNode | null = null;
  private choirF3Gain: GainNode | null = null;
  private choirVibLfo: OscillatorNode | null = null;
  private vowelIndex = 0;

  // Persistent regional ambient bed (smoothly crossfaded per biome)
  private ambientNoiseSrc: AudioBufferSourceNode | null = null;
  private ambientNoiseFilter: BiquadFilterNode | null = null;
  private ambientNoiseGain: GainNode | null = null;
  private ambientModLfo: OscillatorNode | null = null;
  private ambientModGain: GainNode | null = null;
  private ambientSubA: OscillatorNode | null = null;
  private ambientSubB: OscillatorNode | null = null;
  private ambientSubGain: GainNode | null = null;
  private ambientShimmerOsc: OscillatorNode | null = null;
  private ambientShimmerGain: GainNode | null = null;

  private musicVol = 0.48;
  private sfxVol = 0.72;
  private currentBiome: BiomeId = 'gate';
  private intensity: IntensityLevel = 0;
  private paused = false;
  private hidden = false;
  private disposed = false;

  private musicTimer: number | null = null;
  private step = 0;
  private phraseCooldown = 5;
  private coinPitch = 0;
  private lastCoinTime = 0;
  private lastGripTime = 0;

  private readonly onVisibilityChange = () => {
    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;
    try {
      this.hidden = typeof document !== 'undefined' && document.hidden;
      const t = this.ctx.currentTime;
      if (this.hidden) {
        if (this.masterGain) {
          this.masterGain.gain.setTargetAtTime(0.0001, t, 0.05);
        }
        if (this.ctx.state === 'running') {
          window.setTimeout(() => {
            if (this.hidden && this.ctx && !this.disposed && this.ctx.state === 'running') {
              void this.ctx.suspend().catch(() => undefined);
            }
          }, 120);
        }
      } else {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => undefined);
        }
        if (this.masterGain) {
          this.masterGain.gain.setTargetAtTime(1.0, t, 0.09);
        }
        this.applyBusVolumes();
      }
    } catch {
      // Ignore browser autoplay / lifecycle restrictions
    }
  };

  constructor() {
    if (typeof document !== 'undefined') {
      this.hidden = document.hidden;
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  unlock(): void {
    if (this.disposed) return;
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const w = window as unknown as {
          AudioContext?: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        };
        const AC = w.AudioContext || w.webkitAudioContext;
        if (!AC) return;

        const ctx = new AC();
        this.ctx = ctx;

        // Two-stage gentle master dynamics: warm glue compressor + safety brickwall limiter
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -13;
        comp.knee.value = 22;
        comp.ratio.value = 3.2;
        comp.attack.value = 0.01;
        comp.release.value = 0.18;

        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -2.2;
        limiter.knee.value = 2;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.075;

        const masterGain = ctx.createGain();
        masterGain.gain.value = this.hidden ? 0.0001 : 1.0;

        comp.connect(limiter);
        limiter.connect(masterGain);
        masterGain.connect(ctx.destination);
        this.masterGain = masterGain;

        const musicGain = ctx.createGain();
        const sfxGain = ctx.createGain();
        musicGain.gain.value = this.paused || this.musicVol <= 0.001 ? 0.0001 : this.musicVol * MUSIC_BUS_SCALE;
        sfxGain.gain.value = this.sfxVol <= 0.001 ? 0.0001 : this.sfxVol * SFX_BUS_SCALE;
        musicGain.connect(comp);
        sfxGain.connect(comp);
        this.musicGain = musicGain;
        this.sfxGain = sfxGain;

        this.noiseBuffer = this.createWhiteNoiseBuffer(ctx, 2.0);
        this.pinkNoiseBuffer = this.createPinkNoiseBuffer(ctx, 4.0);
        this.initReverb(ctx, musicGain, sfxGain);
        this.initStereoDelay(ctx, musicGain);
        this.initChoirPad(ctx, musicGain);
        this.initAmbientBed(ctx, musicGain);
      }

      if (this.ctx && this.ctx.state === 'suspended' && !this.hidden) {
        void this.ctx.resume().catch(() => undefined);
      }
      this.startMusicLoop();
    } catch {
      // Safely ignore blocked or unavailable AudioContext
    }
  }

  setMusicVolume(v: number): void {
    this.musicVol = clamp01(v);
    this.applyBusVolumes();
  }

  setSfxVolume(v: number): void {
    this.sfxVol = clamp01(v);
    this.applyBusVolumes();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx || !this.musicGain || this.ctx.state === 'closed') return;
    const t = this.ctx.currentTime;
    const target = paused || this.musicVol <= 0.001 ? 0.0001 : this.musicVol * MUSIC_BUS_SCALE;
    // Smooth ducking while keeping SFX live for gentle menu navigation
    this.musicGain.gain.setTargetAtTime(target, t, paused ? 0.08 : 0.14);
    if (this.choirBus) {
      this.choirBus.gain.setTargetAtTime(paused ? 0.0001 : this.getChoirLevel(), t, 0.16);
    }
    if (this.ambientNoiseGain) {
      const bed = AMBIENT_BEDS[this.currentBiome];
      this.ambientNoiseGain.gain.setTargetAtTime(paused ? 0.0001 : bed.noiseVol, t, 0.2);
    }
  }

  setIntensity(level: IntensityLevel): void {
    const clamped = (Math.max(0, Math.min(2, Math.round(level))) as IntensityLevel);
    if (this.intensity === clamped) return;
    this.intensity = clamped;
    this.updateChoirHarmony(0, 0.9);
  }

  setBiome(biome: BiomeId | string): void {
    const next: BiomeId = VALID_BIOMES.has(biome) ? (biome as BiomeId) : this.currentBiome;
    if (this.currentBiome === next) return;
    this.currentBiome = next;
    const bar = Math.floor(this.step / 8);
    this.updateChoirHarmony(bar, 1.35);
    this.updateAmbientBed(1.25);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    const stoppables: Array<AudioScheduledSourceNode | null> = [
      this.choirOscRoot,
      this.choirOscMid,
      this.choirOscHigh,
      this.choirVibLfo,
      this.ambientNoiseSrc,
      this.ambientModLfo,
      this.ambientSubA,
      this.ambientSubB,
      this.ambientShimmerOsc,
    ];
    for (const node of stoppables) {
      if (node) {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // Ignore already-stopped nodes
        }
      }
    }

    this.choirOscRoot = null;
    this.choirOscMid = null;
    this.choirOscHigh = null;
    this.choirVibLfo = null;
    this.ambientNoiseSrc = null;
    this.ambientModLfo = null;
    this.ambientSubA = null;
    this.ambientSubB = null;
    this.ambientShimmerOsc = null;

    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.masterGain = null;
      this.reverbSend = null;
      this.sfxReverbSend = null;
      this.delaySend = null;
      this.choirBus = null;
      this.choirF1 = null;
      this.choirF2 = null;
      this.choirF3 = null;
      this.choirF1Gain = null;
      this.choirF2Gain = null;
      this.choirF3Gain = null;
      this.ambientNoiseFilter = null;
      this.ambientNoiseGain = null;
      this.ambientModGain = null;
      this.ambientSubGain = null;
      this.ambientShimmerGain = null;
      this.noiseBuffer = null;
      this.pinkNoiseBuffer = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => undefined);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Internal Audio Graph Setup
  // ---------------------------------------------------------------------------

  private applyBusVolumes(): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const t = this.ctx.currentTime;
    if (this.musicGain) {
      const target = this.paused || this.musicVol <= 0.001 ? 0.0001 : this.musicVol * MUSIC_BUS_SCALE;
      this.musicGain.gain.setTargetAtTime(target, t, 0.06);
    }
    if (this.sfxGain) {
      const target = this.sfxVol <= 0.001 ? 0.0001 : this.sfxVol * SFX_BUS_SCALE;
      this.sfxGain.gain.setTargetAtTime(target, t, 0.03);
    }
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    // Paul Kellet refined pink-noise filter for velvety wind, rain, breath & room tone
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buf;
  }

  private makePan(ctx: AudioContext, pan: number, dest: AudioNode): AudioNode {
    try {
      if (typeof ctx.createStereoPanner === 'function') {
        const sp = ctx.createStereoPanner();
        sp.pan.value = Math.max(-0.85, Math.min(0.85, pan));
        sp.connect(dest);
        return sp;
      }
    } catch {
      // Fallback straight to dest
    }
    return dest;
  }

  private initReverb(ctx: AudioContext, musicGain: GainNode, sfxGain: GainNode): void {
    try {
      // Lush 2.2s porcelain-cathedral impulse with silk high-frequency damping
      const dur = 2.2;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        let hp = 0;
        for (let i = 0; i < len; i++) {
          const u = i / len;
          const pre = i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1;
          const env = pre * Math.pow(1 - u, 2.55) * (0.86 + 0.14 * Math.sin(u * Math.PI * 7 + ch * 1.4));
          const raw = (Math.random() * 2 - 1) * env;
          // Gentle stone absorption & clean low end
          lp = lp * 0.62 + raw * 0.38;
          hp = hp * 0.992 + lp * 0.008;
          data[i] = lp - hp * 0.35;
        }
      }

      const musicConvolver = ctx.createConvolver();
      musicConvolver.buffer = impulse;
      const musicRevOut = ctx.createGain();
      musicRevOut.gain.value = 0.56;
      musicConvolver.connect(musicRevOut);
      musicRevOut.connect(musicGain);
      const musicSend = ctx.createGain();
      musicSend.gain.value = 0.52;
      musicSend.connect(musicConvolver);

      const sfxConvolver = ctx.createConvolver();
      sfxConvolver.buffer = impulse;
      const sfxRevOut = ctx.createGain();
      sfxRevOut.gain.value = 0.38;
      sfxConvolver.connect(sfxRevOut);
      sfxRevOut.connect(sfxGain);
      const sfxSend = ctx.createGain();
      sfxSend.gain.value = 0.34;
      sfxSend.connect(sfxConvolver);

      this.reverbSend = musicSend;
      this.sfxReverbSend = sfxSend;
    } catch {
      this.reverbSend = null;
      this.sfxReverbSend = null;
    }
  }

  private initStereoDelay(ctx: AudioContext, musicGain: GainNode): void {
    try {
      const send = ctx.createGain();
      send.gain.value = 0.34;

      const dL = ctx.createDelay(1.0);
      const dR = ctx.createDelay(1.0);
      dL.delayTime.value = (STEP_MS * 0.75) / 1000;
      dR.delayTime.value = (STEP_MS * 1.125) / 1000;

      const fL = ctx.createBiquadFilter();
      fL.type = 'lowpass';
      fL.frequency.value = 2100;
      const fR = ctx.createBiquadFilter();
      fR.type = 'lowpass';
      fR.frequency.value = 1850;

      const fbL = ctx.createGain();
      const fbR = ctx.createGain();
      fbL.gain.value = 0.34;
      fbR.gain.value = 0.31;

      const outL = this.makePan(ctx, -0.58, musicGain);
      const outR = this.makePan(ctx, 0.58, musicGain);
      const mixL = ctx.createGain();
      const mixR = ctx.createGain();
      mixL.gain.value = 0.44;
      mixR.gain.value = 0.4;

      // Cross-coupled ping-pong feedback
      send.connect(dL);
      dL.connect(fL);
      fL.connect(mixL);
      mixL.connect(outL);
      fL.connect(fbL);
      fbL.connect(dR);

      dR.connect(fR);
      fR.connect(mixR);
      mixR.connect(outR);
      fR.connect(fbR);
      fbR.connect(dL);

      // Feed echo softly into the cathedral reverb tail
      if (this.reverbSend) {
        mixL.connect(this.reverbSend);
        mixR.connect(this.reverbSend);
      }

      this.delaySend = send;
    } catch {
      this.delaySend = null;
    }
  }

  private getChordFrequencies(biome: BiomeId, bar: number): [number, number, number] {
    const pal = BIOME_PALETTES[biome];
    const scale = pal.musicScale;
    const prog = BIOME_CHORDS[biome];
    const tri = prog[bar % prog.length];
    const n0 = scale[tri[0] % scale.length] * 0.5;
    const n1 = scale[tri[1] % scale.length];
    const n2 = scale[tri[2] % scale.length] * (tri[2] < tri[1] ? 2 : 1);
    return [safeFreq(n0), safeFreq(n1), safeFreq(n2)];
  }

  private getChoirLevel(): number {
    if (this.intensity === 2) return 0.24;
    if (this.intensity === 1) return 0.2;
    return 0.17;
  }

  private initChoirPad(ctx: AudioContext, musicGain: GainNode): void {
    try {
      const chord = this.getChordFrequencies(this.currentBiome, 0);

      // Warm pre-mix before triple formant bank
      const srcMix = ctx.createGain();
      srcMix.gain.value = 0.32;

      const oscRoot = ctx.createOscillator();
      oscRoot.type = 'sawtooth';
      oscRoot.frequency.value = chord[0];

      const oscMid = ctx.createOscillator();
      oscMid.type = 'sawtooth';
      oscMid.frequency.value = chord[1] * 1.0025;

      const oscHigh = ctx.createOscillator();
      oscHigh.type = 'triangle';
      oscHigh.frequency.value = chord[2] * 0.9975;

      const gR = ctx.createGain();
      const gM = ctx.createGain();
      const gH = ctx.createGain();
      gR.gain.value = 0.42;
      gM.gain.value = 0.34;
      gH.gain.value = 0.26;

      oscRoot.connect(gR);
      oscMid.connect(gM);
      oscHigh.connect(gH);
      gR.connect(srcMix);
      gM.connect(srcMix);
      gH.connect(srcMix);

      // Gentle human choral vibrato
      const vibLfo = ctx.createOscillator();
      vibLfo.type = 'sine';
      vibLfo.frequency.value = 4.2;
      const vibGain = ctx.createGain();
      vibGain.gain.value = 0.85;
      vibLfo.connect(vibGain);
      vibGain.connect(oscMid.frequency);
      vibGain.connect(oscHigh.frequency);

      // Triple parallel bandpass formant filters (mm / oo / ah vowel morphing)
      const v0 = VOWELS[VOWEL_CYCLE[0]];
      const f1 = ctx.createBiquadFilter();
      const f2 = ctx.createBiquadFilter();
      const f3 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f2.type = 'bandpass';
      f3.type = 'bandpass';
      f1.frequency.value = v0.f1;
      f2.frequency.value = v0.f2;
      f3.frequency.value = v0.f3;
      f1.Q.value = v0.q1;
      f2.Q.value = v0.q2;
      f3.Q.value = v0.q3;

      const f1g = ctx.createGain();
      const f2g = ctx.createGain();
      const f3g = ctx.createGain();
      f1g.gain.value = 0.88 * v0.gain;
      f2g.gain.value = 0.56 * v0.gain;
      f3g.gain.value = 0.24 * v0.gain;

      const choirBus = ctx.createGain();
      choirBus.gain.value = 0.0001;

      srcMix.connect(f1);
      srcMix.connect(f2);
      srcMix.connect(f3);
      f1.connect(f1g);
      f2.connect(f2g);
      f3.connect(f3g);
      f1g.connect(choirBus);
      f2g.connect(choirBus);
      f3g.connect(choirBus);

      // Clean low-cut so the choir hovers effortlessly without mud
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 110;
      choirBus.connect(hp);
      hp.connect(musicGain);
      if (this.reverbSend) hp.connect(this.reverbSend);

      oscRoot.start();
      oscMid.start();
      oscHigh.start();
      vibLfo.start();

      this.choirOscRoot = oscRoot;
      this.choirOscMid = oscMid;
      this.choirOscHigh = oscHigh;
      this.choirVibLfo = vibLfo;
      this.choirF1 = f1;
      this.choirF2 = f2;
      this.choirF3 = f3;
      this.choirF1Gain = f1g;
      this.choirF2Gain = f2g;
      this.choirF3Gain = f3g;
      this.choirBus = choirBus;

      choirBus.gain.setTargetAtTime(this.paused ? 0.0001 : this.getChoirLevel(), ctx.currentTime, 1.1);
    } catch {
      // Ignore if choir init fails
    }
  }

  private morphChoirVowel(vowel: VowelShape, glideSec = 2.4): void {
    if (!this.ctx || !this.choirF1 || !this.choirF2 || !this.choirF3) return;
    const t = this.ctx.currentTime;
    const v = VOWELS[vowel];
    this.choirF1.frequency.setTargetAtTime(v.f1, t, glideSec);
    this.choirF2.frequency.setTargetAtTime(v.f2, t, glideSec);
    this.choirF3.frequency.setTargetAtTime(v.f3, t, glideSec);
    this.choirF1.Q.setTargetAtTime(v.q1, t, glideSec);
    this.choirF2.Q.setTargetAtTime(v.q2, t, glideSec);
    this.choirF3.Q.setTargetAtTime(v.q3, t, glideSec);
    if (this.choirF1Gain) this.choirF1Gain.gain.setTargetAtTime(0.88 * v.gain, t, glideSec);
    if (this.choirF2Gain) this.choirF2Gain.gain.setTargetAtTime(0.56 * v.gain, t, glideSec);
    if (this.choirF3Gain) this.choirF3Gain.gain.setTargetAtTime(0.24 * v.gain, t, glideSec);
  }

  private updateChoirHarmony(bar: number, glideSec = 1.1): void {
    if (!this.ctx || this.ctx.state === 'closed' || !this.choirOscRoot) return;
    const t = this.ctx.currentTime;
    const chord = this.getChordFrequencies(this.currentBiome, bar);

    this.choirOscRoot.frequency.setTargetAtTime(chord[0], t, glideSec);
    if (this.choirOscMid) {
      this.choirOscMid.frequency.setTargetAtTime(chord[1] * 1.0025, t, glideSec);
    }
    if (this.choirOscHigh) {
      this.choirOscHigh.frequency.setTargetAtTime(chord[2] * 0.9975, t, glideSec);
    }
    if (this.choirBus) {
      this.choirBus.gain.setTargetAtTime(this.paused ? 0.0001 : this.getChoirLevel(), t, 0.75);
    }
  }

  private initAmbientBed(ctx: AudioContext, musicGain: GainNode): void {
    try {
      const bed = AMBIENT_BEDS[this.currentBiome];
      const root = BIOME_PALETTES[this.currentBiome].musicRoot;

      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer ?? this.noiseBuffer;
      src.loop = true;

      const filt = ctx.createBiquadFilter();
      filt.type = bed.noiseType;
      filt.frequency.value = bed.noiseFreq;
      filt.Q.value = bed.noiseQ;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.0001;

      const modLfo = ctx.createOscillator();
      modLfo.type = 'sine';
      modLfo.frequency.value = bed.modRate;
      const modGain = ctx.createGain();
      modGain.gain.value = bed.modDepth;
      modLfo.connect(modGain);
      modGain.connect(filt.frequency);

      src.connect(filt);
      filt.connect(noiseGain);
      noiseGain.connect(musicGain);
      if (this.reverbSend) noiseGain.connect(this.reverbSend);

      // Slow beating sub-harmonic bed (anchors fracture tremor, foundry warmth, vault radiance)
      const subA = ctx.createOscillator();
      const subB = ctx.createOscillator();
      subA.type = 'sine';
      subB.type = 'sine';
      const subF = safeFreq(root * bed.subFreqMult);
      subA.frequency.value = subF;
      subB.frequency.value = subF + bed.subDetuneHz;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.0001;
      subA.connect(subGain);
      subB.connect(subGain);
      subGain.connect(musicGain);

      // Airy starlit / vault overtone shimmer
      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.value = safeFreq(root * 4.0);
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.0001;
      shimmer.connect(shimmerGain);
      shimmerGain.connect(this.reverbSend ?? musicGain);

      src.start();
      modLfo.start();
      subA.start();
      subB.start();
      shimmer.start();

      this.ambientNoiseSrc = src;
      this.ambientNoiseFilter = filt;
      this.ambientNoiseGain = noiseGain;
      this.ambientModLfo = modLfo;
      this.ambientModGain = modGain;
      this.ambientSubA = subA;
      this.ambientSubB = subB;
      this.ambientSubGain = subGain;
      this.ambientShimmerOsc = shimmer;
      this.ambientShimmerGain = shimmerGain;

      const t = ctx.currentTime;
      noiseGain.gain.setTargetAtTime(this.paused ? 0.0001 : bed.noiseVol, t, 1.3);
      subGain.gain.setTargetAtTime(this.paused ? 0.0001 : bed.subVol, t, 1.5);
      shimmerGain.gain.setTargetAtTime(this.paused ? 0.0001 : bed.shimmerVol, t, 1.6);
    } catch {
      // Ignore ambient bed init failure
    }
  }

  private updateAmbientBed(fadeSec = 1.25): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const t = this.ctx.currentTime;
    const bed = AMBIENT_BEDS[this.currentBiome];
    const root = BIOME_PALETTES[this.currentBiome].musicRoot;

    if (this.ambientNoiseFilter) {
      try {
        this.ambientNoiseFilter.type = bed.noiseType;
      } catch {
        // Some runtimes keep filter type immutable after connect
      }
      this.ambientNoiseFilter.frequency.setTargetAtTime(bed.noiseFreq, t, fadeSec);
      this.ambientNoiseFilter.Q.setTargetAtTime(bed.noiseQ, t, fadeSec);
    }
    if (this.ambientNoiseGain) {
      this.ambientNoiseGain.gain.setTargetAtTime(this.paused ? 0.0001 : bed.noiseVol, t, fadeSec);
    }
    if (this.ambientModLfo) {
      this.ambientModLfo.frequency.setTargetAtTime(bed.modRate, t, fadeSec);
    }
    if (this.ambientModGain) {
      this.ambientModGain.gain.setTargetAtTime(bed.modDepth, t, fadeSec);
    }
    if (this.ambientSubA && this.ambientSubB && this.ambientSubGain) {
      const subF = safeFreq(root * bed.subFreqMult);
      this.ambientSubA.frequency.setTargetAtTime(subF, t, fadeSec);
      this.ambientSubB.frequency.setTargetAtTime(subF + bed.subDetuneHz, t, fadeSec);
      this.ambientSubGain.gain.setTargetAtTime(this.paused ? 0.0001 : bed.subVol, t, fadeSec);
    }
    if (this.ambientShimmerOsc && this.ambientShimmerGain) {
      const mult = this.currentBiome === 'observatory' || this.currentBiome === 'vault' ? 4.0 : 3.0;
      this.ambientShimmerOsc.frequency.setTargetAtTime(safeFreq(root * mult), t, fadeSec);
      this.ambientShimmerGain.gain.setTargetAtTime(this.paused ? 0.0001 : bed.shimmerVol, t, fadeSec);
    }
  }

  // ---------------------------------------------------------------------------
  // Adaptive Multi-Stem Chamber Soundtrack Scheduler
  // ---------------------------------------------------------------------------

  private startMusicLoop(): void {
    if (this.musicTimer !== null || this.disposed || typeof window === 'undefined') return;
    this.musicTimer = window.setInterval(() => {
      if (this.disposed || this.paused || this.hidden || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running' || this.musicVol <= 0.005) return;
      this.scheduleMusicStep();
    }, STEP_MS);
  }

  private scheduleMusicStep(): void {
    if (!this.ctx || !this.musicGain) return;
    const pal = BIOME_PALETTES[this.currentBiome];
    const scale = pal.musicScale;
    const t = this.ctx.currentTime + 0.03;
    const bar = Math.floor(this.step / 8);
    const beat = this.step % 8;
    const intenseBiome = INTENSE_BIOMES.has(this.currentBiome);
    const activePulse = ACTIVE_PULSE_BIOMES.has(this.currentBiome) || this.intensity >= 1;
    const rhythmicTier = Math.min(2, this.intensity + (intenseBiome ? 1 : 0)) as IntensityLevel;

    // 1. Harmonic choir chord changes & slow organic vowel morphing
    if (beat === 0 && bar % 2 === 0) {
      this.updateChoirHarmony(bar / 2, 1.45);
      this.vowelIndex = (this.vowelIndex + 1) % VOWEL_CYCLE.length;
      this.morphChoirVowel(VOWEL_CYCLE[this.vowelIndex], 2.8);
      // Soft swell breath on the new chord
      const chord = this.getChordFrequencies(this.currentBiome, bar / 2);
      this.playChoralSwell(chord[0] * 2, chord[1], t, 3.6, 0.042, VOWEL_CYCLE[this.vowelIndex]);
    }

    // 2. Delicate plucked acoustic harp / guzheng arpeggio
    const pat = HARP_PATTERNS[bar % HARP_PATTERNS.length];
    const deg = pat[beat];
    if (deg !== null) {
      const freq = scale[deg % scale.length];
      const bend = beat === 4 || (beat === 6 && bar % 2 === 1);
      const dur = beat % 4 === 0 ? 1.85 : 1.15;
      const vol = (beat % 4 === 0 ? 0.24 : 0.18) * jitter(0.12);
      const pan = ((beat % 4) - 1.5) * 0.22;
      this.playPluck(freq, t, dur, vol, bend, pan);
    }

    // Gentle high passing ornament on elevated intensity
    if (rhythmicTier >= 1) {
      const pass = HARP_PASSING[bar % HARP_PASSING.length][beat];
      if (pass !== null && (rhythmicTier === 2 || bar % 2 === 0)) {
        const oct = beat === 3 ? 2 : 1;
        this.playPluck(
          scale[pass % scale.length] * oct,
          t + STEP_MS * 0.0005,
          0.9,
          0.095 * (rhythmicTier === 2 ? 1.18 : 0.88),
          false,
          beat % 2 === 0 ? -0.34 : 0.34,
        );
      }
    }

    // 3. Soft warm bass anchor pluck on bar downbeat
    if (beat === 0) {
      const bassChord = this.getChordFrequencies(this.currentBiome, Math.floor(bar / 2));
      this.playPluck(bassChord[0], t, 2.3, 0.16, false, -0.06);
    }

    // 4. Breathy dizi flute counter-melody floating above the choir
    if (this.phraseCooldown <= 0 && beat === 0) {
      const phrase = DIZI_PHRASES[(bar + Math.floor(Math.random() * DIZI_PHRASES.length)) % DIZI_PHRASES.length];
      this.playDiziPhrase(scale, phrase, t + 0.05);
      this.phraseCooldown = this.intensity === 2 ? 14 : 20 + Math.floor(Math.random() * 12);
    } else {
      this.phraseCooldown--;
    }

    // 5. Warm lo-fi filtered pulse (muted heart-thump kick + ultra-soft brushed tick)
    if (activePulse) {
      if (beat === 0 || (rhythmicTier === 2 && beat === 4)) {
        this.playLoFiHeartKick(t, intenseBiome ? 0.18 : 0.125);
      } else if (beat === 5 && rhythmicTier === 2) {
        this.playLoFiHeartKick(t + STEP_MS * 0.0005, 0.075);
      }

      if (beat === 2 || beat === 6 || (rhythmicTier === 2 && beat === 4)) {
        this.playBrushedTick(t, rhythmicTier === 2 ? 0.068 : 0.044, beat === 6 ? 1.1 : 0.96);
      }
      if (rhythmicTier === 2 && beat === 7) {
        this.playBrushedTick(t + STEP_MS * 0.0005, 0.036, 1.24);
      }
    }

    // 6. Regional ambient acoustic events (distinct personality per Vault!)
    this.scheduleRegionalEvent(bar, beat, t, scale);

    this.step++;
  }

  private scheduleRegionalEvent(bar: number, beat: number, t: number, scale: number[]): void {
    switch (this.currentBiome) {
      case 'gate':
        if (beat === 3 && bar % 2 === 1) {
          this.playJadeBell(scale[(bar + 2) % scale.length] * 2, t + 0.08, 2.5, 0.052);
        }
        break;
      case 'vermilion':
        if (beat === 6 && bar % 2 === 0) {
          this.playReedBellSigh(scale[4 % scale.length], t + 0.04, 2.8, 0.05);
        }
        break;
      case 'jade':
        if ((beat === 2 && bar % 2 === 0) || (beat === 5 && bar % 3 === 1)) {
          this.playAmbientDrip(scale[(bar + beat) % scale.length] * 2.5, t + 0.1 + Math.random() * 0.16);
        }
        break;
      case 'foundry':
        if (beat === 7 && bar % 2 === 1) {
          this.playDistantAnvil(scale[(bar + 1) % scale.length] * 2, t + 0.06);
        }
        break;
      case 'archive':
        if (beat % 2 === 0) {
          this.playClockworkTick(t, beat === 0 ? 0.032 : 0.02, beat === 0 ? 1.05 : 0.92);
        }
        if (beat === 5 && bar % 2 === 0) {
          this.playJadeBell(scale[6 % scale.length] * 2, t + 0.08, 2.8, 0.046);
        }
        break;
      case 'observatory':
        if ((beat === 3 && bar % 2 === 0) || (beat === 7 && bar % 2 === 1)) {
          this.playStarShimmer(scale[(bar + beat) % scale.length] * 2, t + 0.04);
        }
        break;
      case 'fracture':
        if (beat === 4 && bar % 3 === 0) {
          this.playReedBellSigh(scale[0] * 0.5, t + 0.04, 3.2, 0.048);
        }
        break;
      case 'vault':
        if (beat === 4 && bar % 2 === 0) {
          this.playChoralSwell(scale[4 % scale.length], scale[0] * 2, t, 3.4, 0.058, 'ah');
        }
        if (beat === 6 && bar % 2 === 1) {
          this.playStarShimmer(scale[6 % scale.length] * 2, t + 0.05);
        }
        break;
    }
  }

  private playLoFiHeartKick(t: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92 * jitter(0.03), t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    lp.type = 'lowpass';
    lp.frequency.value = 145;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  private playBrushedTick(t: number, vol: number, pitchMult = 1): void {
    if (!this.ctx || !this.musicGain) return;
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!buf) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400 * pitchMult * jitter(0.05);
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.makePan(ctx, Math.random() * 0.4 - 0.2, this.musicGain));
    if (this.reverbSend) g.connect(this.reverbSend);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.065);
  }

  private playChoralSwell(
    freqA: number,
    freqB: number,
    t: number,
    dur: number,
    vol: number,
    vowel: VowelShape = 'oo',
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const v = VOWELS[vowel];
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    const g = ctx.createGain();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(safeFreq(freqA * 0.998), t);
    oscB.frequency.setValueAtTime(safeFreq(freqB * 1.002), t);
    f1.type = 'bandpass';
    f2.type = 'bandpass';
    f1.frequency.setValueAtTime(v.f1, t);
    f2.frequency.setValueAtTime(v.f2, t);
    f1.Q.value = v.q1;
    f2.Q.value = v.q2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.36);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    oscA.connect(f1);
    oscB.connect(f2);
    f1.connect(g);
    f2.connect(g);
    g.connect(this.reverbSend ?? this.musicGain);
    oscA.start(t);
    oscB.start(t);
    oscA.stop(t + dur + 0.05);
    oscB.stop(t + dur + 0.05);
  }

  private playPluck(
    freq: number,
    t: number,
    dur: number,
    vol: number,
    withBend: boolean,
    pan = 0,
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);

    const oscMain = ctx.createOscillator();
    const oscHarm = ctx.createOscillator();
    const oscAir = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();
    const airGain = ctx.createGain();

    oscMain.type = 'triangle';
    oscHarm.type = 'sine';
    oscAir.type = 'sine';

    const startMult = withBend ? 0.955 : 1;
    oscMain.frequency.setValueAtTime(safeFreq(f * startMult), t);
    oscHarm.frequency.setValueAtTime(safeFreq(f * 2.002 * startMult), t);
    oscAir.frequency.setValueAtTime(safeFreq(f * 3.005 * startMult), t);

    if (withBend) {
      oscMain.frequency.exponentialRampToValueAtTime(f, t + 0.1);
      oscHarm.frequency.exponentialRampToValueAtTime(safeFreq(f * 2.002), t + 0.1);
      oscAir.frequency.exponentialRampToValueAtTime(safeFreq(f * 3.005), t + 0.1);
      oscMain.frequency.exponentialRampToValueAtTime(safeFreq(f * 0.993), t + dur);
    }

    filter.type = 'lowpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(Math.min(4800, f * 5.6), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, f * 1.15), t + dur * 0.9);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    harmGain.gain.setValueAtTime(0.32, t);
    harmGain.gain.exponentialRampToValueAtTime(0.03, t + dur * 0.5);

    airGain.gain.setValueAtTime(0.09, t);
    airGain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.28, dur * 0.3));

    const out = this.makePan(ctx, pan, this.musicGain);
    oscMain.connect(filter);
    oscHarm.connect(harmGain);
    harmGain.connect(filter);
    oscAir.connect(airGain);
    airGain.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    if (this.reverbSend) gain.connect(this.reverbSend);
    if (this.delaySend) gain.connect(this.delaySend);

    // Subtle warm acoustic nail/string transient
    if (this.noiseBuffer) {
      const pick = ctx.createBufferSource();
      pick.buffer = this.noiseBuffer;
      const pickFilter = ctx.createBiquadFilter();
      pickFilter.type = 'bandpass';
      pickFilter.frequency.value = Math.min(4000, f * 4.2);
      pickFilter.Q.value = 2.4;
      const pickGain = ctx.createGain();
      pickGain.gain.setValueAtTime(vol * 0.11, t);
      pickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);
      pick.connect(pickFilter);
      pickFilter.connect(pickGain);
      pickGain.connect(out);
      pick.start(t);
      pick.stop(t + 0.022);
    }

    oscMain.start(t);
    oscHarm.start(t);
    oscAir.start(t);
    oscMain.stop(t + dur + 0.04);
    oscHarm.stop(t + dur + 0.04);
    oscAir.stop(t + dur + 0.04);
  }

  private playDiziPhrase(scale: number[], phrase: DiziPhrase, startTime: number): void {
    if (!this.ctx || !this.musicGain) return;
    let cursor = startTime;
    const beatSec = STEP_MS / 1000;
    const pan = (Math.random() - 0.5) * 0.42;
    for (const note of phrase.notes) {
      const dur = note.beats * beatSec;
      const freq = scale[note.deg % scale.length] * (note.deg >= 5 ? 1 : 2);
      this.playDiziNote(
        freq,
        cursor + (note.offset ?? 0) * beatSec,
        dur,
        0.092 * (note.vel ?? 1),
        pan,
        Boolean(note.grace),
      );
      cursor += dur * 0.96;
    }
  }

  private playDiziNote(
    freq: number,
    t: number,
    dur: number,
    vol: number,
    pan = 0.14,
    grace = false,
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    const gain = ctx.createGain();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    const startMult = grace ? 0.91 : 0.985;
    osc.frequency.setValueAtTime(safeFreq(f * startMult), t);
    osc.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.085, dur * 0.25));
    osc2.frequency.setValueAtTime(safeFreq(f * 2), t);
    g2.gain.value = 0.065;

    // Expressive bamboo flute vibrato fading in gently after attack
    vib.type = 'sine';
    vib.frequency.value = 5.2;
    vibGain.gain.setValueAtTime(0.0, t);
    vibGain.gain.linearRampToValueAtTime(f * 0.0088, t + Math.min(0.36, dur * 0.52));
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const att = Math.min(0.16, dur * 0.32);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + att);
    gain.gain.setValueAtTime(vol * 0.86, t + Math.max(att + 0.01, dur * 0.72));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const out = this.makePan(ctx, pan, this.musicGain);
    osc.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(out);
    if (this.reverbSend) gain.connect(this.reverbSend);
    if (this.delaySend) gain.connect(this.delaySend);

    // Delicate breath-chiff noise envelope
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (buf) {
      const breath = ctx.createBufferSource();
      breath.buffer = buf;
      breath.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(safeFreq(f * 1.85), t);
      bp.Q.value = 3.4;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(vol * 0.24, t + att * 0.55);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.85);
      breath.connect(bp);
      bp.connect(bg);
      bg.connect(out);
      if (this.reverbSend) bg.connect(this.reverbSend);
      breath.start(t, Math.random() * 1.5);
      breath.stop(t + dur + 0.03);
    }

    osc.start(t);
    osc2.start(t);
    vib.start(t);
    osc.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);
    vib.stop(t + dur + 0.04);
  }

  private playJadeBell(freq: number, t: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);
    const out = this.makePan(ctx, (Math.random() - 0.5) * 0.52, this.musicGain);
    const partials: ReadonlyArray<[number, number, number]> = [
      [1.0, 1.0, 1.0],
      [2.01, 0.36, 0.62],
      [3.99, 0.14, 0.4],
    ];
    for (const [ratio, amp, decayScale] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(safeFreq(f * ratio), t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol * amp, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * decayScale);
      osc.connect(gain);
      gain.connect(out);
      if (this.reverbSend) gain.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + dur * decayScale + 0.03);
    }
  }

  private playAmbientDrip(freq: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(safeFreq(f * 0.68), t);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(f * 1.24), t + 0.085);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.056 * jitter(0.22), t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    const out = this.makePan(ctx, (Math.random() - 0.5) * 0.68, this.musicGain);
    osc.connect(g);
    g.connect(out);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  private playDistantAnvil(freq: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);
    const out = this.makePan(ctx, (Math.random() - 0.5) * 0.5, this.reverbSend ?? this.musicGain);
    for (const [ratio, amp, dur] of [
      [1.0, 0.045, 1.4],
      [2.76, 0.024, 0.72],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(safeFreq(f * ratio), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    }
  }

  private playClockworkTick(t: number, vol: number, pitchMult = 1): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1680 * pitchMult * jitter(0.03), t);
    osc.frequency.exponentialRampToValueAtTime(920 * pitchMult, t + 0.018);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
    osc.connect(g);
    g.connect(this.makePan(ctx, pitchMult > 1 ? -0.32 : 0.32, this.musicGain));
    osc.start(t);
    osc.stop(t + 0.032);
  }

  private playReedBellSigh(freq: number, t: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(safeFreq(f * 0.99), t);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(f * 1.008), t + dur * 0.45);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(f * 0.994), t + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(safeFreq(f * 3.2), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.reverbSend ?? this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private playStarShimmer(freq: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const f = safeFreq(freq);
    const out = this.makePan(ctx, (Math.random() - 0.5) * 0.72, this.reverbSend ?? this.musicGain);
    for (const [m, delay, amp] of [
      [1, 0, 0.042],
      [1.5, 0.075, 0.03],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(safeFreq(f * m), t + delay);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.linearRampToValueAtTime(amp, t + delay + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 2.4);
      osc.connect(g);
      g.connect(out);
      osc.start(t + delay);
      osc.stop(t + delay + 2.45);
    }
  }

  // ---------------------------------------------------------------------------
  // SFX Primitives
  // ---------------------------------------------------------------------------

  private ready(): AudioContext | null {
    if (this.disposed || this.hidden || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') {
      return null;
    }
    if (this.sfxVol <= 0.001) return null;
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.22,
    delay = 0,
    withReverb = false,
    pan = 0,
    attack = 0.006,
  ): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(safeFreq(freq), t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(safeFreq(endFreq), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(safeGain(vol), t + Math.min(attack, dur * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const out = pan === 0 ? this.sfxGain : this.makePan(ctx, pan, this.sfxGain);
    osc.connect(gain);
    gain.connect(out);
    if (withReverb && this.sfxReverbSend) gain.connect(this.sfxReverbSend);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noise(
    dur: number,
    freq: number,
    endFreq: number,
    q: number,
    vol: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
    withReverb = false,
    pink = false,
    pan = 0,
  ): void {
    const ctx = this.ready();
    const buf = pink ? this.pinkNoiseBuffer ?? this.noiseBuffer : this.noiseBuffer;
    if (!ctx || !this.sfxGain || !buf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(safeFreq(freq), t);
    if (endFreq !== freq) {
      filter.frequency.exponentialRampToValueAtTime(safeFreq(endFreq), t + dur);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(safeGain(vol), t + Math.min(0.01, dur * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const out = pan === 0 ? this.sfxGain : this.makePan(ctx, pan, this.sfxGain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    if (withReverb && this.sfxReverbSend) gain.connect(this.sfxReverbSend);
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + 0.03);
  }

  private sfxBell(freq: number, dur: number, vol: number, delay = 0, withReverb = true, pan = 0): void {
    const f = safeFreq(freq);
    this.tone(f, f * 0.999, dur, 'sine', vol, delay, withReverb, pan);
    this.tone(f * 2.008, f * 2.002, dur * 0.62, 'sine', vol * 0.34, delay, withReverb, pan);
    this.tone(f * 3.01, f * 3.0, dur * 0.34, 'triangle', vol * 0.13, delay, false, pan);
  }

  private sfxFormantChord(
    freqs: readonly number[],
    dur: number,
    vol: number,
    vowelStart: VowelShape,
    vowelEnd: VowelShape,
    delay = 0,
  ): void {
    const ctx = this.ready();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime + delay;
    const vs = VOWELS[vowelStart];
    const ve = VOWELS[vowelEnd];

    const mix = ctx.createGain();
    mix.gain.value = 0.28;
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f2.type = 'bandpass';
    f1.Q.value = vs.q1;
    f2.Q.value = vs.q2;
    f1.frequency.setValueAtTime(vs.f1, t);
    f1.frequency.exponentialRampToValueAtTime(ve.f1, t + dur * 0.85);
    f2.frequency.setValueAtTime(vs.f2, t);
    f2.frequency.exponentialRampToValueAtTime(ve.f2, t + dur * 0.85);

    const outG = ctx.createGain();
    outG.gain.setValueAtTime(0.0001, t);
    outG.gain.linearRampToValueAtTime(safeGain(vol), t + Math.min(0.45, dur * 0.3));
    outG.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    mix.connect(f1);
    mix.connect(f2);
    f1.connect(outG);
    f2.connect(outG);
    outG.connect(this.sfxGain);
    if (this.sfxReverbSend) outG.connect(this.sfxReverbSend);

    freqs.forEach((raw, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(safeFreq(raw * (i % 2 === 0 ? 0.999 : 1.002)), t);
      osc.connect(mix);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    });
  }

  // ---------------------------------------------------------------------------
  // Ultra-Tactile, Material-Aware Gameplay SFX
  // ---------------------------------------------------------------------------

  // Multiple frames of physics may run together after a long frame.
  // Coalesce only overlapping voices, never gameplay input.
  private recentEffects = new Map<string, number>();
  private crowded(name: string): boolean {
    if (!this.ctx || this.ctx.state !== 'running' || this.sfxVol <= 0.001) return true;
    const now = this.ctx.currentTime;
    if (now - (this.recentEffects.get(name) ?? -1) < 0.065) return true;
    this.recentEffects.set(name, now);
    return false;
  }

  dash(): void {
    if (this.crowded('dash')) return;
    const p = jitter(0.055);
    const v = jitter(0.08);
    // Airy silk-launch whoosh + soft low impulse + faint luminous shimmer
    this.noise(0.14, 780 * p, 2400 * p, 1.35, 0.24 * v, 'bandpass', 0, true, true);
    this.tone(210 * p, 84 * p, 0.1, 'triangle', 0.2 * v);
    this.tone(540 * p, 320 * p, 0.08, 'sine', 0.075 * v, 0.012, true);
  }

  turn(): void {
    if (this.crowded('turn')) return;
    const p = jitter(0.04);
    const v = jitter(0.08);
    // Crystalline tendril whip-snap: taut silk crack + bright harmonic redirect flare
    this.noise(0.075, 2900 * p, 4200 * p, 2.8, 0.2 * v, 'bandpass', 0, false);
    this.noise(0.14, 1600 * p, 3100 * p, 1.9, 0.15 * v, 'bandpass', 0.012, true, true);
    this.tone(520 * p, 1180 * p, 0.11, 'triangle', 0.2 * v);
    this.tone(860 * p, 1520 * p, 0.2, 'sine', 0.17 * v, 0.016, true, -0.15);
    this.sfxBell(1720 * p, 0.26, 0.078 * v, 0.028, true, 0.18);
  }

  vestibuleBrake(): void {
    const p = jitter(0.045);
    const v = jitter(0.07);
    // Soft airy deceleration hush as VESP glides onto a doorway sill
    this.noise(0.24, 1480 * p, 340 * p, 1.2, 0.18 * v, 'bandpass', 0, true, true);
    this.tone(240 * p, 128 * p, 0.16, 'sine', 0.085 * v, 0.02, true);
  }

  tendrilGrip(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastGripTime < 70) return;
    this.lastGripTime = now;
    const p = jitter(0.08);
    const v = jitter(0.1);
    // Delicate organic silk/ceramic micro-tick when tendrils latch to stone
    this.tone(1120 * p, 680 * p, 0.026, 'sine', 0.055 * v);
    this.noise(0.018, 2600 * p, 1800 * p, 3.2, 0.04 * v, 'bandpass');
  }

  chargeRestore(): void {
    const p = jitter(0.04);
    const v = jitter(0.08);
    const scale = BIOME_PALETTES[this.currentBiome].musicScale;
    const f = scale[4 % scale.length] * 2 * p;
    this.tone(f * 0.75, f, 0.09, 'sine', 0.09 * v, 0, true);
    this.tone(f * 1.5, f * 1.49, 0.16, 'sine', 0.05 * v, 0.025, true);
  }

  /** Material-specific landing sound subtle to the active Vault biome */
  land(): void {
    if (this.crowded('land')) return;
    const p = jitter(0.08);
    const v = jitter(0.11);
    switch (this.currentBiome) {
      case 'gate':
        // Warm sandstone thud
        this.tone(142 * p, 58 * p, 0.078, 'triangle', 0.22 * v);
        this.noise(0.052, 420 * p, 210 * p, 1.3, 0.15 * v, 'bandpass', 0, false, true);
        break;
      case 'vermilion':
        // Hollow lacquer tap
        this.tone(295 * p, 172 * p, 0.064, 'triangle', 0.2 * v);
        this.tone(540 * p, 410 * p, 0.042, 'sine', 0.075 * v);
        this.noise(0.032, 680 * p, 380 * p, 2.2, 0.09 * v, 'bandpass');
        break;
      case 'jade':
        // Damp slate resonance
        this.tone(168 * p, 72 * p, 0.088, 'sine', 0.21 * v, 0, true);
        this.tone(620 * p, 590 * p, 0.07, 'sine', 0.045 * v, 0.008, true);
        this.noise(0.048, 520 * p, 280 * p, 1.5, 0.13 * v, 'bandpass', 0, true, true);
        break;
      case 'foundry':
        // Muted iron ring
        this.tone(228 * p, 185 * p, 0.11, 'triangle', 0.19 * v, 0, true);
        this.tone(632 * p, 610 * p, 0.12, 'sine', 0.065 * v, 0, true);
        this.noise(0.036, 980 * p, 460 * p, 1.8, 0.11 * v, 'bandpass');
        break;
      case 'archive':
        // Soft stone hush
        this.tone(126 * p, 52 * p, 0.07, 'sine', 0.17 * v);
        this.noise(0.056, 740 * p, 320 * p, 1.1, 0.11 * v, 'bandpass', 0, true, true);
        break;
      case 'observatory':
        // Crisp glass-brass clink
        this.tone(198 * p, 118 * p, 0.056, 'triangle', 0.15 * v);
        this.tone(1380 * p, 1320 * p, 0.12, 'sine', 0.068 * v, 0, true);
        this.tone(2120 * p, 2060 * p, 0.08, 'sine', 0.032 * v, 0.004, true);
        break;
      case 'fracture':
        // Dry obsidian crack
        this.tone(182 * p, 54 * p, 0.068, 'triangle', 0.2 * v);
        this.noise(0.034, 1880 * p, 720 * p, 2.4, 0.15 * v, 'bandpass');
        break;
      case 'vault':
        // Resonant ivory bell-stone
        this.tone(192 * p, 92 * p, 0.085, 'triangle', 0.18 * v, 0, true);
        this.sfxBell(784 * p, 0.22, 0.044 * v, 0.005, true);
        break;
    }
  }

  waystoneAwaken(): void {
    const pal = BIOME_PALETTES[this.currentBiome];
    const root = pal.musicRoot;
    // Unforgettable golden-pearl harmonic bloom + warm bell chime + airy choir swell
    this.noise(0.45, 920, 3200, 2.2, 0.14, 'bandpass', 0, true, true);
    this.sfxBell(root, 1.9, 0.22, 0.0, true, -0.1);
    this.sfxBell(root * 1.498, 1.85, 0.2, 0.09, true, 0.12);
    this.sfxBell(root * 2.0, 2.1, 0.19, 0.19, true, 0);
    this.sfxBell(root * 3.0, 1.75, 0.11, 0.31, true, 0.18);
    this.sfxFormantChord([root * 0.5, root, root * 1.498], 2.1, 0.22, 'mm', 'oo', 0.06);
  }

  memoryShard(): void {
    const pal = BIOME_PALETTES[this.currentBiome];
    const scale = pal.musicScale;
    const f1 = scale[2 % scale.length] * 2;
    const f2 = scale[5 % scale.length] * 2;
    // Haunting intimate music-box / glass-harp two-note swell
    this.tone(f1 * 2, f1 * 2, 0.04, 'triangle', 0.06, 0, false, -0.2);
    this.tone(f1, f1 * 1.002, 1.45, 'sine', 0.18, 0, true, -0.22, 0.03);
    this.tone(f1 * 2, f1 * 2.004, 1.0, 'sine', 0.075, 0.015, true, -0.18, 0.04);
    this.tone(f2, f2 * 1.002, 1.85, 'sine', 0.19, 0.26, true, 0.24, 0.05);
    this.tone(f2 * 2, f2 * 2.003, 1.25, 'sine', 0.08, 0.28, true, 0.26, 0.06);
    this.noise(0.55, 1600, 2800, 3.0, 0.06, 'bandpass', 0.08, true, true);
  }

  coin(): void {
    if (this.crowded('coin')) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastCoinTime < COIN_COMBO_WINDOW_MS) {
      this.coinPitch = Math.min(10, this.coinPitch + 1);
    } else {
      this.coinPitch = 0;
    }
    this.lastCoinTime = now;

    // Gentle cascading pentatonic chime harmonized to the active biome
    const scale = BIOME_PALETTES[this.currentBiome].musicScale;
    const deg = this.coinPitch % scale.length;
    const octaveBoost = Math.floor(this.coinPitch / scale.length);
    const base = scale[deg] * Math.pow(2, 1 + Math.min(1, octaveBoost)) * jitter(0.01);
    const next = scale[(deg + 2) % scale.length] * Math.pow(2, 1 + Math.min(1, octaveBoost));
    const v = jitter(0.06);

    this.sfxBell(base, 0.34, 0.15 * v, 0, true, -0.1);
    this.sfxBell(next, 0.32, 0.1 * v, 0.055, true, 0.14);
  }

  relic(): void {
    const p = jitter(0.01);
    const root = BIOME_PALETTES[this.currentBiome].musicRoot * 2 * p;
    this.memoryShard();
    [1, 1.25, 1.5].forEach((m, i) => {
      this.tone(root * m, root * m * 1.003, 0.85, 'sine', 0.085, 0.12 + i * 0.06, true, (i - 1) * 0.22, 0.04);
    });
  }

  core(): void {
    const root = BIOME_PALETTES[this.currentBiome].musicRoot;
    // Grand resonant temple chord + radiant choir halo
    this.tone(root * 0.5, root * 0.498, 2.0, 'triangle', 0.22, 0, true);
    this.sfxBell(root, 1.85, 0.22, 0.02, true, -0.2);
    this.sfxBell(root * 1.25, 1.65, 0.18, 0.09, true, 0.05);
    this.sfxBell(root * 1.5, 1.8, 0.2, 0.16, true, 0.2);
    this.sfxBell(root * 2.0, 2.1, 0.18, 0.25, true, 0);
    this.sfxFormantChord([root, root * 1.25, root * 1.5], 2.2, 0.26, 'oo', 'ah', 0.05);
    this.noise(0.5, 1400, 3400, 2.2, 0.11, 'bandpass', 0.04, true, true);
  }

  lantern(): void {
    const root = 349.23 * jitter(0.025);
    const v = jitter(0.06);
    this.noise(0.24, 640, 1950, 1.4, 0.12 * v, 'bandpass', 0, true, true);
    this.tone(root, root * 1.5, 0.34, 'sine', 0.18 * v, 0.01, true);
    this.sfxBell(root * 1.5, 0.72, 0.15 * v, 0.08, true);
  }

  key(): void {
    const p = jitter(0.02);
    this.sfxBell(659.25 * p, 0.3, 0.14, 0, true, -0.14);
    this.sfxBell(880 * p, 0.34, 0.15, 0.065, true, 0.02);
    this.sfxBell(1318.5 * p, 0.52, 0.17, 0.13, true, 0.16);
  }

  crumble(): void {
    const p = jitter(0.07);
    const v = jitter(0.08);
    // Dry stone fracture snap
    this.noise(0.16, 860 * p, 260 * p, 0.9, 0.28 * v, 'bandpass');
    this.tone(138 * p, 46 * p, 0.17, 'triangle', 0.21 * v);
    this.tone(240 * p, 82 * p, 0.08, 'sawtooth', 0.07 * v, 0.015);
    // Cascading falling stone pebbles
    for (let i = 0; i < 6; i++) {
      const delay = 0.045 + i * 0.038 + Math.random() * 0.024;
      const pitch = (1.15 - i * 0.1) * jitter(0.18);
      const pan = (Math.random() - 0.5) * 0.65;
      this.tone(620 * pitch, 240 * pitch, 0.036, 'triangle', (0.095 - i * 0.01) * v, delay, false, pan);
      this.noise(0.028, 1750 * pitch, 820 * pitch, 2.0, 0.08 * v, 'bandpass', delay, false, false, pan);
    }
  }

  wedgePing(): void {
    if (this.crowded('wedgePing')) return;
    const p = jitter(0.035);
    const v = jitter(0.08);
    this.tone(720 * p, 1080 * p, 0.11, 'sine', 0.2 * v, 0, true);
    this.sfxBell(1440 * p, 0.34, 0.092 * v, 0.01, true);
  }

  bounce(): void {
    const p = jitter(0.045);
    const v = jitter(0.08);
    // Elastic resonant jade cushion twang
    this.tone(215 * p, 590 * p, 0.18, 'sine', 0.24 * v, 0, true);
    this.tone(430 * p, 880 * p, 0.14, 'triangle', 0.13 * v, 0.015, true);
    this.sfxBell(690 * p, 0.3, 0.085 * v, 0.024, true);
  }

  arrow(): void {
    const p = jitter(0.05);
    const v = jitter(0.08);
    this.noise(0.12, 1300 * p, 3500 * p, 2.3, 0.2 * v, 'bandpass', 0, true, true);
    this.tone(430 * p, 920 * p, 0.12, 'triangle', 0.17 * v);
  }

  warp(): void {
    const p = jitter(0.025);
    const v = jitter(0.07);
    // Liquid spatial fold resonance
    this.tone(660 * p, 240 * p, 0.24, 'sine', 0.17 * v, 0, true, -0.2);
    this.tone(300 * p, 980 * p, 0.34, 'sine', 0.18 * v, 0.055, true, 0.2);
    this.sfxBell(980 * p, 0.62, 0.12 * v, 0.11, true);
    this.noise(0.32, 760 * p, 2800 * p, 3.0, 0.11 * v, 'bandpass', 0.01, true, true);
  }

  ripple(): void {
    const p = jitter(0.04);
    const v = jitter(0.07);
    this.noise(0.32, 420 * p, 1520 * p, 3.8, 0.095 * v, 'bandpass', 0, true, true);
    this.tone(380 * p, 610 * p, 0.26, 'sine', 0.062 * v, 0.02, true);
  }

  trapWarn(): void {
    const p = jitter(0.05);
    const v = jitter(0.08);
    this.tone(1180 * p, 960 * p, 0.038, 'triangle', 0.11 * v);
    this.noise(0.022, 3200 * p, 2400 * p, 4.0, 0.075 * v, 'bandpass');
  }

  trapFire(): void {
    const p = jitter(0.06);
    const v = jitter(0.08);
    this.noise(0.085, 2200 * p, 680 * p, 1.5, 0.23 * v, 'bandpass');
    this.tone(540 * p, 130 * p, 0.08, 'sawtooth', 0.11 * v);
    this.tone(1480 * p, 420 * p, 0.055, 'triangle', 0.1 * v);
  }

  laserFire(): void {
    if (this.crowded('laserFire')) return;
    const p = jitter(0.04);
    const v = jitter(0.08);
    this.tone(240 * p, 128 * p, 0.2, 'sawtooth', 0.11 * v);
    this.tone(480 * p, 260 * p, 0.18, 'triangle', 0.1 * v);
    this.noise(0.16, 1800 * p, 900 * p, 2.2, 0.095 * v, 'bandpass');
  }

  sentryFire(): void {
    const p = jitter(0.07);
    const v = jitter(0.08);
    this.tone(520 * p, 165 * p, 0.085, 'triangle', 0.19 * v);
    this.noise(0.045, 1300 * p, 700 * p, 2.0, 0.11 * v, 'bandpass');
  }

  wispWake(): void {
    const p = jitter(0.03);
    const v = jitter(0.07);
    this.tone(142 * p, 178 * p, 0.48, 'sine', 0.17 * v, 0, true);
    this.tone(214 * p, 264 * p, 0.5, 'triangle', 0.085 * v, 0.03, true);
    this.noise(0.38, 420 * p, 820 * p, 3.8, 0.075 * v, 'bandpass', 0.02, true, true);
  }

  death(): void {
    const p = jitter(0.04);
    // Fragile porcelain shatter + soft descending silk sigh
    this.tone(1280 * p, 420 * p, 0.085, 'triangle', 0.15, 0, true, -0.18);
    this.tone(1640 * p, 690 * p, 0.068, 'sine', 0.11, 0.025, true, 0.22);
    this.tone(940 * p, 320 * p, 0.09, 'sine', 0.1, 0.05, true, -0.05);
    this.tone(290 * p, 68 * p, 0.38, 'triangle', 0.18, 0.02, true);
    this.noise(0.36, 1400 * p, 220 * p, 0.95, 0.24, 'bandpass', 0.02, true, true);
  }

  respawn(): void {
    const p = jitter(0.03);
    const scale = BIOME_PALETTES[this.currentBiome].musicScale;
    this.tone(scale[0] * p, scale[2] * p, 0.26, 'sine', 0.13, 0, true);
    this.sfxBell(scale[2] * 2 * p, 0.36, 0.095, 0.05, true, -0.14);
    this.sfxBell(scale[4] * 2 * p, 0.44, 0.095, 0.12, true, 0.14);
    this.noise(0.24, 900 * p, 2600 * p, 2.6, 0.065, 'bandpass', 0.01, true, true);
  }

  unlockSfx(): void {
    const scale = BIOME_PALETTES[this.currentBiome].musicScale;
    // Luminous Mid-Air Turn awakening chord + rising glass-bell flourish
    scale.slice(0, 6).forEach((f, i) => {
      this.sfxBell(f * 2, 0.85, 0.12, i * 0.075, true, ((i % 3) - 1) * 0.24);
    });
    this.sfxFormantChord([scale[0], scale[2], scale[4]], 1.7, 0.2, 'mm', 'oo', 0.04);
  }

  regionDiscover(): void {
    const pal = BIOME_PALETTES[this.currentBiome];
    const root = pal.musicRoot;
    this.sfxBell(root * 0.5, 2.1, 0.15, 0, true, -0.18);
    this.sfxBell(root, 1.85, 0.13, 0.08, true, 0.06);
    this.sfxBell(root * 1.498, 1.75, 0.11, 0.16, true, 0.2);
    this.sfxFormantChord([root * 0.5, root], 1.9, 0.12, 'mm', 'oo', 0.08);
  }

  achievement(): void {
    const p = jitter(0.015);
    this.sfxBell(587.33 * p, 0.4, 0.14, 0, true, -0.16);
    this.sfxBell(784 * p, 0.46, 0.14, 0.08, true, 0.04);
    this.sfxBell(1174.66 * p, 0.65, 0.16, 0.16, true, 0.18);
  }

  menuMove(): void {
    const p = jitter(0.06);
    const v = jitter(0.1);
    this.tone(760 * p, 620 * p, 0.032, 'triangle', 0.065 * v);
    this.noise(0.016, 1600 * p, 1200 * p, 3.0, 0.036 * v, 'bandpass');
  }

  /** Distinct, gentle expressive voice timbres for SLIPVAULT's cast */
  playVoice(voice: VoiceId = 'vesp'): void {
    const v = jitter(0.09);
    switch (voice) {
      case 'orin': {
        // Warm woody reed (Drowsy Bell-Keeper)
        const f = 196 * jitter(0.05);
        this.tone(f, f * 0.94, 0.095, 'triangle', 0.1 * v, 0, true, -0.1, 0.014);
        this.noise(0.07, 560, 420, 2.8, 0.045 * v, 'bandpass', 0, false, true);
        break;
      }
      case 'pell': {
        // Crisp airy chirp-quill (Moth-Ink Archivist)
        const f = 330 * jitter(0.07);
        this.tone(f, f * 1.24, 0.058, 'sine', 0.09 * v, 0, true, 0.12, 0.008);
        this.noise(0.04, 2400, 3200, 2.6, 0.04 * v, 'bandpass', 0, false, true);
        break;
      }
      case 'taro': {
        // Deep bronze hearth hum (Ember-Tender)
        const f = 164 * jitter(0.045);
        this.tone(f, f * 0.98, 0.11, 'triangle', 0.115 * v, 0, true, -0.08, 0.016);
        this.tone(f * 1.5, f * 1.49, 0.09, 'sine', 0.055 * v, 0.008, true);
        break;
      }
      case 'mina': {
        // Bright silk chime (Seed Courier)
        const f = 415 * jitter(0.06);
        this.sfxBell(f * 1.25, 0.22, 0.068 * v, 0, true, 0.15);
        this.noise(0.036, 2200, 3400, 3.0, 0.03 * v, 'bandpass', 0, false, true);
        break;
      }
      case 'choir': {
        // Ethereal dual-formant chord whisper (The Pale Choir)
        const f = 261.63 * jitter(0.02);
        this.sfxFormantChord([f, f * 1.498], 0.34, 0.115 * v, 'mm', 'oo', 0);
        break;
      }
      case 'vesp': {
        // Soft porcelain breath (VESP)
        const f = 587.33 * jitter(0.05);
        this.tone(f, f * 1.03, 0.052, 'sine', 0.055 * v, 0, true, 0, 0.012);
        this.noise(0.065, 1900, 1200, 2.4, 0.042 * v, 'bandpass', 0, true, true);
        break;
      }
    }
  }

  talkBlip(speaker: string): void {
    const s = speaker.toUpperCase();
    if (s.includes('ORIN') || s.includes('KEEPER')) {
      this.playVoice('orin');
    } else if (s.includes('PELL') || s.includes('CARTO')) {
      this.playVoice('pell');
    } else if (s.includes('TARO') || s.includes('MECHANIC')) {
      this.playVoice('taro');
    } else if (s.includes('MINA') || s.includes('COURIER')) {
      this.playVoice('mina');
    } else if (s.includes('CHOIR') || s.includes('GUARDIAN')) {
      this.playVoice('choir');
    } else {
      this.playVoice('vesp');
    }
  }

  victory(): void {
    // Soaring warm resolved choral cadence as the final dust begins to fall
    const root = 130.81; // C3 luminous resolution
    this.tone(root, root * 0.996, 3.8, 'triangle', 0.19, 0, true, 0, 0.18);
    this.sfxBell(root * 2, 3.4, 0.17, 0.02, true, -0.15);
    this.noise(1.5, 420, 190, 0.9, 0.11, 'bandpass', 0, true, true);

    // Three-phase wordless choir swell: mm -> oo -> ah -> radiant stillness
    this.sfxFormantChord([130.81, 196.0, 261.63], 2.2, 0.24, 'mm', 'oo', 0.08);
    this.sfxFormantChord([164.81, 246.94, 329.63], 2.6, 0.25, 'oo', 'ah', 1.1);
    this.sfxFormantChord([130.81, 261.63, 329.63, 392.0], 3.8, 0.28, 'ah', 'oo', 2.2);

    // Delicate falling-dust glass-harp arpeggio
    const asc = [261.63, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99, 1046.5];
    asc.forEach((f, i) => {
      this.sfxBell(f, 2.0, 0.13, 0.26 + i * 0.16, true, ((i % 2 === 0 ? -1 : 1) * (0.12 + i * 0.05)));
    });
  }

  // ---------------------------------------------------------------------------
  // Compatibility Aliases
  // ---------------------------------------------------------------------------

  midAirDash(_sameDir?: boolean): void {
    this.turn();
  }

  tangerine(): void {
    this.relic();
  }

  talisman(): void {
    this.core();
  }

  placeTalisman(): void {
    this.core();
  }

  exorcism(): void {
    this.victory();
  }

  breakBlock(): void {
    this.crumble();
  }
}
