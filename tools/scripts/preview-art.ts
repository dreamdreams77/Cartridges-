import { mkdirSync, writeFileSync } from 'node:fs';
import { buildCreature, CREATURE_IDS } from '../../src/art/enemies';
import { contactSheet, encodePng } from '../png';

mkdirSync('shots', { recursive: true });
for (const id of CREATURE_IDS) {
  const poses = buildCreature(id);
  const imgs = Object.values(poses);
  console.log(id, Object.entries(poses).map(([k, v]) => `${k}:${v.w}x${v.h}`).join(' '));
  writeFileSync(`shots/art-${id}.png`, encodePng(contactSheet(imgs, 6), 8));
}
