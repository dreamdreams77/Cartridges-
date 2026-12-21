import { mkdirSync, writeFileSync } from 'node:fs';
import * as fx from '../../src/art/fx';
import { contactSheet, encodePng } from '../png';

mkdirSync('shots', { recursive: true });
const dirs = ['right', 'left', 'down', 'up'] as const;
const slashes = [0, 1, 2, 3].flatMap((s) => dirs.map((d) => fx.slashSprite(s, d)));
const all = [...slashes, ...fx.HIT_SPARK, ...fx.BLOCK_SPARK, ...fx.BURST, ...fx.PUFF, ...fx.BOLT, ...fx.SEED, ...fx.STAR_FALL, ...fx.SPIKES, fx.DAZE_STAR, ...fx.FLAME, ...fx.GLINT];
writeFileSync('shots/art-fx.png', encodePng(contactSheet(all, 10), 6));
console.log('ok', all.length);
