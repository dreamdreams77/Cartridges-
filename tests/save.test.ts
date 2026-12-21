import { describe, expect, it } from 'vitest';
import { MemoryKV, SaveStore, SAVE_VERSION, checksum, decode, encode, formatPlayTime, type KV, type SaveData } from '../src/save/store';

const sample = (over: Partial<SaveData> = {}): SaveData => ({
  version: SAVE_VERSION,
  savedAt: 1_700_000_000_000,
  playTicks: 3600,
  world: { map: 'continue_town', x: 240, y: 200, facing: 'up', flags: ['met_pip'], rng: 99 },
  ...over,
});

describe('save format', () => {
  it('round trips', () => {
    const r = decode(encode(sample()));
    expect(r).toEqual({ ok: true, data: sample() });
  });

  it('notices tampering and truncation', () => {
    const text = encode(sample());
    expect(decode(text.replace('continue_town', 'continue_tawn')).ok).toBe(false);
    expect(decode(text.slice(0, text.length - 7))).toEqual({ ok: false, reason: 'unreadable' });
    expect(decode('not json')).toEqual({ ok: false, reason: 'unreadable' });
    expect(decode(null)).toEqual({ ok: false, reason: 'unreadable' });
  });

  it('rejects the wrong shape even with a valid checksum', () => {
    const body = JSON.stringify({ version: SAVE_VERSION, savedAt: 1, playTicks: 1, world: { map: 5 } });
    const text = JSON.stringify({ cz: 1, sum: checksum(body), body });
    expect(decode(text)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('refuses a save from a newer game instead of mangling it', () => {
    const body = JSON.stringify({ ...sample(), version: SAVE_VERSION + 1 });
    const text = JSON.stringify({ cz: 1, sum: checksum(body), body });
    expect(decode(text)).toEqual({ ok: false, reason: 'newer' });
  });

  it('formats play time', () => {
    expect(formatPlayTime(0)).toBe('0m');
    expect(formatPlayTime(60 * 60 * 5)).toBe('5m');
    expect(formatPlayTime((60 * 3600 + 65) * 60)).toBe('60h 01m');
  });
});

describe('SaveStore', () => {
  it('starts empty, then holds what you wrote', () => {
    const s = new SaveStore(new MemoryKV());
    expect(s.read(0)).toEqual({ kind: 'empty' });
    expect(s.write(0, sample()).ok).toBe(true);
    const r = s.read(0);
    expect(r.kind === 'ok' && r.data).toEqual(sample());
    expect(r.kind === 'ok' && r.recovered).toBe(false);
  });

  it('keeps slots separate and rejects bad slot numbers', () => {
    const s = new SaveStore(new MemoryKV());
    s.write(1, sample({ playTicks: 1 }));
    s.write(2, sample({ playTicks: 2 }));
    expect(s.read(0).kind).toBe('empty');
    expect(s.list().map((i) => i.result.kind)).toEqual(['empty', 'ok', 'ok']);
    expect(() => s.write(3, sample())).toThrow(RangeError);
    expect(() => s.read(-1)).toThrow(RangeError);
  });

  it('leaves a clean store behind: no temp key after a good write', () => {
    const kv = new MemoryKV();
    new SaveStore(kv).write(0, sample());
    expect([...kv.map.keys()].some((k) => k.endsWith('.tmp'))).toBe(false);
  });

  it('falls back to the previous save when the newest is damaged', () => {
    const kv = new MemoryKV();
    const s = new SaveStore(kv);
    s.write(0, sample({ playTicks: 100 }));
    s.write(0, sample({ playTicks: 200 }));
    kv.setItem('cz.save.0', kv.getItem('cz.save.0')!.slice(0, 40));
    const r = s.read(0);
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') {
      expect(r.recovered).toBe(true);
      expect(r.data.playTicks).toBe(100);
    }
  });

  it('recovers an unfinished write if the browser died mid-save', () => {
    const kv = new MemoryKV();
    const s = new SaveStore(kv);
    s.write(0, sample({ playTicks: 100 }));
    kv.removeItem('cz.save.0');
    kv.setItem('cz.save.0.tmp', encode(sample({ playTicks: 300 })));
    const r = s.read(0);
    expect(r.kind === 'ok' && r.data.playTicks).toBe(300);
  });

  it('reports corruption when nothing can be recovered', () => {
    const kv = new MemoryKV();
    kv.setItem('cz.save.0', 'garbage');
    const r = new SaveStore(kv).read(0);
    expect(r.kind).toBe('corrupt');
  });

  it('does not destroy a good save when the new write is bad', () => {
    const kv = new MemoryKV();
    const s = new SaveStore(kv);
    s.write(0, sample({ playTicks: 100 }));
    // A storage layer that silently truncates only the temp key.
    const lossy: KV = {
      getItem: (k) => (k.endsWith('.tmp') ? (kv.getItem(k) ?? '').slice(0, 10) : kv.getItem(k)),
      setItem: (k, v) => kv.setItem(k, v),
      removeItem: (k) => kv.removeItem(k),
    };
    const res = new SaveStore(lossy).write(0, sample({ playTicks: 999 }));
    expect(res.ok).toBe(false);
    const r = s.read(0);
    expect(r.kind === 'ok' && r.data.playTicks).toBe(100);
  });

  it('survives a full or blocked storage without throwing', () => {
    const full: KV = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const res = new SaveStore(full).write(0, sample());
    expect(res).toEqual({ ok: false, error: 'QuotaExceededError' });
    const blocked: KV = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(new SaveStore(blocked).read(0)).toEqual({ kind: 'empty' });
  });

  it('exports and imports between stores', () => {
    const a = new SaveStore(new MemoryKV());
    const b = new SaveStore(new MemoryKV());
    a.write(0, sample());
    const text = a.exportSlot(0)!;
    expect(b.importText(2, `  ${text}\n`).ok).toBe(true);
    const r = b.read(2);
    expect(r.kind === 'ok' && r.data).toEqual(sample());
    expect(a.exportSlot(1)).toBeNull();
  });

  it('import explains what is wrong with a bad file', () => {
    const s = new SaveStore(new MemoryKV());
    const bad = s.importText(0, 'hello');
    expect(bad.ok).toBe(false);
    expect(bad.ok === false && bad.error).toMatch(/does not look like/);
    expect(s.read(0).kind).toBe('empty');
  });

  it('delete removes the save and its backup', () => {
    const kv = new MemoryKV();
    const s = new SaveStore(kv);
    s.write(0, sample());
    s.write(0, sample());
    s.delete(0);
    expect(kv.map.size).toBe(0);
    expect(s.read(0).kind).toBe('empty');
  });
});
