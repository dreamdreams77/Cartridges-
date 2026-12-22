import type { Settings } from '../core/settings';
import { SFX, type Part, type SfxName } from './sfx';
import { TRACKS, parsePattern, type DrumDef, type TrackDef, type VoiceDef } from './music';

/**
 * The sound of the game, made from scratch with Web Audio: oscillators for
 * notes and effects, shaped noise for percussion. No files, no downloads.
 *
 * It is presentation only. The simulation never calls into it and never waits
 * for it, and every method is safe to call before the browser has allowed
 * sound (it just does nothing until the first tap or key press).
 */

const LOOKAHEAD = 0.18;
const TICK_MS = 45;

interface Playing {
  id: string;
  bus: GainNode;
  stop: () => void;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
const pulseCache = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 1;
    for (let i = 0; i < d.length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      d[i] = (s / 0x7fffffff) - 1;
    }
    noiseCache.set(ctx, b);
  }
  return b;
}

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  let m = pulseCache.get(ctx);
  if (!m) pulseCache.set(ctx, (m = new Map()));
  let w = m.get(duty);
  if (!w) {
    const N = 48;
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    for (let k = 1; k < N; k++) {
      re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      im[k] = (2 / (k * Math.PI)) * (1 - Math.cos(k * Math.PI * duty));
    }
    w = ctx.createPeriodicWave(re, im);
    m.set(duty, w);
  }
  return w;
}

function envelope(g: GainNode, t: number, dur: number, peak: number, release: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.008);
  g.gain.setValueAtTime(peak, t + Math.max(0.009, dur - 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
}

function playTone(ctx: BaseAudioContext, dest: AudioNode, t: number, p: { wave: OscillatorType | 'pulse'; f0: number; f1?: number; dur: number; gain: number; duty?: number; release?: number }): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  if (p.wave === 'pulse') o.setPeriodicWave(pulseWave(ctx, p.duty ?? 0.25));
  else o.type = p.wave;
  o.frequency.setValueAtTime(p.f0, t);
  if (p.f1 !== undefined && p.f1 !== p.f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, p.f1), t + p.dur);
  envelope(g, t, p.dur, p.gain, p.release ?? 0.02);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + p.dur + (p.release ?? 0.02) + 0.05);
}

function playNoise(ctx: BaseAudioContext, dest: AudioNode, t: number, p: { dur: number; gain: number; lo: number; hi: number }): void {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  s.loop = true;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = Math.min(p.lo, ctx.sampleRate / 2 - 400);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = Math.min(p.hi, ctx.sampleRate / 2 - 200);
  const g = ctx.createGain();
  envelope(g, t, p.dur, p.gain, 0.02);
  s.connect(hp).connect(lp).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + p.dur + 0.06);
}

function playPart(ctx: BaseAudioContext, dest: AudioNode, t: number, p: Part): void {
  const at = t + (p.at ?? 0);
  if (p.kind === 'tone') playTone(ctx, dest, at, { wave: p.wave, f0: p.f0, f1: p.f1, dur: p.dur, gain: p.gain });
  else playNoise(ctx, dest, at, p);
}

function playDrum(ctx: BaseAudioContext, dest: AudioNode, t: number, hit: string, gain: number): void {
  if (hit === 'k') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    envelope(g, t, 0.12, gain * 1.4, 0.05);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.25);
  } else if (hit === 's') {
    playNoise(ctx, dest, t, { dur: 0.1, gain: gain * 0.9, lo: 1200, hi: 9000 });
    playTone(ctx, dest, t, { wave: 'triangle', f0: 230, f1: 130, dur: 0.07, gain: gain * 0.5 });
  } else if (hit === 'h') {
    playNoise(ctx, dest, t, { dur: 0.035, gain: gain * 0.5, lo: 6000, hi: 14000 });
  }
}

/** Schedules every note of a track that falls inside [from, to), starting from step state `s`. */
interface Cursor {
  /** Next step to schedule for each voice (and drums last). */
  next: number[];
  /** Song time of step 0. */
  t0: number;
}

function schedule(ctx: BaseAudioContext, dest: AudioNode, track: TrackDef, parsed: ReturnType<typeof parseTrack>, cur: Cursor, until: number, tempo: number): void {
  const stepDur = 60 / (track.bpm * tempo) / 2;
  const voices = parsed.voices;
  for (let v = 0; v < voices.length + (parsed.drums ? 1 : 0); v++) {
    const isDrum = v === voices.length;
    const len = isDrum ? (parsed.drums as NonNullable<typeof parsed.drums>).length : (voices[v] as (typeof voices)[number]).length;
    for (;;) {
      const n = cur.next[v] as number;
      const t = cur.t0 + n * stepDur;
      if (t >= until) break;
      const i = n % len;
      if (isDrum) {
        const d = parsed.drums as NonNullable<typeof parsed.drums>;
        const h = d.tokens[i] as string;
        if (h !== '.' && t >= ctx.currentTime - 0.02) playDrum(ctx, dest, Math.max(t, ctx.currentTime), h, d.def.gain);
      } else {
        const vv = voices[v] as (typeof voices)[number];
        const s = vv.byStep.get(i);
        if (s && t >= ctx.currentTime - 0.02) {
          playTone(ctx, dest, Math.max(t, ctx.currentTime), {
            wave: vv.def.wave === 'square' ? 'square' : vv.def.wave === 'pulse' ? 'pulse' : vv.def.wave,
            f0: s.freq,
            dur: Math.max(0.05, s.len * stepDur * 0.92),
            gain: vv.def.gain,
            duty: vv.def.duty,
            release: vv.def.release ?? 0.06,
          });
        }
      }
      cur.next[v] = n + 1;
    }
  }
}

function parseTrack(track: TrackDef) {
  return {
    voices: track.voices.map((def: VoiceDef) => {
      const p = parsePattern(def.pattern);
      return { def, length: p.length, byStep: new Map(p.steps.map((s) => [s.at, s])) };
    }),
    drums: track.drums ? { def: track.drums as DrumDef, tokens: track.drums.pattern.trim().split(/\s+/), length: track.drums.pattern.trim().split(/\s+/).length } : null,
  };
}

/** A feedback echo, for tracks that want a bigger room. */
function addEcho(ctx: BaseAudioContext, from: AudioNode, to: AudioNode, amount: number, bpm: number): void {
  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = (60 / bpm) * 0.75;
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  const wet = ctx.createGain();
  wet.gain.value = amount;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2800;
  from.connect(delay);
  delay.connect(tone).connect(fb).connect(delay);
  tone.connect(wet).connect(to);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private current: Playing | null = null;
  private wanted: { id: string | null; tempo: number } = { id: null, tempo: 1 };
  private lastSfx = new Map<string, number>();
  muted = false;

  constructor(private readonly settings: Settings) {}

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Ask the browser to let sound through. It may say no until the next tap, which asks again. */
  private wake(): void {
    // Not only 'suspended': iPhones also have 'interrupted', after a call or with the screen locked.
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
  }

  /** Go quiet while the page is hidden. Timers crawl there, so the music would stutter from inside a pocket. */
  setHidden(hidden: boolean): void {
    if (!hidden) this.wake();
    else if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }

  /** Call from a real tap or key press: browsers keep sound off until then. */
  unlock(): void {
    if (this.ctx) return this.wake();
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    this.master = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.master.connect(comp).connect(this.ctx.destination);
    this.applyVolumes();
    this.wake();
    // Start whatever was asked for before sound was allowed.
    if (this.wanted.id) this.music(this.wanted.id, this.wanted.tempo);
  }

  applyVolumes(): void {
    if (!this.ctx || !this.musicBus || !this.sfxBus || !this.master) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.9, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx, t, 0.05);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.05);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyVolumes();
    return this.muted;
  }

  /** Play a one-shot effect. Identical effects within a few milliseconds are dropped so a swarm does not turn to noise. */
  sfx(name: SfxName): void {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const last = this.lastSfx.get(name) ?? -1;
    if (now - last < 0.035) return;
    this.lastSfx.set(name, now);
    for (const p of SFX[name]) playPart(this.ctx, this.sfxBus, now + 0.005, p);
  }

  /** Switch the music, with a short crossfade. Asking for what is already playing does nothing. */
  music(id: string | null, tempo = 1): void {
    this.wanted = { id, tempo };
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    if (this.current && this.current.id === `${id}@${tempo}`) return;
    const old = this.current;
    if (old) {
      old.bus.gain.cancelScheduledValues(ctx.currentTime);
      old.bus.gain.setValueAtTime(old.bus.gain.value, ctx.currentTime);
      old.bus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      window.setTimeout(old.stop, 700);
    }
    this.current = null;
    const track = id ? TRACKS[id] : undefined;
    if (!track) return;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8);
    bus.connect(this.musicBus);
    if (track.echo) addEcho(ctx, bus, this.musicBus, track.echo, track.bpm * tempo);
    const parsed = parseTrack(track);
    const cur: Cursor = { next: new Array(parsed.voices.length + 1).fill(0) as number[], t0: ctx.currentTime + 0.12 };
    const timer = window.setInterval(() => schedule(ctx, bus, track, parsed, cur, ctx.currentTime + LOOKAHEAD, tempo), TICK_MS);
    schedule(ctx, bus, track, parsed, cur, ctx.currentTime + LOOKAHEAD, tempo);
    this.current = {
      id: `${id}@${tempo}`,
      bus,
      stop: () => {
        window.clearInterval(timer);
        bus.disconnect();
      },
    };
  }

  /**
   * Renders a few seconds of a track offline and reports how loud it got, so
   * a silent or clipping track shows up in a browser test without anyone
   * having to listen.
   */
  async measure(id: string, seconds = 8): Promise<{ peak: number; rms: number }> {
    const track = TRACKS[id];
    if (!track) throw new Error(`no track ${id}`);
    const rate = 22050;
    const ctx = new OfflineAudioContext(1, rate * seconds, rate);
    const bus = ctx.createGain();
    bus.gain.value = this.settings.music * 0.9;
    if (track.echo) addEcho(ctx, bus, ctx.destination, track.echo, track.bpm);
    bus.connect(ctx.destination);
    const parsed = parseTrack(track);
    const cur: Cursor = { next: new Array(parsed.voices.length + 1).fill(0) as number[], t0: 0 };
    schedule(ctx, bus, track, parsed, cur, seconds, 1);
    const buf = await ctx.startRendering();
    const d = buf.getChannelData(0);
    let peak = 0;
    let sum = 0;
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i] as number);
      if (a > peak) peak = a;
      sum += a * a;
    }
    return { peak, rms: Math.sqrt(sum / d.length) };
  }
}
