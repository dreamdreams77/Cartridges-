import { PCanvas } from './canvas';
import { MASTER } from './legend';
import { parsePixels, type PixelImage } from '../render/pixels';

/** 9x9 item icons and the HUD heart, all hand placed from the master palette. */

const make = (name: string, w: number, h: number, draw: (c: PCanvas) => void): PixelImage => {
  const c = new PCanvas(w, h);
  draw(c);
  return parsePixels(c.rows(), MASTER, `icon-${name}`);
};

const ICONS: Record<string, PixelImage> = {
  heart: make('heart', 9, 8, (c) => {
    c.blit(0, 0, ['.kkk.kkk.', 'krrrkrrrk', 'krWrrrrrk', 'krrrrrrRk', '.krrrrRk.', '..krrRk..', '...kRk...', '....k....']);
    c.px(2, 2, 'W');
    c.px(3, 1, 'p');
  }),
  heartEmpty: make('heartEmpty', 9, 8, (c) => {
    c.blit(0, 0, ['.kkk.kkk.', 'kdddkdddk', 'kdddddddk', 'kdddddddk', '.kdddddk.', '..kdddk..', '...kdk...', '....k....']);
  }),
  stacks_key: make('key', 9, 9, (c) => {
    c.slab(1, 1, 4, 4, 'Y', 'k', 'y', 'O');
    c.px(2, 2, 'k');
    c.rect(4, 4, 1, 1, 'k');
    c.rect(5, 5, 2, 2, 'Y');
    c.rect(6, 5, 1, 4, 'Y');
    c.rect(7, 7, 2, 1, 'Y');
    c.rect(5, 4, 1, 1, 'k');
    c.rect(7, 4, 1, 3, 'k');
    c.rect(8, 6, 1, 3, 'k');
  }),
  sunseed: make('seed', 9, 9, (c) => {
    c.ellipse(4.5, 5, 3.4, 3.8, 'k');
    c.ellipse(4.5, 5, 2.6, 3, 'y');
    c.ellipse(4, 4.4, 1.2, 1.6, 'W');
    c.rect(4, 0, 1, 2, 'G');
    c.px(5, 1, 'g');
    c.rect(4, 6, 1, 2, 'Y');
  }),
  name_fragment: make('note', 9, 9, (c) => {
    c.blit(0, 0, ['.kkkkkkk.', 'kWWWWWWWk', 'kWllWlWWk', 'kWWWWWWWk', 'kWlWllWWk', 'kWWWWWWWk', 'kWlllWWWk', '.kWWWWWk.', '..kkkkk..']);
    c.px(7, 5, 'p');
    c.px(7, 6, 'P');
  }),
  pips_lantern: make('lantern', 9, 9, (c) => {
    c.rect(3, 0, 3, 1, 'k');
    c.px(2, 1, 'k');
    c.px(6, 1, 'k');
    c.slab(1, 2, 7, 6, 'Y', 'k', 'y', 'O');
    c.rect(3, 3, 3, 3, 'W');
    c.px(4, 4, 'y');
    c.rect(1, 8, 7, 1, 'k');
  }),
  antler_charm: make('antler', 9, 9, (c) => {
    c.rect(4, 0, 1, 2, 'k');
    c.rect(2, 2, 5, 5, 'k');
    c.rect(3, 2, 3, 4, 'W');
    c.px(2, 1, 'k');
    c.px(6, 1, 'k');
    c.px(1, 0, 'k');
    c.px(7, 0, 'k');
    c.rect(2, 1, 1, 2, 'w');
    c.rect(6, 1, 1, 2, 'w');
    c.rect(3, 7, 3, 2, 'k');
    c.rect(4, 7, 1, 1, 'G');
    c.px(4, 4, 'P');
  }),
  cool_cat_charm: make('cat', 9, 9, (c) => {
    c.blit(0, 0, ['.k.....k.', 'kok...kok', 'kookkkook', 'koooooook', 'kkkkkkkkk', 'kkWkokWkk', 'kokkokkok', 'kooWpWook', '.kkkkkkk.']);
  }),
  moss_charm: make('moss', 9, 9, (c) => {
    c.ellipse(4.5, 5, 3.6, 3.4, 'k');
    c.ellipse(4.5, 5, 2.7, 2.6, 'G');
    c.rect(3, 4, 3, 1, 'g');
    c.rect(4, 0, 1, 2, 'k');
    c.px(4, 6, 'h');
  }),
  quill_charm: make('quill', 9, 9, (c) => {
    for (let i = 0; i < 7; i++) {
      c.px(7 - i, 1 + i, 'k');
      c.px(6 - i, 1 + i, 'W');
    }
    c.rect(1, 7, 2, 2, 'k');
    c.px(1, 8, 'b');
    c.px(7, 0, 'k');
    c.px(8, 1, 'k');
    c.px(6, 1, 'w');
  }),
  weapon_blade: make('blade', 9, 9, (c) => {
    for (let i = 0; i < 6; i++) {
      c.px(7 - i, 1 + i, 'a');
      c.px(8 - i, 1 + i, 'k');
      c.px(6 - i, 1 + i, 'k');
    }
    c.px(7, 1, 'W');
    c.rect(1, 5, 3, 1, 'Y');
    c.rect(1, 6, 1, 3, 'E');
    c.rect(0, 8, 2, 1, 'k');
  }),
  weapon_wand: make('wand', 9, 9, (c) => {
    for (let i = 0; i < 6; i++) {
      c.px(1 + i, 7 - i, 'k');
      c.px(2 + i, 7 - i, 'e');
    }
    c.rect(6, 0, 3, 3, 't');
    c.px(7, 1, 'W');
    c.px(7, 0, 'k');
    c.px(5, 1, 'k');
    c.px(8, 3, 'k');
  }),
  chip: make('chip', 9, 9, (c) => {
    c.slab(1, 1, 7, 7, 'B', 'k', 'b', 'n');
    c.rect(3, 3, 3, 3, 'k');
    c.px(4, 4, 'y');
    for (const p of [2, 4, 6]) {
      c.px(p, 0, 'Y');
      c.px(p, 8, 'Y');
      c.px(0, p, 'Y');
      c.px(8, p, 'Y');
    }
  }),
};

export function iconNames(): string[] {
  return Object.keys(ICONS);
}

export function iconImage(name: string): PixelImage {
  return ICONS[name] ?? (ICONS.chip as PixelImage);
}
