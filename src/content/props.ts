import type { PropDef } from '../world/types';

/**
 * Everything that stands in a world. `solid` rectangles are relative to the
 * prop's top-left, and cover only what the player should bump into: the trunk
 * of a tree, not its leaves, so you can walk behind a canopy.
 */
export const PROPS: Record<string, PropDef> = {
  tree: {
    art: 'tree', w: 24, h: 32,
    solid: [{ x: 8, y: 25, w: 8, h: 5 }],
    shadow: 'l', shadowAt: { x: -4, y: 24 },
  },
  darkTree: {
    art: 'tree', w: 24, h: 32,
    solid: [{ x: 8, y: 25, w: 8, h: 5 }],
    shadow: 'l', shadowAt: { x: -4, y: 24 },
    swap: { '#7bd36a': '#46a35a', '#46a35a': '#2d7050', '#2d7050': '#1c4a47', '#1c4a47': '#12303a' },
  },
  bush: { art: 'bush', w: 16, h: 12, solid: [{ x: 1, y: 5, w: 14, h: 6 }], shadow: 's', shadowAt: { x: 0, y: 7 } },
  rock: { art: 'rock', w: 16, h: 12, solid: [{ x: 1, y: 5, w: 14, h: 6 }], shadow: 's', shadowAt: { x: 0, y: 7 } },
  stump: { art: 'stump', w: 16, h: 12, solid: [{ x: 2, y: 5, w: 12, h: 6 }], shadow: 's', shadowAt: { x: 0, y: 7 } },
  mushrooms: { art: 'mushrooms', w: 16, h: 10, layer: 'floor' },
  flowerPatch: { art: 'flowerPatch', w: 16, h: 8, layer: 'floor' },
  ruin: { art: 'ruin', w: 16, h: 32, solid: [{ x: 1, y: 22, w: 14, h: 8 }], shadow: 's', shadowAt: { x: 0, y: 25 } },
  sign: { art: 'sign', w: 16, h: 20, solid: [{ x: 5, y: 14, w: 6, h: 4 }], shadow: 's', shadowAt: { x: 0, y: 14 } },
  fenceH: { art: 'fenceH', w: 16, h: 14, solid: [{ x: 0, y: 8, w: 16, h: 5 }] },
  lamp: {
    art: 'lamp', w: 16, h: 32,
    solid: [{ x: 6, y: 28, w: 4, h: 3 }],
    light: { x: 8, y: 6, r: 38, color: '#ffd45c' },
  },
  house: {
    art: 'house', w: 48, h: 48,
    solid: [{ x: 0, y: 14, w: 48, h: 34 }],
    shadow: 'xl', shadowAt: { x: 0, y: 38 },
  },
  /** A house you can walk into. The door is an exit on the map, in front of the step. */
  home: {
    art: 'home', w: 48, h: 48,
    solid: [{ x: 0, y: 14, w: 48, h: 34 }],
    shadow: 'xl', shadowAt: { x: 0, y: 38 },
    light: { x: 24, y: 42, r: 26, color: '#ffb050' },
  },
  voidHouse: {
    art: 'voidHouse', w: 48, h: 48,
    solid: [{ x: 0, y: 14, w: 48, h: 34 }],
    light: { x: 24, y: 30, r: 40, color: '#b070ff' },
  },
  fountain: {
    art: 'fountain', w: 32, h: 32,
    solid: [{ x: 1, y: 14, w: 30, h: 14 }],
    shadow: 'l', shadowAt: { x: 0, y: 22 },
  },
  gate: {
    art: 'gate', w: 48, h: 32,
    solid: [{ x: 0, y: 20, w: 12, h: 11 }, { x: 36, y: 20, w: 12, h: 11 }],
  },
  deskCrt: {
    art: 'deskCrt', w: 48, h: 32,
    solid: [{ x: 0, y: 16, w: 48, h: 14 }],
    light: { x: 24, y: 14, r: 34, color: '#5fd4d0' },
  },
  shelf: { art: 'shelf', w: 32, h: 32, solid: [{ x: 0, y: 12, w: 32, h: 18 }] },
  boxes: { art: 'boxes', w: 16, h: 24, solid: [{ x: 0, y: 12, w: 16, h: 11 }] },
  plant: { art: 'plant', w: 16, h: 24, solid: [{ x: 3, y: 16, w: 10, h: 6 }] },
  rug: { art: 'rug', w: 48, h: 32, layer: 'floor' },
  studioWindow: { art: 'studioWindow', w: 32, h: 24, layer: 'floor' },
  poster: { art: 'poster', w: 16, h: 24, layer: 'floor' },
  bed: { art: 'bed', w: 24, h: 36, solid: [{ x: 0, y: 8, w: 24, h: 27 }] },
  pipBed: {
    art: 'bed', w: 24, h: 36, solid: [{ x: 0, y: 8, w: 24, h: 27 }],
    swap: { '#d04a98': '#3a9cb4', '#ff7ab8': '#5fd4d0', '#8a2f78': '#3a5cb0' },
  },
  hearth: {
    art: 'hearth', w: 32, h: 36, solid: [{ x: 0, y: 14, w: 32, h: 21 }],
    light: { x: 16, y: 26, r: 44, color: '#ffb050' },
  },
  recordDesk: { art: 'recordDesk', w: 40, h: 30, solid: [{ x: 0, y: 14, w: 40, h: 15 }] },
  recordDeskNamed: { art: 'recordDeskNamed', w: 40, h: 30, solid: [{ x: 0, y: 14, w: 40, h: 15 }] },
  cottageWindow: { art: 'cottageWindow', w: 24, h: 22, layer: 'floor' },
  drawings: { art: 'drawings', w: 48, h: 20, layer: 'floor' },
  drawingsVisitor: { art: 'drawingsVisitor', w: 48, h: 20, layer: 'floor' },
  lanternHook: { art: 'lanternHook', w: 16, h: 24, layer: 'floor' },
  lanternHung: { art: 'lanternHung', w: 16, h: 24, layer: 'floor', light: { x: 8, y: 13, r: 34, color: '#ffd45c' } },
  doormat: { art: 'doormat', w: 24, h: 10, layer: 'floor' },
  // The Guild Hall
  guildHouse: {
    art: 'guildHouse', w: 48, h: 48,
    solid: [{ x: 0, y: 14, w: 48, h: 34 }],
    shadow: 'xl', shadowAt: { x: 0, y: 38 },
    light: { x: 24, y: 38, r: 34, color: '#ffb050' },
  },
  guildTree: { art: 'guildTree', w: 40, h: 56, solid: [{ x: 8, y: 44, w: 24, h: 12 }] },
  guildTreeLit: { art: 'guildTreeLit', w: 40, h: 56, solid: [{ x: 8, y: 44, w: 24, h: 12 }], light: { x: 20, y: 28, r: 60, color: '#ffd45c' } },
  garland: { art: 'garland', w: 48, h: 8, layer: 'floor' },
  garlandLit: { art: 'garlandLit', w: 48, h: 8, layer: 'floor', light: { x: 24, y: 6, r: 34, color: '#ffb050' } },
  stockingHearth: {
    art: 'stockingHearth', w: 32, h: 36, solid: [{ x: 0, y: 14, w: 32, h: 21 }],
    light: { x: 16, y: 26, r: 52, color: '#ffb050' },
  },
  snowWindow: { art: 'snowWindow', w: 24, h: 22, layer: 'floor' },
  treeSwitch: { art: 'treeSwitch', w: 8, h: 16, layer: 'floor' },
  treeSwitchOn: { art: 'treeSwitchOn', w: 8, h: 16, layer: 'floor' },
  present: { art: 'present', w: 16, h: 16, solid: [{ x: 1, y: 7, w: 14, h: 8 }] },
  presentOpen: { art: 'presentOpen', w: 16, h: 16, solid: [{ x: 1, y: 7, w: 14, h: 8 }] },
  giftPile: { art: 'giftPile', w: 24, h: 16, solid: [{ x: 1, y: 7, w: 22, h: 8 }] },
  questBoard: { art: 'questBoard', w: 32, h: 24, layer: 'floor' },
  coolCat: { art: 'coolCat', w: 16, h: 12, solid: [{ x: 2, y: 5, w: 13, h: 6 }] },
  doggyDog: { art: 'doggyDog', w: 24, h: 16, solid: [{ x: 1, y: 7, w: 22, h: 8 }] },
  guildTable: { art: 'guildTable', w: 96, h: 48, solid: [{ x: 11, y: 12, w: 72, h: 32 }] },
  guildTableSeven: { art: 'guildTableSeven', w: 96, h: 48, solid: [{ x: 11, y: 12, w: 72, h: 32 }, { x: 83, y: 20, w: 13, h: 14 }] },
  arcade: {
    art: 'arcade', w: 16, h: 32,
    solid: [{ x: 0, y: 16, w: 16, h: 15 }],
    light: { x: 8, y: 12, r: 30, color: '#ff6fb5' },
  },
  consoleTv: {
    art: 'consoleTv', w: 32, h: 28,
    solid: [{ x: 0, y: 12, w: 32, h: 15 }],
    light: { x: 16, y: 12, r: 32, color: '#5fd4d0' },
  },

  // ------------------------------------------------------------- chapter 1
  chest: { art: 'chest', w: 16, h: 16, solid: [{ x: 1, y: 7, w: 14, h: 8 }] },
  chestOpen: { art: 'chestOpen', w: 16, h: 16, solid: [{ x: 1, y: 7, w: 14, h: 8 }] },
  saveLamp: {
    art: 'saveStand', w: 16, h: 24,
    solid: [{ x: 2, y: 16, w: 12, h: 6 }],
    light: { x: 8, y: 9, r: 34, color: '#5fd4d0' },
  },
  thornGate: { art: 'thornGate', w: 32, h: 24 },
  thornGateOpen: { art: 'thornGateOpen', w: 32, h: 24 },
  keyDoor: { art: 'keyDoor', w: 32, h: 32 },
  keyDoorOpen: { art: 'keyDoorOpen', w: 32, h: 32 },
  libraryFront: {
    art: 'libraryFront', w: 64, h: 56,
    solid: [{ x: 0, y: 24, w: 23, h: 31 }, { x: 41, y: 24, w: 23, h: 31 }],
  },
  markerStone: { art: 'markerStone', w: 16, h: 24, solid: [{ x: 4, y: 16, w: 8, h: 5 }], shadow: 's', shadowAt: { x: 0, y: 17 } },
  markerStoneLit: {
    art: 'markerStoneLit', w: 16, h: 24, solid: [{ x: 4, y: 16, w: 8, h: 5 }], shadow: 's', shadowAt: { x: 0, y: 17 },
    light: { x: 8, y: 10, r: 28, color: '#5fd4d0' },
  },
  pillar: { art: 'pillar', w: 16, h: 32, solid: [{ x: 3, y: 22, w: 10, h: 8 }] },
  candelabra: {
    art: 'candelabra', w: 16, h: 24, solid: [{ x: 5, y: 19, w: 6, h: 3 }],
    light: { x: 8, y: 3, r: 40, color: '#ffb050' },
  },
  bookPile: { art: 'bookPile', w: 16, h: 10, layer: 'floor' },
  libShelf: { art: 'libShelf', w: 32, h: 32, solid: [{ x: 0, y: 10, w: 32, h: 20 }] },
  fountainFlow: {
    art: 'fountainFlow', w: 32, h: 32,
    solid: [{ x: 1, y: 14, w: 30, h: 14 }],
    shadow: 'l', shadowAt: { x: 0, y: 22 },
    light: { x: 16, y: 16, r: 36, color: '#5fd4d0' },
  },
};
