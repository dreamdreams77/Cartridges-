/**
 * Sound effects as data: a short list of tones and noise bursts each. The
 * engine turns them into oscillators, so there are no audio files to load and
 * the game works offline from a single page.
 */
export interface Tone {
  kind: 'tone';
  wave: 'square' | 'triangle' | 'sawtooth' | 'sine';
  /** Start and end frequency in Hz; a slide if they differ. */
  f0: number;
  f1: number;
  dur: number;
  gain: number;
  /** Seconds after the effect starts. */
  at?: number;
}

export interface Noise {
  kind: 'noise';
  dur: number;
  gain: number;
  /** Band limits in Hz. */
  lo: number;
  hi: number;
  at?: number;
}

export type Part = Tone | Noise;

const t = (wave: Tone['wave'], f0: number, f1: number, dur: number, gain: number, at = 0): Tone => ({ kind: 'tone', wave, f0, f1, dur, gain, at });
const n = (dur: number, gain: number, lo: number, hi: number, at = 0): Noise => ({ kind: 'noise', dur, gain, lo, hi, at });

/** A rising or falling run of notes, for pickups and fanfares. */
const run = (freqs: number[], step: number, dur: number, gain: number, wave: Tone['wave'] = 'square'): Tone[] =>
  freqs.map((f, i) => t(wave, f, f, dur, gain, i * step));

export const SFX = {
  // interface
  move: [t('square', 520, 520, 0.04, 0.12)],
  confirm: [t('square', 660, 660, 0.05, 0.14), t('square', 990, 990, 0.07, 0.14, 0.05)],
  cancel: [t('square', 440, 330, 0.09, 0.14)],
  blip: [t('square', 880, 880, 0.02, 0.05)],
  error: [t('square', 180, 150, 0.14, 0.16)],
  // combat
  swing1: [n(0.08, 0.16, 1200, 6000), t('square', 700, 320, 0.07, 0.07)],
  swing2: [n(0.08, 0.16, 1400, 6500), t('square', 800, 380, 0.07, 0.07)],
  swing3: [n(0.14, 0.2, 900, 7000), t('sawtooth', 500, 160, 0.16, 0.1), t('square', 1000, 500, 0.1, 0.07)],
  shoot: [t('square', 1400, 500, 0.09, 0.1), t('triangle', 700, 350, 0.1, 0.1)],
  hit: [n(0.06, 0.28, 300, 4000), t('square', 240, 90, 0.09, 0.16)],
  crit: [n(0.08, 0.3, 500, 6000), t('square', 420, 100, 0.12, 0.18), t('square', 1200, 1200, 0.05, 0.1, 0.02)],
  blocked: [t('square', 2200, 1800, 0.04, 0.12), n(0.03, 0.12, 3000, 9000)],
  hurt: [n(0.12, 0.3, 120, 1800), t('sawtooth', 220, 70, 0.22, 0.2)],
  parry: [t('triangle', 1760, 1760, 0.18, 0.2), t('triangle', 2637, 2637, 0.22, 0.14, 0.03), n(0.04, 0.2, 4000, 10000)],
  dodge: [n(0.16, 0.14, 600, 3000), t('sine', 500, 900, 0.12, 0.06)],
  special: [t('sawtooth', 110, 880, 0.5, 0.14), n(0.5, 0.14, 300, 8000), ...run([523, 659, 784, 1047], 0.09, 0.2, 0.09)],
  combo: [...run([784, 988, 1319], 0.045, 0.1, 0.12)],
  kill: [n(0.18, 0.22, 200, 3500), t('square', 400, 60, 0.22, 0.12)],
  telegraph: [t('square', 980, 980, 0.05, 0.08), t('square', 1240, 1240, 0.05, 0.08, 0.07)],
  swap: [t('triangle', 440, 880, 0.1, 0.14)],
  chip: [t('square', 300, 1200, 0.18, 0.12), t('square', 1200, 1200, 0.08, 0.1, 0.18)],
  secondSave: [...run([392, 523, 659, 784, 1047], 0.07, 0.14, 0.12, 'triangle')],
  heroDown: [t('sawtooth', 300, 60, 0.6, 0.18)],
  gameOver: [t('triangle', 392, 392, 0.3, 0.16), t('triangle', 330, 330, 0.3, 0.16, 0.3), t('triangle', 262, 262, 0.3, 0.16, 0.6), t('triangle', 196, 196, 0.8, 0.18, 0.9)],
  bossPhase: [t('sawtooth', 70, 45, 0.8, 0.22), n(0.8, 0.18, 80, 900), t('square', 220, 110, 0.5, 0.08, 0.1)],
  bossDefeated: [...run([392, 494, 587, 784, 988, 1175, 1568], 0.12, 0.3, 0.12, 'triangle'), n(0.6, 0.12, 200, 5000)],
  levelUp: [...run([523, 659, 784, 1047, 1319, 1568], 0.07, 0.16, 0.13)],
  // world
  pickup: [...run([988, 1319], 0.05, 0.1, 0.12)],
  heal: [...run([523, 659, 784], 0.06, 0.12, 0.1, 'triangle')],
  item: [...run([659, 784, 988, 1319], 0.07, 0.12, 0.12)],
  chest: [t('square', 220, 330, 0.1, 0.1), ...run([523, 659, 784, 1047], 0.08, 0.15, 0.12, 'triangle')],
  unlock: [n(0.05, 0.2, 2000, 8000), t('square', 330, 330, 0.06, 0.12, 0.04), n(0.05, 0.2, 2000, 8000, 0.14), t('triangle', 196, 98, 0.5, 0.2, 0.2)],
  save: [...run([659, 988, 1319], 0.1, 0.25, 0.1, 'sine')],
  door: [t('sawtooth', 90, 60, 0.4, 0.14), n(0.4, 0.08, 100, 700)],
  quest: [...run([523, 659, 784, 1047, 784, 1047], 0.08, 0.14, 0.11)],
  step: [n(0.03, 0.05, 200, 900)],
  fountain: [...run([784, 988, 1175, 1568, 1975], 0.08, 0.3, 0.07, 'sine')],
  join: [...run([392, 523, 659, 784], 0.1, 0.22, 0.11, 'triangle')],
} satisfies Record<string, Part[]>;

export type SfxName = keyof typeof SFX;
