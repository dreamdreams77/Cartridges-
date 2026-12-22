import { PROP_ART, SHADOWS, SHADOW_LEGEND } from '../art/props';
import { TILE_ART } from '../art/tiles';
import { buildCharacter } from '../art/characters';
import { MASTER } from '../art/legend';
import { LOOKS, type LookId } from '../content/looks';
import { TILE, type Dir } from '../core/types';
import type { PropDef, TileDef, WorldContent } from '../world/types';
import type { TileMap } from '../world/tilemap';
import { composeEdges, hasEdges, type EdgeSources } from './autotile';
import { toDrawable, type Drawable } from './gfx';
import { CREATURE_IDS, buildCreature, mirrored, type CreatureId, type PoseSet } from '../art/enemies';
import * as FX from '../art/fx';
import { heldWeapon, type Octant, type WeaponId } from '../art/weapons';
import { iconImage } from '../art/icons';
import { ITEMS } from '../content/items';
import { blank, hexToRgba, parsePixels, silhouette, swapColors, type PixelImage } from './pixels';

export interface AnimatedDrawable {
  frames: Drawable[];
  /** Ticks per frame, 0 for still images. */
  speed: number;
}

const FX_FRAMES = { spark: FX.HIT_SPARK, block: FX.BLOCK_SPARK, burst: FX.BURST, puff: FX.PUFF, bolt: FX.BOLT, seed: FX.SEED, star: FX.STAR_FALL, spike: FX.SPIKES, flame: FX.FLAME, guard: FX.GUARD_UP } as const;
type FxSet = keyof typeof FX_FRAMES;

export interface CharacterSprites {
  idle: Record<Dir, Drawable>;
  walk: Record<Dir, Drawable[]>;
}

/**
 * Everything drawable, built once from the authored art: tiles, props,
 * characters, shadows and light pools. Lives in the render layer because it
 * uploads to canvases.
 */
export class Assets {
  private tileImages = new Map<string, PixelImage[]>();
  private props = new Map<string, AnimatedDrawable>();
  private characters = new Map<LookId, CharacterSprites>();
  private shadows = new Map<string, Drawable>();
  private lights = new Map<string, Drawable>();
  private cache = new Map<string, Drawable>();
  private creatures = new Map<CreatureId, PoseSet>();

  private todo: Array<() => void> | null = null;

  constructor(private readonly content: WorldContent) {}

  /**
   * Build artwork before it is needed, a little per picture. Everything is made on first use and
   * kept, and in a fight "first use" would be the middle of a swing.
   */
  prepare(ms: number): void {
    this.todo ??= this.fightArt();
    const end = performance.now() + ms;
    let job: (() => void) | undefined;
    while (performance.now() < end && (job = this.todo.pop())) job();
  }

  /** Everything a fight can show, last first. */
  private fightArt(): Array<() => void> {
    const jobs: Array<() => void> = [];
    for (const id of [...CREATURE_IDS].reverse()) {
      // Drawing a creature's poses is a job of its own; it adds the finished versions as further jobs.
      jobs.push(() => {
        for (const pose of Object.keys(this.poses(id))) {
          for (const mirror of [false, true]) for (const flash of [false, true]) jobs.push(() => this.pose(id, pose, mirror, flash));
        }
      });
    }
    for (let r = 3; r <= 32; r++) jobs.push(() => this.ring(r, '#f4eef8'), () => this.ring(r, '#f2913d'));
    for (const phase of [0, 1]) jobs.push(() => this.disc(14, '#e0524d', phase), () => this.disc(18, '#5fd4d0', phase));
    for (const dir of ['up', 'down', 'left', 'right'] as const) for (let step = 0; step < 4; step++) jobs.push(() => this.slash(step, dir));
    for (const set of Object.keys(FX_FRAMES) as FxSet[]) FX_FRAMES[set].forEach((_, i) => jobs.push(() => this.fxFrame(set, i)));
    for (const id of ['blade', 'ember_blade', 'wand'] as const) for (let o = 0; o < 8; o++) jobs.push(() => this.weapon(id, o));
    jobs.push(() => this.daze(), () => this.icon('heart'), () => this.character('morrow'), () => this.character('rook'));
    return jobs;
  }

  private poses(id: CreatureId): PoseSet {
    let set = this.creatures.get(id);
    if (!set) this.creatures.set(id, (set = buildCreature(id)));
    return set;
  }

  // ------------------------------------------------------------------ tiles

  tileFrames(def: TileDef): PixelImage[] {
    let f = this.tileImages.get(def.id);
    if (!f) {
      const art = TILE_ART[def.art];
      if (!art) throw new Error(`No tile art "${def.art}"`);
      f = art.frames.map((rows) => parsePixels(rows, MASTER, `tile-${def.art}`));
      this.tileImages.set(def.id, f);
    }
    return f;
  }

  tileSpeed(def: TileDef): number {
    return TILE_ART[def.art]?.speed ?? 0;
  }

  isAnimatedTile(def: TileDef): boolean {
    return (TILE_ART[def.art]?.frames.length ?? 1) > 1;
  }

  /**
   * Bake a map's static ground and wall layers into one image. Animated tiles
   * (the void) are left transparent here and drawn every frame by the scene.
   */
  bakeGround(map: TileMap): Drawable {
    const W = map.pxW;
    const H = map.pxH;
    const canvasImg = blank(W, H);
    const place = (img: PixelImage, tx: number, ty: number): void => {
      // Fast path: write straight into the destination buffer.
      const data = canvasImg.data;
      for (let y = 0; y < TILE; y++) {
        const si = y * TILE * 4;
        const di = ((ty * TILE + y) * W + tx * TILE) * 4;
        for (let i = 0; i < TILE * 4; i++) data[di + i] = img.data[si + i] as number;
      }
    };
    const edgeSet = (tx: number, ty: number, def: TileDef): EdgeSources => {
      const src: EdgeSources = {};
      const consider = (key: keyof EdgeSources, nx: number, ny: number): void => {
        const nid = map.groundId(nx, ny);
        if (!nid || nid === def.id) return;
        const nd = map.def(nid);
        if (nd.edges || nd.solid) return;
        src[key] = this.tileFrames(nd)[0] as PixelImage;
      };
      consider('n', tx, ty - 1);
      consider('s', tx, ty + 1);
      consider('w', tx - 1, ty);
      consider('e', tx + 1, ty);
      consider('nw', tx - 1, ty - 1);
      consider('ne', tx + 1, ty - 1);
      consider('sw', tx - 1, ty + 1);
      consider('se', tx + 1, ty + 1);
      return src;
    };
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        const gid = map.groundId(tx, ty) as string;
        const gd = map.def(gid);
        if (!this.isAnimatedTile(gd)) {
          let img = this.tileFrames(gd)[0] as PixelImage;
          if (gd.edges) {
            const src = edgeSet(tx, ty, gd);
            if (hasEdges(src)) img = composeEdges(img, src);
          }
          place(img, tx, ty);
        }
        const oid = map.objectId(tx, ty);
        if (oid) {
          const od = map.def(oid);
          if (!this.isAnimatedTile(od)) place(this.tileFrames(od)[0] as PixelImage, tx, ty);
        }
      }
    }
    return toDrawable(canvasImg);
  }

  tileDrawable(def: TileDef): AnimatedDrawable {
    const key = `tile:${def.id}`;
    let a = this.props.get(key);
    if (!a) {
      a = { frames: this.tileFrames(def).map(toDrawable), speed: this.tileSpeed(def) };
      this.props.set(key, a);
    }
    return a;
  }

  // ------------------------------------------------------------------ props

  prop(key: string): AnimatedDrawable {
    let a = this.props.get(key);
    if (!a) {
      const def = this.content.props[key] as PropDef | undefined;
      if (!def) throw new Error(`Unknown prop "${key}"`);
      const art = PROP_ART[def.art];
      if (!art) throw new Error(`No prop art "${def.art}"`);
      a = {
        frames: art.frames.map((rows) => {
          let img = parsePixels(rows, MASTER, `prop-${key}`);
          if (def.swap) img = swapColors(img, def.swap);
          return toDrawable(img);
        }),
        speed: art.speed ?? 0,
      };
      this.props.set(key, a);
    }
    return a;
  }

  // ------------------------------------------------------------- characters

  character(look: LookId): CharacterSprites {
    let c = this.characters.get(look);
    if (!c) {
      const frames = buildCharacter(LOOKS[look]);
      const dirs: Dir[] = ['up', 'down', 'left', 'right'];
      const idle = {} as Record<Dir, Drawable>;
      const walk = {} as Record<Dir, Drawable[]>;
      for (const d of dirs) {
        idle[d] = toDrawable(frames.idle[d]);
        walk[d] = frames.walk[d].map(toDrawable);
      }
      c = { idle, walk };
      this.characters.set(look, c);
    }
    return c;
  }

  // ---------------------------------------------------------------- shadows

  shadow(size: string): Drawable {
    let d = this.shadows.get(size);
    if (!d) {
      const rows = SHADOWS[size];
      if (!rows) throw new Error(`Unknown shadow "${size}"`);
      d = toDrawable(parsePixels(rows, SHADOW_LEGEND, `shadow-${size}`));
      this.shadows.set(size, d);
    }
    return d;
  }

  // --------------------------------------------------------------- creatures

  /** Poses are authored facing left; `mirror` turns them right, `flash` paints them white for a hit. */
  pose(id: CreatureId, pose: string, mirror = false, flash = false): Drawable {
    const key = `c:${id}:${pose}:${mirror ? 1 : 0}:${flash ? 1 : 0}`;
    let d = this.cache.get(key);
    if (!d) {
      let im = this.poses(id)[pose];
      if (!im) throw new Error(`Creature "${id}" has no pose "${pose}"`);
      if (mirror) im = mirrored(im);
      if (flash) im = silhouette(im, '#f4eef8');
      d = toDrawable(im);
      this.cache.set(key, d);
    }
    return d;
  }

  // ---------------------------------------------------------------------- fx

  private memo(key: string, make: () => PixelImage): Drawable {
    let d = this.cache.get(key);
    if (!d) {
      d = toDrawable(make());
      this.cache.set(key, d);
    }
    return d;
  }

  slash(step: number, dir: Dir): Drawable {
    return this.memo(`slash:${step}:${dir}`, () => FX.slashSprite(step, dir));
  }

  fxFrame(set: FxSet, i: number): Drawable {
    const list = FX_FRAMES[set];
    const n = Math.max(0, Math.min(list.length - 1, i));
    return this.memo(`fx:${set}:${n}`, () => list[n] as PixelImage);
  }

  /** A weapon in the hand, pointing one of eight ways, and where in the image the hand goes. */
  weapon(id: WeaponId, octant: Octant): { d: Drawable; gx: number; gy: number } {
    const h = heldWeapon(id, octant);
    return { d: this.memo(`weapon:${id}:${octant}`, () => h.img), gx: h.grip.x, gy: h.grip.y };
  }

  daze(): Drawable {
    return this.memo('fx:daze', () => FX.DAZE_STAR);
  }

  /** A checkered disc with a solid rim: the warning on the ground before something lands. */
  disc(r: number, color: string, phase: number): Drawable {
    return this.memo(`disc:${r}:${color}:${phase}`, () => {
      const s = r * 2 + 1;
      const img = blank(s, s);
      const [cr, cg, cb] = hexToRgba(color);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const d = Math.hypot(x - r, (y - r) * 1.25);
          if (d > r) continue;
          const rim = d > r - 1.3;
          if (!rim && (x + y + phase) % 2 !== 0) continue;
          const i = (y * s + x) * 4;
          img.data[i] = cr;
          img.data[i + 1] = cg;
          img.data[i + 2] = cb;
          img.data[i + 3] = rim ? 230 : 120;
        }
      }
      return img;
    });
  }

  /** A thin expanding ring, flattened a little so it lies on the ground. */
  ring(r: number, color: string): Drawable {
    return this.memo(`ring:${r}:${color}`, () => {
      const s = r * 2 + 3;
      const img = blank(s, s);
      const [cr, cg, cb] = hexToRgba(color);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const d = Math.hypot(x - r - 1, (y - r - 1) * 1.2);
          if (Math.abs(d - r) > 0.85) continue;
          const i = (y * s + x) * 4;
          img.data[i] = cr;
          img.data[i + 1] = cg;
          img.data[i + 2] = cb;
          img.data[i + 3] = 255;
        }
      }
      return img;
    });
  }

  // ------------------------------------------------------------------- icons

  /** Icon for any item id, falling back by kind. */
  itemIcon(id: string): Drawable {
    const def = ITEMS[id];
    let name = id;
    if (def?.kind === 'weapon') name = def.hero === 'morrow' ? 'weapon_wand' : 'weapon_blade';
    else if (def?.kind === 'chip') name = 'chip';
    return this.memo(`icon:${name}`, () => iconImage(name));
  }

  icon(name: string): Drawable {
    return this.memo(`icon:${name}`, () => iconImage(name));
  }

  // ----------------------------------------------------------------- lights

  /**
   * A dithered pool of light: three bands blended with an ordered pattern, so
   * it looks like pixel art rather than a smooth gradient.
   */
  light(radius: number, color: string): Drawable {
    const key = `${radius}:${color}`;
    let d = this.lights.get(key);
    if (!d) {
      d = toDrawable(makeLight(radius, color));
      this.lights.set(key, d);
    }
    return d;
  }
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function makeLight(radius: number, color: string): PixelImage {
  const size = radius * 2;
  const img = blank(size, size);
  const [r, g, b] = hexToRgba(color);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius + 0.5;
      const dy = (y - radius + 0.5) * 1.15; // slightly squashed pools read as light on the ground
      const t = 1 - Math.hypot(dx, dy) / radius;
      if (t <= 0) continue;
      // Quantise to bands with an ordered-dither edge.
      const level = t * 3;
      const band = Math.floor(level);
      const frac = level - band;
      const threshold = ((BAYER4[(y & 3) * 4 + (x & 3)] as number) + 0.5) / 16;
      const bands = band + (frac > threshold ? 1 : 0);
      if (bands <= 0) continue;
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = Math.min(3, bands) * 15;
    }
  }
  return img;
}

