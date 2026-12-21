import { ITEMS } from '../content/items';
import { QUESTS, QUEST_ORDER } from '../content/quests';
import { MAX_LEVEL, XP_FOR_LEVEL } from '../combat/party';
import type { World } from '../world/world';
import type { WorldContent } from '../world/types';
import { fnv1a, Recorder, simulate, stateHash, type Recording } from './replay';

/** What the console needs from the running game. Kept small so tests can fake it. */
export interface DevHost {
  /** The world being played, or null on the title screen. */
  world(): World | null;
  content: WorldContent;
  /** Play a recording on screen. */
  replay?(rec: Recording): void;
  recorder: Recorder;
}

export interface DevApi {
  help(): string;
  where(): Record<string, unknown>;
  maps(): string[];
  warp(map: string, spawn?: string): string;
  items(): string[];
  give(item: string, n?: number): string;
  levelUp(n?: number): string;
  heal(): string;
  unlock(hero?: string): string;
  flag(name: string, on?: boolean): string;
  flags(prefix?: string): string[];
  quests(): Array<{ id: string; state: string }>;
  god(on?: boolean): string;
  hash(): string;
  record(): string;
  stop(): Recording | string;
  verify(rec: Recording): string;
  replay(rec: Recording): string;
}

const HELP = [
  'Cartridge Zero developer console',
  '  cz.where()           map, position, mode, state hash',
  '  cz.maps()            every map id          cz.warp(map, spawn?)  go there now',
  '  cz.items()           every item id         cz.give(item, n?)     add to the pack',
  '  cz.levelUp(n?)       raise the party level cz.heal()             full health',
  '  cz.unlock("morrow")  add a hero            cz.god(on?)           take no damage',
  '  cz.flag(name, on?)   set or clear a story flag   cz.flags(prefix?)  list flags',
  '  cz.quests()          quest states',
  '  cz.hash()            fingerprint of the simulation right now',
  '  cz.record() / cz.stop()   capture inputs; stop() returns a recording',
  '  cz.verify(rec)       play it twice headless, check both runs agree',
  '  cz.replay(rec)       watch it back on screen (does not touch your save)',
].join('\n');

/**
 * The developer console, exposed as `window.cz`. Everything here acts on the
 * live simulation through its normal public methods, so it can not put the
 * game into a state the game itself could not reach, with one exception:
 * `god` is a plain debug flag that is never saved.
 */
export function createDevApi(host: DevHost): DevApi {
  const need = (): World => {
    const w = host.world();
    if (!w) throw new Error('Start or continue a game first: there is no world on the title screen.');
    return w;
  };
  const known = (list: string[], what: string, id: string): void => {
    if (!list.includes(id)) throw new Error(`Unknown ${what} "${id}". Known: ${list.join(', ')}`);
  };

  const api: DevApi = {
    help: () => HELP,
    where() {
      const w = need();
      return {
        map: w.mapDef.id,
        x: Math.round(w.player.x),
        y: Math.round(w.player.y),
        facing: w.player.facing,
        mode: w.state,
        tick: w.tick,
        level: w.party.level,
        hp: w.party.hp(),
        hash: stateHash(w),
      };
    },
    maps: () => Object.keys(host.content.maps),
    warp(map, spawn) {
      const w = need();
      known(Object.keys(host.content.maps), 'map', map);
      const def = host.content.maps[map];
      const sp = spawn ?? def?.spawns[0]?.id;
      if (!sp || !def?.spawns.some((s) => s.id === sp)) throw new Error(`Map "${map}" has no spawn "${spawn}". Spawns: ${def?.spawns.map((s) => s.id).join(', ')}`);
      w.load(map, sp);
      return `Warped to ${map}/${sp}`;
    },
    items: () => Object.keys(ITEMS),
    give(item, n = 1) {
      const w = need();
      known(Object.keys(ITEMS), 'item', item);
      w.give({ item, n });
      return `Gave ${n} x ${ITEMS[item]?.name ?? item}`;
    },
    levelUp(n = 1) {
      const w = need();
      const target = Math.min(MAX_LEVEL, w.party.level + Math.max(1, Math.floor(n)));
      const need_ = (XP_FOR_LEVEL[target] as number) - w.party.xp;
      for (const lv of w.party.addXp(Math.max(0, need_))) w.toast(`Level ${lv}`);
      return `Party level ${w.party.level}`;
    },
    heal() {
      need().party.healAll();
      return 'Healed';
    },
    unlock(hero = 'morrow') {
      need().unlockHero(hero);
      return `Unlocked ${hero}`;
    },
    flag(name, on = true) {
      const w = need();
      if (on) w.flags.add(name);
      else w.flags.delete(name);
      w.refreshQuests();
      return `${name} = ${on}`;
    },
    flags(prefix = '') {
      return [...need().flags].filter((f) => f.startsWith(prefix)).sort();
    },
    quests() {
      const w = need();
      return QUEST_ORDER.map((id) => {
        const q = QUESTS[id];
        const state = w.flags.has(`q.${id}.done`) ? 'done' : w.flags.has(`q.${id}.ready`) ? 'ready to hand in' : w.flags.has(`q.${id}.started`) ? 'started' : 'not started';
        return { id: q?.name ?? id, state };
      });
    },
    god(on) {
      const c = need().combat;
      c.god = on ?? !c.god;
      return c.god ? 'God mode on. Nothing hurts you.' : 'God mode off.';
    },
    hash: () => stateHash(need()),
    record() {
      host.recorder.start(need());
      return 'Recording. Call cz.stop() to get the recording back.';
    },
    stop() {
      const w = host.world();
      const rec = host.recorder.stop();
      if (!rec) return 'Not recording.';
      if (w) rec.hash = stateHash(w);
      return rec;
    },
    verify(rec) {
      const a = simulate(host.content, rec).hash;
      const b = simulate(host.content, rec).hash;
      const ok = a === b;
      return `${rec.frames.length} steps replayed twice: ${a} and ${b}. ${ok ? 'Identical.' : 'DIFFERENT. The simulation is not deterministic.'} (${fnv1a(JSON.stringify(rec.frames)).slice(0, 4)})`;
    },
    replay(rec) {
      if (!host.replay) return 'Replay needs the running game.';
      host.replay(rec);
      return `Replaying ${rec.frames.length} steps.`;
    },
  };
  return api;
}

/** A short hello for anyone who opens the browser console. */
export function consoleGreeting(): string[] {
  return [
    '%cCARTRIDGE ZERO',
    'font: bold 14px monospace; color: #f4d35e; background: #1c1730; padding: 4px 8px;',
    'Hello, fellow developer. Type cz.help() for the debug console. The simulation is deterministic, so cz.record() and cz.verify() work. Source is in the repo.',
  ];
}
