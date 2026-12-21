import type { Dir } from '../core/types';
import type { PartySave } from '../combat/party';

/**
 * Saves. Browsers can lose localStorage (private mode, storage pressure,
 * Safari's seven day rule), so this is built to be boring and safe:
 *
 *  - a versioned envelope with a checksum, so damage is detected, not loaded
 *  - writes go to a temporary key, are read back and verified, and only then
 *    replace the real save; the previous save is kept as a backup
 *  - loading falls back to the backup (or an unfinished write) automatically
 *  - plain text export and import, so a save can live outside the browser
 *
 * No DOM here: it takes anything that looks like Storage, so tests use a Map.
 */

export const SAVE_VERSION = 2;
export const SLOT_COUNT = 3;

export interface WorldSave {
  map: string;
  x: number;
  y: number;
  facing: Dir;
  flags: string[];
  rng: number;
  /** Added in save version 2. Older saves simply start with a fresh party. */
  counters?: Record<string, number>;
  party?: PartySave;
  checkpoint?: { map: string; spawn: string };
}

export interface SaveData {
  version: number;
  /** Unix ms. */
  savedAt: number;
  /** Simulation steps spent playing (60 per second). */
  playTicks: number;
  world: WorldSave;
}

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryKV implements KV {
  readonly map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

/** FNV-1a, 32 bit. Not security, just a way to notice a truncated or edited save. */
export function checksum(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

interface Envelope {
  cz: 1;
  sum: string;
  body: string;
}

export function encode(data: SaveData): string {
  const body = JSON.stringify(data);
  const env: Envelope = { cz: 1, sum: checksum(body), body };
  return JSON.stringify(env);
}

export type DecodeResult = { ok: true; data: SaveData } | { ok: false; reason: 'unreadable' | 'checksum' | 'newer' | 'invalid' };

const DIRS: readonly string[] = ['up', 'down', 'left', 'right'];

/** Old saves are upgraded one version at a time. Add a step here whenever SAVE_VERSION goes up. */
const MIGRATIONS: Record<number, (d: Record<string, unknown>) => Record<string, unknown>> = {
  // 1 -> 2: the world gained a party, counters and a checkpoint. All optional, so nothing to rewrite.
  1: (d) => d,
};

function validate(d: unknown): d is SaveData {
  if (!d || typeof d !== 'object') return false;
  const s = d as SaveData;
  const w = s.world;
  return (
    typeof s.version === 'number' &&
    typeof s.savedAt === 'number' &&
    Number.isFinite(s.playTicks) &&
    !!w &&
    typeof w.map === 'string' &&
    Number.isFinite(w.x) &&
    Number.isFinite(w.y) &&
    DIRS.includes(w.facing) &&
    Array.isArray(w.flags) &&
    w.flags.every((f) => typeof f === 'string') &&
    Number.isFinite(w.rng)
  );
}

export function decode(text: string | null): DecodeResult {
  if (!text) return { ok: false, reason: 'unreadable' };
  let env: Envelope;
  try {
    env = JSON.parse(text) as Envelope;
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (!env || env.cz !== 1 || typeof env.body !== 'string' || typeof env.sum !== 'string') return { ok: false, reason: 'unreadable' };
  if (checksum(env.body) !== env.sum) return { ok: false, reason: 'checksum' };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(env.body) as Record<string, unknown>;
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  let v = typeof raw.version === 'number' ? raw.version : 0;
  if (v > SAVE_VERSION) return { ok: false, reason: 'newer' };
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) return { ok: false, reason: 'invalid' };
    raw = step(raw);
    v++;
    raw.version = v;
  }
  return validate(raw) ? { ok: true, data: raw } : { ok: false, reason: 'invalid' };
}

export type ReadResult =
  | { kind: 'empty' }
  | { kind: 'ok'; data: SaveData; recovered: boolean }
  | { kind: 'corrupt'; reason: string };

export type WriteResult = { ok: true } | { ok: false; error: string };

export interface SlotInfo {
  slot: number;
  result: ReadResult;
}

export class SaveStore {
  constructor(
    private readonly kv: KV,
    private readonly prefix = 'cz.save',
    /** False when the browser would not give us storage and we are using memory. */
    readonly persistent = true,
  ) {}

  private key(slot: number, kind: '' | '.bak' | '.tmp'): string {
    return `${this.prefix}.${slot}${kind}`;
  }

  private checkSlot(slot: number): void {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) throw new RangeError(`No save slot ${slot}`);
  }

  private tryGet(key: string): string | null {
    try {
      return this.kv.getItem(key);
    } catch {
      return null;
    }
  }

  write(slot: number, data: SaveData): WriteResult {
    this.checkSlot(slot);
    const text = encode(data);
    try {
      this.kv.setItem(this.key(slot, '.tmp'), text);
      // Read it back: if storage silently dropped or truncated it, stop before touching the real save.
      if (!decode(this.kv.getItem(this.key(slot, '.tmp'))).ok) {
        this.kv.removeItem(this.key(slot, '.tmp'));
        return { ok: false, error: 'The browser did not store the save correctly.' };
      }
      const current = this.kv.getItem(this.key(slot, ''));
      if (current && decode(current).ok) this.kv.setItem(this.key(slot, '.bak'), current);
      this.kv.setItem(this.key(slot, ''), text);
      this.kv.removeItem(this.key(slot, '.tmp'));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Saving failed.' };
    }
  }

  read(slot: number): ReadResult {
    this.checkSlot(slot);
    const main = this.tryGet(this.key(slot, ''));
    const tmp = this.tryGet(this.key(slot, '.tmp'));
    const bak = this.tryGet(this.key(slot, '.bak'));
    if (main === null && tmp === null && bak === null) return { kind: 'empty' };
    const m = decode(main);
    if (m.ok) return { kind: 'ok', data: m.data, recovered: false };
    // The main save is missing or damaged. An unfinished write is newer than the backup.
    for (const candidate of [tmp, bak]) {
      const d = decode(candidate);
      if (d.ok) return { kind: 'ok', data: d.data, recovered: true };
    }
    return { kind: 'corrupt', reason: m.reason };
  }

  list(): SlotInfo[] {
    return Array.from({ length: SLOT_COUNT }, (_, slot) => ({ slot, result: this.read(slot) }));
  }

  delete(slot: number): void {
    this.checkSlot(slot);
    for (const k of ['', '.bak', '.tmp'] as const) {
      try {
        this.kv.removeItem(this.key(slot, k));
      } catch {
        // nothing sensible to do
      }
    }
  }

  /** The save as text the player can keep in a file. */
  exportSlot(slot: number): string | null {
    const r = this.read(slot);
    return r.kind === 'ok' ? encode(r.data) : null;
  }

  importText(slot: number, text: string): WriteResult {
    this.checkSlot(slot);
    const d = decode(text.trim());
    if (!d.ok) {
      const why = { unreadable: 'That does not look like a Cartridge Zero save.', checksum: 'That save file is damaged.', newer: 'That save is from a newer version of the game.', invalid: 'That save is incomplete.' }[d.reason];
      return { ok: false, error: why };
    }
    return this.write(slot, d.data);
  }
}

/** "1h 05m" style play time. */
export function formatPlayTime(ticks: number): string {
  const total = Math.floor(ticks / 60);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}
