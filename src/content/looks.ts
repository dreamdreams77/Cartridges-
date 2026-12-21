import type { Look } from '../art/characters';

/**
 * How each person is dressed. Same body, different colours and accessories.
 * Heroes get more distinct silhouettes in Part 2.
 */
export const LOOKS = {
  // The person in the real world, in the prologue.
  finder: {
    hair: ['#3a2d52', '#58467a', '#241a35'],
    shirt: ['#3a9cb4', '#5fd4d0', '#2a3a7a'],
    pants: ['#2a3a7a', '#15101f'],
    boots: '#f4eef8',
  },
  // The hero the cartridge was waiting for.
  rook: {
    hair: ['#6a4030', '#98623f', '#43281f'],
    shirt: ['#5a88e0', '#8fb4f0', '#3a5cb0'],
    pants: ['#58467a', '#3a2d52'],
    boots: '#98623f',
    accent: ['#e0524d', '#a8303e'],
    accessories: ['scarf'],
  },
  // The second hero: quick, curious, always carrying a notebook.
  morrow: {
    hair: ['#cfc4de', '#f4eef8', '#8a78a8'],
    shirt: ['#58467a', '#8a78a8', '#3a2d52'],
    pants: ['#2a3a7a', '#15101f'],
    boots: '#5fd4d0',
    accent: ['#5fd4d0', '#3a9cb4'],
    accessories: ['scarf', 'cap'],
  },
  mabel: {
    hair: ['#cfc4de', '#f4eef8', '#8a78a8'],
    shirt: ['#8a78a8', '#b8b4c8', '#58467a'],
    pants: ['#3a2d52', '#241a35'],
    boots: '#6a4030',
    accessories: ['bun', 'apron'],
  },
  pip: {
    hair: ['#e8a83a', '#ffd45c', '#c25f2a'],
    shirt: ['#ffd45c', '#fff0a8', '#e8a83a'],
    pants: ['#46a35a', '#2d7050'],
    boots: '#6a4030',
    accent: ['#e0524d', '#a8303e'],
    accessories: ['cap'],
  },
  wren: {
    hair: ['#2a3a7a', '#3a5cb0', '#15101f'],
    shirt: ['#e8a83a', '#ffd45c', '#c25f2a'],
    pants: ['#43281f', '#241a35'],
    boots: '#241a35',
    accent: ['#5fd4d0', '#3a9cb4'],
    accessories: ['hat'],
  },
  tobias: {
    hair: ['#b8b4c8', '#cfc4de', '#8c88a4'],
    shirt: ['#2d7050', '#46a35a', '#1c4a47'],
    pants: ['#43281f', '#241a35'],
    boots: '#241a35',
    accent: ['#98623f', '#6a4030'],
    accessories: ['hat'],
  },
} satisfies Record<string, Look>;

export type LookId = keyof typeof LOOKS;
