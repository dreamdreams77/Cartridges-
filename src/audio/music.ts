/**
 * Music as data. Every track is a few looping patterns in a tiny notation,
 * played by the synth in engine.ts. Nothing here touches the browser, so the
 * notation and the tracks themselves are tested.
 *
 * Notation: whitespace separated steps, each an eighth note.
 *   C4  F#3  Bb2   a note (octave number, # or b allowed)
 *   .              a rest
 *   -              hold the previous note one more step
 * Drum voices use  k (kick)  s (snare)  h (hat)  and  .
 */

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Frequency in Hz, or null if the token is not a note. A4 is 440. */
export function noteFreq(name: string): number | null {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  const letter = m[1] as string;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const octave = Number(m[3]);
  const midi = 12 * (octave + 1) + (SEMI[letter] as number) + acc;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface Step {
  /** Position in the pattern, in steps. */
  at: number;
  /** Length in steps (holds extend it). */
  len: number;
  freq: number;
}

export function parsePattern(src: string): { steps: Step[]; length: number } {
  const tokens = src.trim().split(/\s+/).filter(Boolean);
  const steps: Step[] = [];
  let last: Step | null = null;
  tokens.forEach((tok, i) => {
    if (tok === '.') {
      last = null;
    } else if (tok === '-') {
      if (last) last.len++;
    } else {
      const f = noteFreq(tok);
      if (f === null) throw new Error(`Bad note "${tok}" at step ${i}`);
      last = { at: i, len: 1, freq: f };
      steps.push(last);
    }
  });
  return { steps, length: tokens.length };
}

export type Wave = 'square' | 'pulse' | 'triangle' | 'sawtooth';

export interface VoiceDef {
  wave: Wave;
  gain: number;
  /** Pulse width for 'pulse', 0 to 1. */
  duty?: number;
  /** Whole loop, bars joined by spaces. */
  pattern: string;
  /** Envelope: seconds to fade out after the note ends. */
  release?: number;
}

export interface DrumDef {
  gain: number;
  pattern: string;
}

export interface TrackDef {
  id: string;
  /** Beats per minute, counted in quarter notes. Steps are eighths. */
  bpm: number;
  voices: VoiceDef[];
  drums?: DrumDef;
  /** Echo amount for roomy tracks, 0 to 1. */
  echo?: number;
}

const bars = (...b: string[]): string => b.join(' ');

// ---------------------------------------------------------------------------
// Chords are written bar by bar (8 steps) so the harmony is easy to read.

const TITLE: TrackDef = {
  id: 'title',
  bpm: 84,
  echo: 0.35,
  voices: [
    {
      wave: 'triangle',
      gain: 0.3,
      pattern: bars(
        'A2 . A2 . E2 . A2 .',
        'F2 . F2 . C3 . F2 .',
        'C3 . C3 . G2 . C3 .',
        'G2 . G2 . D3 . G2 .',
        'A2 . A2 . E2 . A2 .',
        'F2 . F2 . C3 . F2 .',
        'G2 . G2 . D3 . G2 .',
        'E2 . E2 . B2 . E2 .',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.25,
      gain: 0.07,
      pattern: bars(
        'A3 C4 E4 A4 E4 C4 E4 C4',
        'F3 A3 C4 F4 C4 A3 C4 A3',
        'C4 E4 G4 C5 G4 E4 G4 E4',
        'B3 D4 G4 B4 G4 D4 G4 D4',
        'A3 C4 E4 A4 E4 C4 E4 C4',
        'F3 A3 C4 F4 C4 A3 C4 A3',
        'B3 D4 G4 B4 G4 D4 G4 D4',
        'G#3 B3 E4 G#4 E4 B3 E4 B3',
      ),
    },
    {
      wave: 'square',
      gain: 0.1,
      release: 0.25,
      pattern: bars(
        'A4 - C5 - E5 - - -',
        'F5 - E5 - C5 - - -',
        'G4 - C5 - E5 - G5 -',
        'F5 - D5 - B4 - - -',
        'A4 - C5 - E5 - A5 -',
        'A5 - G5 - F5 - C5 -',
        'D5 - B4 - D5 - G5 -',
        'G#4 - B4 - E5 - - -',
      ),
    },
  ],
};

const TOWN: TrackDef = {
  id: 'town',
  bpm: 104,
  voices: [
    {
      wave: 'triangle',
      gain: 0.3,
      pattern: bars(
        'C3 . G2 . C3 . G2 .',
        'A2 . E3 . A2 . E3 .',
        'F2 . C3 . F2 . C3 .',
        'G2 . D3 . G2 . B2 .',
        'C3 . G2 . C3 . G2 .',
        'A2 . E3 . A2 . E3 .',
        'F2 . C3 . D3 . F2 .',
        'G2 . . . G2 B2 D3 .',
      ),
    },
    {
      wave: 'square',
      gain: 0.09,
      release: 0.12,
      pattern: bars(
        'E5 . G5 . E5 D5 C5 .',
        'C5 . E5 . A4 . C5 .',
        'A4 . C5 . F5 . E5 .',
        'D5 . B4 . D5 . . .',
        'E5 . G5 . C6 . B5 .',
        'A5 . E5 . C5 . A4 .',
        'F5 . A5 . G5 . F5 E5',
        'D5 . . . . . . .',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.125,
      gain: 0.05,
      pattern: bars(
        '. G4 . G4 . G4 . G4',
        '. E4 . E4 . E4 . E4',
        '. A4 . A4 . A4 . A4',
        '. B4 . B4 . B4 . B4',
        '. G4 . G4 . G4 . G4',
        '. E4 . E4 . E4 . E4',
        '. A4 . A4 . A4 . A4',
        '. B4 . B4 . B4 . B4',
      ),
    },
  ],
};

const FOREST: TrackDef = {
  id: 'forest',
  bpm: 92,
  echo: 0.22,
  voices: [
    {
      wave: 'triangle',
      gain: 0.3,
      pattern: bars(
        'D2 . . . A2 . . .',
        'Bb1 . . . F2 . . .',
        'C2 . . . G2 . . .',
        'A1 . . . E2 . . .',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.25,
      gain: 0.06,
      pattern: bars(
        'D4 F4 A4 F4 D4 F4 A4 C5',
        'Bb3 D4 F4 D4 Bb3 D4 F4 A4',
        'C4 E4 G4 E4 C4 E4 G4 Bb4',
        'A3 C4 E4 C4 A3 C4 E4 A4',
      ),
    },
    {
      wave: 'square',
      gain: 0.08,
      release: 0.3,
      pattern: bars(
        'A4 - - - F4 - D5 -',
        'D5 - - C5 Bb4 - - -',
        'E5 - - - G5 - E5 -',
        'C5 - - - A4 - . .',
      ),
    },
  ],
};

const LIBRARY: TrackDef = {
  id: 'library',
  bpm: 72,
  echo: 0.5,
  voices: [
    {
      wave: 'triangle',
      gain: 0.28,
      pattern: bars(
        'E2 - - - - - B2 -',
        'C2 - - - - - G2 -',
        'A1 - - - - - E2 -',
        'B1 - - - F#2 - B2 -',
      ),
    },
    {
      wave: 'triangle',
      gain: 0.12,
      release: 0.6,
      pattern: bars(
        'B4 . . G5 . . F#5 .',
        'E5 . . . G5 . . .',
        'C5 . E5 . . A4 . .',
        'D#5 . F#5 . . B4 . .',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.125,
      gain: 0.04,
      pattern: bars(
        'E4 G4 B4 G4 E4 G4 B4 G4',
        'E4 G4 C5 G4 E4 G4 C5 G4',
        'E4 A4 C5 A4 E4 A4 C5 A4',
        'D#4 F#4 B4 F#4 D#4 F#4 B4 F#4',
      ),
    },
  ],
};

const STAG: TrackDef = {
  id: 'stag',
  bpm: 140,
  echo: 0.15,
  voices: [
    {
      wave: 'sawtooth',
      gain: 0.14,
      release: 0.05,
      pattern: bars(
        'D2 D2 D3 D2 D2 D3 D2 C3',
        'Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 A2',
        'C2 C2 C3 C2 C2 C3 C2 Bb2',
        'A1 A1 A2 A1 A1 A2 A1 G2',
      ),
    },
    {
      wave: 'square',
      gain: 0.09,
      release: 0.08,
      pattern: bars(
        'D5 . F5 . A5 . G5 F5',
        'D5 . F5 . Bb5 . A5 F5',
        'E5 . G5 . C6 . Bb5 G5',
        'E5 . A5 . C6 . E6 -',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.25,
      gain: 0.05,
      pattern: bars(
        'A3 D4 F4 A3 D4 F4 A3 D4',
        'Bb3 D4 F4 Bb3 D4 F4 Bb3 D4',
        'C4 E4 G4 C4 E4 G4 C4 E4',
        'A3 C4 E4 A3 C4 E4 A3 C4',
      ),
    },
  ],
  drums: {
    gain: 0.3,
    pattern: bars('k . h . s . h .', 'k . h k s . h .', 'k . h . s . h k', 'k h k h s . s s'),
  },
};

const ENDING: TrackDef = {
  id: 'ending',
  bpm: 76,
  echo: 0.45,
  voices: [
    {
      wave: 'triangle',
      gain: 0.28,
      pattern: bars(
        'C3 . G2 . E3 . G2 .',
        'A2 . E3 . C3 . E3 .',
        'F2 . C3 . A2 . C3 .',
        'G2 . D3 . B2 . D3 .',
      ),
    },
    {
      wave: 'square',
      gain: 0.08,
      release: 0.5,
      pattern: bars(
        'E5 - - - G5 - - -',
        'A5 - - - E5 - - -',
        'C5 - A4 - C5 - F5 -',
        'D5 - - - B4 - G4 -',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.25,
      gain: 0.05,
      pattern: bars(
        'C4 E4 G4 C5 G4 E4 G4 E4',
        'C4 E4 A4 C5 A4 E4 A4 E4',
        'C4 F4 A4 C5 A4 F4 A4 F4',
        'B3 D4 G4 B4 G4 D4 G4 D4',
      ),
    },
  ],
};

const DEVROOM: TrackDef = {
  id: 'devroom',
  bpm: 78,
  echo: 0.3,
  voices: [
    {
      wave: 'triangle',
      gain: 0.28,
      pattern: bars(
        'F2 . . C3 . . A2 .',
        'D2 . . A2 . . F2 .',
        'Bb1 . . F2 . . D2 .',
        'C2 . . G2 . . E2 .',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.25,
      gain: 0.07,
      release: 0.2,
      pattern: bars(
        'A4 . C5 . F5 . E5 .',
        'F4 . A4 . D5 . C5 .',
        'D5 . F5 . Bb4 . D5 .',
        'E5 . G5 . C5 . . .',
      ),
    },
  ],
  drums: { gain: 0.16, pattern: bars('k . h . s . h .', 'k . h . s . h h') },
};

const STUDIO: TrackDef = {
  id: 'studio',
  bpm: 60,
  echo: 0.6,
  voices: [
    { wave: 'triangle', gain: 0.22, pattern: bars('E2 - - - - - - -', 'E2 - - - - - - -', 'C2 - - - - - - -', 'B1 - - - - - - -') },
    { wave: 'triangle', gain: 0.08, release: 0.8, pattern: bars('. . . . . . B5 .', '. . . . . . . .', '. . G5 . . . . .', '. . . . . F#5 . .') },
  ],
};

/** "Deck the Halls", an old Welsh tune that belongs to everybody. */
const CAROL: TrackDef = {
  id: 'carol',
  bpm: 126,
  echo: 0.25,
  voices: [
    {
      wave: 'square',
      gain: 0.085,
      release: 0.18,
      pattern: bars(
        'G5 - - F5 E5 - D5 -',
        'C5 - D5 - E5 - C5 -',
        'D5 E5 F5 D5 E5 - - D5',
        'C5 - B4 - C5 - - .',
        'G5 - - F5 E5 - D5 -',
        'C5 - D5 - E5 - C5 -',
        'D5 E5 F5 D5 E5 - - D5',
        'C5 - B4 - C5 - - .',
        'D5 - - E5 F5 - D5 -',
        'E5 - - F5 G5 - D5 -',
        'E5 F#5 G5 - A5 B5 C6 -',
        'B5 - A5 - G5 - - .',
        'G5 - - F5 E5 - D5 -',
        'C5 - D5 - E5 - C5 -',
        'A5 A5 A5 A5 G5 - - F5',
        'E5 - D5 - C5 - - .',
      ),
    },
    {
      wave: 'triangle',
      gain: 0.28,
      pattern: bars(
        'C3 . G2 . C3 . G2 .',
        'A2 . G2 . C3 . E3 .',
        'G2 . B2 . C3 . A2 .',
        'G2 . G2 . C3 . G2 .',
        'C3 . G2 . C3 . G2 .',
        'A2 . G2 . C3 . E3 .',
        'G2 . B2 . C3 . A2 .',
        'G2 . G2 . C3 . . .',
        'G2 . D3 . G2 . B2 .',
        'C3 . G2 . B2 . G2 .',
        'C3 . B2 . D3 . E3 .',
        'D3 . D2 . G2 . B2 .',
        'C3 . G2 . C3 . G2 .',
        'A2 . G2 . C3 . E3 .',
        'F2 . A2 . C3 . D3 .',
        'G2 . G2 . C3 . . .',
      ),
    },
    {
      wave: 'pulse',
      duty: 0.25,
      gain: 0.045,
      release: 0.15,
      pattern: bars(
        '. C4 E4 G4 . C4 E4 G4',
        '. C4 E4 A4 . C4 E4 G4',
        '. B3 D4 G4 . C4 E4 G4',
        '. B3 D4 G4 . C4 E4 G4',
        '. C4 E4 G4 . C4 E4 G4',
        '. C4 E4 A4 . C4 E4 G4',
        '. B3 D4 G4 . C4 E4 G4',
        '. B3 D4 G4 . C4 E4 G4',
        '. B3 D4 G4 . B3 F4 G4',
        '. C4 E4 G4 . B3 D4 G4',
        '. C4 E4 G4 . D4 F#4 A4',
        '. D4 F#4 A4 . B3 D4 G4',
        '. C4 E4 G4 . C4 E4 G4',
        '. C4 E4 A4 . C4 E4 G4',
        '. C4 F4 A4 . C4 E4 G4',
        '. B3 D4 G4 . C4 E4 G4',
      ),
    },
  ],
  drums: { gain: 0.12, pattern: bars('k h h h s h h h', 'k h h h s h h h') },
};

export const TRACKS: Readonly<Record<string, TrackDef>> = {
  title: TITLE,
  town: TOWN,
  forest: FOREST,
  library: LIBRARY,
  stag: STAG,
  ending: ENDING,
  devroom: DEVROOM,
  studio: STUDIO,
  carol: CAROL,
};

export type TrackId = keyof typeof TRACKS;

/** Which music a map plays. Maps without an entry stay silent. */
export const MAP_MUSIC: Readonly<Record<string, TrackId>> = {
  studio_office: 'studio',
  continue_town: 'town',
  mabels_house: 'town',
  pips_house: 'town',
  guild_hall: 'studio', // until the tree is switched on, see `after` on the map
  forest_edge: 'forest',
  forest_deep: 'forest',
  rootbound_library: 'library',
  library_annex: 'library',
  stag_hollow: 'forest',
  developers_room: 'devroom',
};
