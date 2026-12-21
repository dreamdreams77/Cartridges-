import { mkdirSync, writeFileSync } from 'node:fs';
import { PROP_ART } from '../../src/art/props';
import { TILE_ART } from '../../src/art/tiles';
import { MASTER } from '../../src/art/legend';
import { parsePixels } from '../../src/render/pixels';
import { contactSheet, encodePng } from '../png';

mkdirSync('shots', { recursive: true });
const keys = ['chest', 'chestOpen', 'saveStand', 'thornGate', 'thornGateOpen', 'keyDoor', 'keyDoorOpen', 'libraryFront', 'markerStone', 'markerStoneLit', 'pillar', 'candelabra', 'bookPile', 'libShelf', 'fountainFlow'];
const imgs = keys.flatMap((k) => (PROP_ART[k] as { frames: string[][] }).frames.map((f) => parsePixels(f, MASTER, k)));
const tiles = ['flagstone', 'flagstoneB', 'carpetV', 'bookWall'].flatMap((k) => (TILE_ART[k] as { frames: string[][] }).frames.map((f) => parsePixels(f, MASTER, k)));
writeFileSync('shots/art-world.png', encodePng(contactSheet([...tiles, ...imgs], 10), 5));
console.log('ok', imgs.length, tiles.length);
