import { describe, expect, it } from 'vitest';
import { MAP_MUSIC, TRACKS, noteFreq, parsePattern } from '../src/audio/music';
import { WORLD_CONTENT } from '../src/content';
import { DEFAULT_SETTINGS, loadSettings, sanitize, saveSettings } from '../src/core/settings';
import { MemoryKV } from '../src/save/store';

describe('music notation', () => {
  it('turns note names into frequencies, with A4 at 440', () => {
    expect(noteFreq('A4')).toBeCloseTo(440, 5);
    expect(noteFreq('A5')).toBeCloseTo(880, 5);
    expect(noteFreq('C4')).toBeCloseTo(261.63, 1);
    expect(noteFreq('Bb3')).toBeCloseTo(noteFreq('A#3') as number, 5);
    expect(noteFreq('H4')).toBeNull();
    expect(noteFreq('.')).toBeNull();
  });

  it('parses rests, holds and notes into timed steps', () => {
    const p = parsePattern('A4 - . C5 - -');
    expect(p.length).toBe(6);
    expect(p.steps).toEqual([
      { at: 0, len: 2, freq: noteFreq('A4') },
      { at: 3, len: 3, freq: noteFreq('C5') },
    ]);
  });

  it('rejects a typo loudly instead of playing silence', () => {
    expect(() => parsePattern('A4 X9')).toThrow(/Bad note/);
  });
});

describe('the tracks', () => {
  for (const t of Object.values(TRACKS)) {
    it(`${t.id}: every pattern parses, loops in whole bars, and nothing is loud enough to clip`, () => {
      let total = 0;
      for (const v of t.voices) {
        const p = parsePattern(v.pattern);
        expect(p.length % 8, `${t.id} voice length ${p.length}`).toBe(0);
        expect(p.steps.length).toBeGreaterThan(0);
        total += v.gain;
      }
      if (t.drums) {
        const d = t.drums.pattern.trim().split(/\s+/);
        expect(d.length % 8).toBe(0);
        expect(d.every((x) => ['k', 's', 'h', '.'].includes(x))).toBe(true);
        total += t.drums.gain;
      }
      expect(total).toBeLessThan(1);
    });
  }

  it('every map that plays music names a track that exists, and every map in the game is accounted for', () => {
    for (const track of Object.values(MAP_MUSIC)) expect(TRACKS[track]).toBeDefined();
    for (const id of Object.keys(WORLD_CONTENT.maps)) expect(MAP_MUSIC[id], `no music chosen for ${id}`).toBeDefined();
  });
});

describe('settings', () => {
  it('uses defaults when nothing is stored', () => {
    expect(loadSettings(new MemoryKV())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });

  it('survives a round trip', () => {
    const kv = new MemoryKV();
    saveSettings(kv, { ...DEFAULT_SETTINGS, music: 0.2, textSpeed: 'fast', calm: true });
    const back = loadSettings(kv);
    expect(back.music).toBe(0.2);
    expect(back.textSpeed).toBe('fast');
    expect(back.calm).toBe(true);
  });

  it('never trusts what it reads: junk, wrong types and out-of-range values fall back or clamp', () => {
    const s = sanitize({ music: 9, sfx: 'loud', textSpeed: 'warp', calm: 'yes', scanlines: null, extra: 1 });
    expect(s.music).toBe(1);
    expect(s.sfx).toBe(DEFAULT_SETTINGS.sfx);
    expect(s.textSpeed).toBe('normal');
    expect(s.calm).toBe(false);
    expect(s.display).toBe('clean');
    const kv = new MemoryKV();
    kv.setItem('cz.settings', '{not json');
    expect(loadSettings(kv)).toEqual(DEFAULT_SETTINGS);
  });

  it('reads the display mode, and upgrades the older scanlines on/off option', () => {
    expect(sanitize({ display: 'crt' }).display).toBe('crt');
    expect(sanitize({ display: 'plasma' }).display).toBe('clean');
    expect(sanitize({ scanlines: true }).display).toBe('scanlines');
    expect(sanitize({ scanlines: false }).display).toBe('clean');
    expect(sanitize({ scanlines: true, display: 'crt' }).display).toBe('crt');
  });
});
