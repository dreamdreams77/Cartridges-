import type { KV } from '../save/store';

/**
 * Player options. Plain data with a loader that never trusts what it reads:
 * anything missing, the wrong type or out of range falls back to a default.
 */
export interface Settings {
  /** 0 to 1. */
  music: number;
  /** 0 to 1. */
  sfx: number;
  /** Dialogue text speed. */
  textSpeed: 'slow' | 'normal' | 'fast';
  /** No screen shake and no full-screen flashes. */
  calm: boolean;
  /** Draw a subtle scanline pass over the picture. */
  scanlines: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  music: 0.6,
  sfx: 0.8,
  textSpeed: 'normal',
  calm: false,
  scanlines: false,
};

export const TEXT_SPEED: Record<Settings['textSpeed'], number> = { slow: 0.3, normal: 0.5, fast: 1.2 };

const KEY = 'cz.settings';

const clamp01 = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);

export function sanitize(raw: unknown): Settings {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const ts = o['textSpeed'];
  return {
    music: clamp01(o['music'], DEFAULT_SETTINGS.music),
    sfx: clamp01(o['sfx'], DEFAULT_SETTINGS.sfx),
    textSpeed: ts === 'slow' || ts === 'fast' || ts === 'normal' ? ts : DEFAULT_SETTINGS.textSpeed,
    calm: typeof o['calm'] === 'boolean' ? o['calm'] : DEFAULT_SETTINGS.calm,
    scanlines: typeof o['scanlines'] === 'boolean' ? o['scanlines'] : DEFAULT_SETTINGS.scanlines,
  };
}

export function loadSettings(kv: KV | undefined): Settings {
  if (!kv) return { ...DEFAULT_SETTINGS };
  try {
    const text = kv.getItem(KEY);
    return text ? sanitize(JSON.parse(text)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(kv: KV | undefined, s: Settings): void {
  try {
    kv?.setItem(KEY, JSON.stringify(s));
  } catch {
    // Options are a convenience; losing them is fine.
  }
}
