import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/engine';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { Rng } from '../src/core/rng';
import { WORLD_CONTENT } from '../src/content';
import { DEFAULT_KEY_BINDINGS } from '../src/input/bindings';
import { attachKeyboard } from '../src/input/keyboard';
import { InputManager } from '../src/input/manager';
import { bitOf, emptyFrame, makeFrame, type Action } from '../src/input/actions';
import type { WorldSave } from '../src/save/store';
import { World } from '../src/world/world';

/** Closing, reopening, interrupting: what happens around the playing rather than in it. */
const C = WORLD_CONTENT;
const idle = emptyFrame();
const press = (...a: Action[]) => makeFrame({ pressed: a });
const hold = (...a: Action[]) => makeFrame({ held: a });

function world(map: string, spawn: string, seed = 7): World {
  const w = new World(C, new Rng(seed));
  w.start(map, spawn);
  return w;
}

/** Close the game now and open it again. */
function reload(w: World): World {
  const save = JSON.parse(JSON.stringify(w.snapshot())) as WorldSave;
  const back = new World(C, new Rng(1));
  back.restore(save, w.playTicks);
  return back;
}

function readOn(w: World): void {
  for (let i = 0; i < 2000 && w.state === 'dialogue'; i++) w.update(press('confirm'));
}

/** Leave the Stag one hit from the end, then land it. */
function finishStag(w: World): void {
  const boss = w.combat.enemies.find((e) => e.def.boss);
  if (!boss) throw new Error('no Stag');
  w.flags.add('stag.intro');
  boss.invuln = false;
  boss.phase = 3;
  boss.hp = 1;
  w.combat.damageEnemy(boss, { rect: { x: 0, y: 0, w: 1, h: 1 }, damage: 50, kb: 0, dir: { x: 1, y: 0 }, element: 'none', hitstop: 0, from: { x: 0, y: 0 }, tag: 'melee' }, false);
}

describe('saving', () => {
  it('arriving on a map is announced once you are there, so it can be saved', () => {
    const w = world('continue_town', 'arrival');
    const seen: Array<{ state: string; map: string }> = [];
    w.events.on('mapLoaded', () => seen.push({ state: w.state, map: w.snapshot().map }));
    w.beginTransition('forest_edge', 'from_town');
    for (let i = 0; i < 60; i++) w.update(idle);
    expect(seen).toEqual([{ state: 'fadeIn', map: 'forest_edge' }]);
  });

  it('a save made while a map change is under way has you on the other side', () => {
    const w = world('studio_office', 'start');
    w.startDialogue('office_console', null);
    readOn(w);
    expect(w.state).toBe('fadeOut');
    const back = reload(w);
    expect(back.mapDef.id).toBe('continue_town');
    expect(back.player.x).toBe(240);
  });

  it('a save made in the middle of a one-time scene plays the whole scene again', () => {
    const w = world('stag_hollow', 'arrival');
    w.update(idle);
    expect(w.dialogue?.def.id).toBe('stag_intro');
    const back = reload(w);
    expect(back.flags.has('stag.intro')).toBe(false);
    back.update(idle);
    expect(back.dialogue?.def.id).toBe('stag_intro');
    readOn(back);
    expect(back.flags.has('stag.intro')).toBe(true);
    back.update(idle);
    expect(back.state).toBe('play');
  });
});

describe('people never trap you', () => {
  for (const m of Object.values(C.maps)) {
    for (const n of m.npcs ?? []) {
      it(`${n.npc} on ${m.id}: loading a save made right where they start leaves you free to walk`, () => {
        const w = world(m.id, m.spawns[0]?.id as string);
        w.player.x = n.x;
        w.player.y = n.y;
        const back = reload(w);
        const { x, y } = back.player;
        let far = 0;
        for (const d of ['up', 'down', 'left', 'right'] as const) {
          for (let i = 0; i < 60; i++) {
            back.update(hold(d));
            far = Math.max(far, Math.hypot(back.player.x - x, back.player.y - y));
          }
        }
        expect(far).toBeGreaterThan(20);
      });
    }
  }

  it('Pip steps aside instead of standing in you', () => {
    const pip = C.maps['continue_town']?.npcs?.find((n) => n.npc === 'pip');
    const w = world('continue_town', 'arrival');
    w.player.x = pip?.x ?? 0;
    w.player.y = pip?.y ?? 0;
    const back = reload(w);
    const n = back.npcs.find((x) => x.id === 'pip');
    expect(back.player).toMatchObject({ x: pip?.x, y: pip?.y });
    expect(Math.hypot((n?.x ?? 0) - back.player.x, (n?.y ?? 0) - back.player.y)).toBeGreaterThanOrEqual(12);
  });

  it('is still solid to walk into', () => {
    const w = world('continue_town', 'arrival');
    const mabel = w.npcs.find((n) => n.id === 'mabel');
    w.player.x = (mabel?.x ?? 0) - 30;
    w.player.y = mabel?.y ?? 0;
    for (let i = 0; i < 120; i++) w.walkPlayer(1, 0, 1);
    expect(w.player.x).toBeLessThanOrEqual((mabel?.x ?? 0) - 9);
  });
});

describe('the Antler Charm', () => {
  const charms = (w: World) => w.combat.pickups.filter((p) => p.item === 'antler_charm').length;

  function beaten(): World {
    const w = world('stag_hollow', 'arrival', 5);
    finishStag(w);
    w.player.x = 60;
    w.player.y = 270;
    for (let i = 0; i < 400 && !w.flags.has('dead.stag'); i++) w.update(idle);
    expect(charms(w)).toBe(1);
    return w;
  }

  it('is still there after closing the game without picking it up, and only once', () => {
    const back = reload(beaten());
    expect(back.party.has('antler_charm')).toBe(false);
    expect(charms(back)).toBe(1);
    const k = back.combat.pickups[0];
    back.flags.add('stag.after');
    back.player.x = k?.x ?? 0;
    back.player.y = (k?.y ?? 0) + 6;
    expect(back.walkableAt(back.player.x, back.player.y)).toBe(true);
    for (let i = 0; i < 30; i++) back.update(idle);
    expect(back.party.count('antler_charm')).toBe(1);
    expect(charms(reload(back))).toBe(0);
  });

  it('waits for as long as it takes', () => {
    const w = beaten();
    w.flags.add('stag.after');
    for (let i = 0; i < 60 * 60; i++) w.update(idle);
    expect(charms(w)).toBe(1);
  });

  it('comes back for a save from before this was fixed, which had lost it', () => {
    const save = beaten().snapshot();
    save.flags.push('drop.stag');
    const back = new World(C, new Rng(1));
    back.restore(save);
    expect(charms(back)).toBe(1);
  });
});

describe('the Stag', () => {
  it('never blinks into the rocks, even when you have your back to them', () => {
    for (let seed = 0; seed < 60; seed++) {
      const w = world('stag_hollow', 'arrival', seed);
      w.flags.add('stag.intro');
      const boss = w.combat.enemies[0];
      if (!boss) throw new Error('no Stag');
      w.player.x = 38 + (seed % 3);
      w.player.y = 70 + seed * 2;
      w.player.facing = 'right';
      if (!w.walkableAt(w.player.x, w.player.y)) continue;
      boss.phase = 3;
      boss.hidden = true;
      w.combat.setState(boss, 'blink_out');
      for (let i = 0; i < 40 && boss.state === 'blink_out'; i++) w.update(idle);
      expect(boss.hidden).toBe(false);
      expect(w.blocked(w.combat.feet(boss.x, boss.y, boss)), `seed ${seed} at ${boss.x},${boss.y}`).toBe(false);
    }
  });
});

describe('fighting', () => {
  function duel(hero: 'rook' | 'morrow' = 'rook') {
    const w = world('forest_edge', 'from_town');
    w.party.heroes.morrow.unlocked = true;
    w.party.healAll();
    w.party.active = hero;
    const e = w.combat.enemies[0];
    if (!e) throw new Error('no enemy');
    w.combat.enemies = [e];
    e.hp = 1000;
    e.status.stun = 9999;
    return { w, e };
  }

  it('a button pressed during the freeze after a hit counts once the freeze ends', () => {
    const { w } = duel();
    w.combat.hitstop = 5;
    w.update(press('dodge'));
    expect(w.combat.fight.state).toBe('free');
    for (let i = 0; i < 5; i++) w.update(idle);
    expect(w.combat.fight.state).toBe('dodge');
    for (let i = 0; i < 60; i++) w.update(idle);
    expect(w.combat.fight.state).toBe('free');
  });

  it('but not after a conversation has started in between', () => {
    const { w } = duel();
    w.combat.hitstop = 5;
    w.update(press('attack'));
    w.startDialogue('sign_forest', null);
    readOn(w);
    for (let i = 0; i < 10; i++) w.update(idle);
    expect(w.combat.fight.state).toBe('free');
  });

  it('Morrow can shoot something pressed up against them with a wall behind it', () => {
    for (const [facing, dx, dy] of [['up', 0, -2], ['left', -2, 0]] as const) {
      const { w, e } = duel('morrow');
      // Walk to the nearest wall in that direction, then put the enemy between.
      const v = facing === 'up' ? { x: 0, y: -1 } : { x: -1, y: 0 };
      for (let i = 0; i < 600; i++) w.shovePlayer(v.x, v.y);
      w.player.facing = facing;
      e.x = w.player.x + dx;
      e.y = w.player.y + dy;
      const before = e.hp;
      w.update(makeFrame({ held: ['attack'], pressed: ['attack'] }));
      for (let i = 0; i < 30; i++) w.update(idle);
      expect(e.hp, facing).toBeLessThan(before);
    }
  });
});

describe('the keyboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  function board() {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    const input = new InputManager();
    attachKeyboard(win as unknown as Window, input, () => DEFAULT_KEY_BINDINGS);
    const send = (type: 'keydown' | 'keyup', code: string, mods: object = {}): boolean => {
      const e = Object.assign(new Event(type, { cancelable: true }), { code, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...mods });
      win.dispatchEvent(e);
      return e.defaultPrevented;
    };
    return { input, send };
  }

  it('leaves browser shortcuts alone', () => {
    const { input, send } = board();
    for (const [code, mods] of [['KeyR', { ctrlKey: true }], ['KeyR', { metaKey: true }], ['KeyI', { ctrlKey: true }], ['ArrowLeft', { altKey: true }]] as const) {
      expect(send('keydown', code, mods), code).toBe(false);
      expect(input.snapshot().pressed, code).toBe(0);
    }
    expect(send('keydown', 'KeyR')).toBe(true);
    expect(input.snapshot().pressed).toBe(bitOf('next'));
  });

  it('does not keep walking when a Mac swallows the key-up during a Cmd shortcut', () => {
    const { input, send } = board();
    send('keydown', 'KeyD');
    expect(input.snapshot().held).toBe(bitOf('right'));
    send('keydown', 'MetaLeft', { metaKey: true });
    expect(input.snapshot().held).toBe(0);
  });

  it('either Shift dodges, as the manual says', () => {
    const { input, send } = board();
    for (const code of ['ShiftLeft', 'ShiftRight']) {
      send('keydown', code);
      expect(input.snapshot().pressed, code).toBe(bitOf('dodge'));
      send('keyup', code);
      input.snapshot();
    }
  });
});

describe('sound and the browser', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Just enough of an AudioContext, with a browser that says no until `allowed`. */
  function browser(state: string) {
    const param = () => ({ value: 0, setTargetAtTime() {} });
    const node = () => ({ gain: param(), threshold: param(), ratio: param(), connect: (n: unknown) => n });
    const b = { allowed: false, ctx: undefined as undefined | { state: string } };
    class Ctx {
      state = state;
      currentTime = 0;
      destination = node();
      createGain = node;
      createDynamicsCompressor = node;
      constructor() {
        b.ctx = this;
      }
      resume(): Promise<void> {
        if (!b.allowed) return Promise.reject(new Error('NotAllowedError'));
        this.state = 'running';
        return Promise.resolve();
      }
      suspend(): Promise<void> {
        this.state = 'suspended';
        return Promise.resolve();
      }
    }
    vi.stubGlobal('window', { AudioContext: Ctx });
    return { b, audio: new AudioEngine({ ...DEFAULT_SETTINGS }) };
  }

  it('keeps asking until the browser says yes, including when a phone call interrupted it', () => {
    for (const state of ['suspended', 'interrupted']) {
      const { b, audio } = browser(state);
      audio.unlock(); // finger down: too early
      expect(audio.ready).toBe(false);
      b.allowed = true;
      audio.unlock(); // finger up
      expect(audio.ready, state).toBe(true);
    }
  });

  it('goes quiet while the page is hidden and comes back with it', () => {
    const { b, audio } = browser('suspended');
    b.allowed = true;
    audio.unlock();
    audio.setHidden(true);
    expect(b.ctx?.state).toBe('suspended');
    audio.setHidden(false);
    expect(b.ctx?.state).toBe('running');
  });
});
