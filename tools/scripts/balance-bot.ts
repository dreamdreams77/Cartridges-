import { Rng } from '../../src/core/rng';
import { WORLD_CONTENT } from '../../src/content';
import { World } from '../../src/world/world';
import { fightStag } from '../balance';

/**
 *   npx tsx tools/scripts/balance-bot.ts [level] [dodges: yes|no] [runs]
 */
const level = Number(process.argv[2] ?? 3);
const dodges = (process.argv[3] ?? 'yes') === 'yes';
const runs = Number(process.argv[4] ?? 12);

const results = Array.from({ length: runs }, (_, i) => fightStag(level, dodges, 1000 + i * 37));
const first = results.filter((r) => r.won && r.deaths === 0);
const avg = (xs: number[]): number => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
const maxHp = (() => {
  const w = new World(WORLD_CONTENT, new Rng(1));
  while (w.party.level < level) w.party.addXp(5);
  return w.party.stats('rook').maxHp;
})();
console.log(`Stag, party level ${level} (Malachi ${maxHp} hp), bot ${dodges ? 'dodges windups' : 'never dodges'}, ${runs} runs`);
console.log(`  beat it first try: ${first.length}/${runs}   ever beat it: ${results.filter((r) => r.won).length}/${runs}`);
console.log(`  average fight ${(avg(results.map((r) => r.ticks)) / 60).toFixed(1)}s   average damage taken ${avg(results.map((r) => r.damage))}   knockouts ${results.reduce((a, r) => a + r.deaths, 0)} in total`);
