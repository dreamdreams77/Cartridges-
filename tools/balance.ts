import { Rng } from '../src/core/rng';
import { WORLD_CONTENT } from '../src/content';
import { makeFrame, type Action } from '../src/input/actions';
import { World } from '../src/world/world';

/**
 * A deliberately simple bot that fights the Forgotten Stag, so changes to
 * balance show up as numbers instead of guesses. It is not a good player: it
 * walks at the boss, swings, and (optionally) dodges when a windup starts nearby.
 */
export interface StagResult {
  won: boolean;
  ticks: number;
  damage: number;
  deaths: number;
}

const WINDUPS = new Set(['charge_windup', 'sweep_windup', 'spike_windup', 'blink_out']);

export function fightStag(level: number, dodges: boolean, seed: number): StagResult {
  const w = new World(WORLD_CONTENT, new Rng(seed));
  w.start('stag_hollow', 'arrival');
  w.party.heroes.morrow.unlocked = true;
  w.party.give('leafcutter');
  w.party.equip('rook', 'leafcutter');
  while (w.party.level < level) w.party.addXp(5);
  w.party.healAll();
  w.banner = 0;
  w.flags.add('stag.intro');
  let deaths = 0;
  let damage = 0;
  w.combat.events.on('event', (e) => {
    if (e.type === 'gameOver') deaths++;
    if (e.type === 'hitPlayer') damage += e.damage;
  });
  let dodgeCd = 0;
  let swing = 0;
  for (let t = 0; t < 60 * 150; t++) {
    const boss = w.combat.enemies.find((e) => e.def.boss);
    if (w.flags.has('dead.stag')) return { won: true, ticks: t, damage, deaths };
    if (w.state !== 'play') {
      w.update(makeFrame({ pressed: ['confirm'] }));
      continue;
    }
    const pressed: Action[] = [];
    const held: Action[] = [];
    let move = { x: 0, y: 0 };
    if (dodgeCd > 0) dodgeCd--;
    if (boss && !boss.dead) {
      const dx = boss.x - w.player.x;
      const dy = boss.y - w.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (dodges && dodgeCd === 0 && WINDUPS.has(boss.state) && d < 110) {
        pressed.push('dodge');
        move = { x: -dx / d, y: -dy / d };
        dodgeCd = 40;
      } else if (d > 26) move = { x: dx / d, y: dy / d };
      if (d < 40 && ++swing % 9 === 0) pressed.push('attack');
      // face the boss by nudging toward it
      if (d <= 26) move = { x: dx / d * 0.2, y: dy / d * 0.2 };
    }
    if (w.combat.meter >= 100) pressed.push('special');
    w.update(makeFrame({ pressed, held, move }));
  }
  return { won: false, ticks: 60 * 150, damage, deaths };
}

