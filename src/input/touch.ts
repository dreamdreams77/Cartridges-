import type { Action } from './actions';
import type { InputManager } from './manager';
import { stickVector } from './stick';
import { TouchModel, type TouchWorld } from './touchmodel';

/**
 * Which buttons show, per context:
 *   full   walking and fighting: everything
 *   basic  title, ending, the studio: A, B and menu
 *   menu   pause menu: just the menu button, to close (tabs and rows are tappable)
 *   talk   conversations: nothing, tap anywhere to continue
 */
export type TouchLayout = 'basic' | 'full' | 'talk' | 'menu';

export interface TouchHandle {
  setLayout(layout: TouchLayout): void;
  show(): void;
  hide(): void;
  readonly visible: boolean;
  readonly model: TouchModel;
  /** Once per simulation step. */
  update(): void;
  /** Forget every finger and release every button. */
  cancelAll(): void;
  /** Re-measure after the window or the picture changed size. */
  relayout(): void;
  destroy(): void;
}

export interface TouchOptions {
  autoShow?: boolean;
  /** 'drag' steers from anywhere; 'stick' is the older fixed zone. */
  steer: () => 'drag' | 'stick';
  toGame: (cx: number, cy: number) => { x: number; y: number };
  onTap: (gx: number, gy: number) => void;
  world: () => TouchWorld | null;
  /** The picture's rectangle on screen, for placing things around it. */
  canvasRect: () => { x: number; y: number; w: number; h: number };
  /** A finger touched the screen (used to switch aim assist on for touch play). */
  onUse?: () => void;
  /** Something to show in the empty space above the picture while a phone is held upright. Sizes in CSS pixels; `compactH` is for tight screens. */
  above?: { el: HTMLElement; w: number; h: number; compactH: number };
}

interface ButtonSpec {
  label: string;
  title: string;
  actions: Action[];
  cls: string;
  layouts: TouchLayout[];
}

/**
 * On touch screens the A button is context sensitive: it sends both `confirm` and `attack`, and
 * the world decides which one it means (talking wins if someone is in reach and no enemy is close).
 * B does the same for `cancel` and `dodge`. Tapping what you want to talk to sends `confirm` alone.
 */
export const BUTTONS: readonly ButtonSpec[] = [
  { label: 'A', title: 'Action', actions: ['confirm', 'attack'], cls: 'tc-a', layouts: ['full', 'basic'] },
  { label: 'B', title: 'Dodge', actions: ['cancel', 'dodge'], cls: 'tc-b', layouts: ['full', 'basic'] },
  { label: 'G', title: 'Guard', actions: ['guard'], cls: 'tc-g', layouts: ['full'] },
  { label: 'S', title: 'Special', actions: ['special'], cls: 'tc-s', layouts: ['full'] },
  { label: 'C', title: 'Chip', actions: ['chip'], cls: 'tc-c', layouts: ['full'] },
  { label: '<', title: 'Previous hero', actions: ['prev'], cls: 'tc-prev', layouts: ['full'] },
  { label: '>', title: 'Next hero', actions: ['next'], cls: 'tc-next', layouts: ['full'] },
  { label: '=', title: 'Menu', actions: ['menu'], cls: 'tc-menu', layouts: ['full', 'basic', 'menu'] },
];

const STICK_RADIUS = 46;

/** Button sizes and positions for a viewport. Pure, so it is unit tested. */
export interface Placed {
  cls: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Thumb-sized unit for a screen: about 12.5% of the short side, kept between 46 and 66 CSS pixels. */
export function unitFor(w: number, h: number): number {
  return Math.max(46, Math.min(66, Math.round(Math.min(w, h) * 0.125)));
}

/**
 * Lay the buttons out in a thumb arc around A, in CSS pixels. A sits where the right thumb rests;
 * B, G and S are one short reach away, and C (used least) is the furthest. In portrait the top row
 * goes just under the picture so it is near what it controls.
 */
export function placeButtons(w: number, h: number, safe: Insets, canvas: { x: number; y: number; w: number; h: number }): Placed[] {
  const u = unitFor(w, h);
  const portrait = h > w;
  const margin = 12;
  const aSize = Math.round(u * 1.6);
  const aCx = w - safe.right - margin - aSize / 2;
  const aCy = h - safe.bottom - (portrait ? Math.max(margin + 26, h * 0.07) : margin + 10) - aSize / 2;
  const arc = (deg: number, dist: number): { x: number; y: number } => ({ x: aCx + Math.cos((deg * Math.PI) / 180) * dist * u, y: aCy - Math.sin((deg * Math.PI) / 180) * dist * u });
  const out: Placed[] = [];
  const circle = (cls: string, c: { x: number; y: number }, size: number): void => {
    const d = Math.max(44, Math.round(size));
    // Never let a button hang off the screen or into a notch.
    const x = Math.max(safe.left + 4, Math.min(w - safe.right - 4 - d, Math.round(c.x - d / 2)));
    const y = Math.max(safe.top + 4, Math.min(h - safe.bottom - 4 - d, Math.round(c.y - d / 2)));
    out.push({ cls, x, y, w: d, h: d });
  };
  circle('tc-a', { x: aCx, y: aCy }, aSize);
  circle('tc-b', arc(192, 1.8), u * 1.2);
  circle('tc-g', arc(128, 2.0), u * 1.05);
  circle('tc-s', arc(90, 1.95), u * 1.05);
  circle('tc-c', arc(158, 3.15), u * 0.98);

  // Top row (< > =), 44 CSS pixels tall at least. In portrait it goes just under the picture, where it
  // is close to what it controls; if that is crowded by the thumb cluster it goes just above instead.
  const bw = Math.round(u * 1.2);
  const bh = Math.max(44, Math.round(u * 0.95));
  const rowRight = w - safe.right - 12;
  const menuX = rowRight - bw;
  const row = (y: number): Placed[] => [
    { cls: 'tc-menu', x: menuX, y, w: bw, h: bh },
    { cls: 'tc-next', x: menuX - bw - 8, y, w: bw, h: bh },
    { cls: 'tc-prev', x: menuX - (bw + 8) * 2, y, w: bw, h: bh },
  ];
  const clear = (rs: Placed[]): boolean => rs.every((r) => out.every((o) => r.x + r.w + 6 <= o.x || o.x + o.w + 6 <= r.x || r.y + r.h + 6 <= o.y || o.y + o.h + 6 <= r.y));
  const candidates = portrait
    ? [Math.round(canvas.y + canvas.h + 14), Math.round(canvas.y - bh - 12), safe.top + 10]
    : [safe.top + 10];
  let placed = row(candidates[candidates.length - 1] as number);
  for (const y of candidates) {
    if (y < safe.top + 4 || y + bh > h - safe.bottom - 4) continue;
    const r = row(y);
    if (clear(r)) {
      placed = r;
      break;
    }
  }
  out.push(...placed);
  return out;
}

/** Above this short side, in CSS pixels, it is a tablet, where an upright picture is already a good size. */
const PHONE_MAX = 600;

/**
 * Where something of this size goes above the picture on a phone held upright: centred, just above the
 * picture, or above the top row of buttons if that is up there too. Null when it should not show at
 * all: on its side, on a tablet, or when there is no room.
 */
export function spotAbove(w: number, h: number, safe: Insets, canvas: { y: number }, placed: readonly Placed[], size: { w: number; h: number; compactH: number }): { x: number; y: number; h: number; compact: boolean } | null {
  if (w >= h || w >= PHONE_MAX) return null;
  const floor = Math.min(canvas.y, ...placed.filter((p) => p.y < canvas.y).map((p) => p.y));
  const x = Math.round((w - size.w) / 2);
  if (x < safe.left + 4) return null;
  for (const tall of [size.h, size.compactH]) {
    const y = Math.round(floor - 20 - tall);
    if (y >= safe.top + 8) return { x, y, h: tall, compact: tall !== size.h };
  }
  return null;
}

export function attachTouch(root: HTMLElement, input: InputManager, opts: TouchOptions): TouchHandle {
  const wrap = document.createElement('div');
  wrap.className = 'tc';
  wrap.hidden = true;
  wrap.dataset.layout = 'basic';
  wrap.setAttribute('aria-hidden', 'true');

  // The layer that takes every touch that is not on a button.
  const pad = document.createElement('div');
  pad.className = 'tc-pad';

  // The older fixed zone, kept as an option: "Touch steering: joystick".
  const zone = document.createElement('div');
  zone.className = 'tc-zone';
  const base = document.createElement('div');
  base.className = 'tc-stick';
  const thumb = document.createElement('div');
  thumb.className = 'tc-thumb';
  base.appendChild(thumb);
  base.hidden = true;

  // Small marker for drag steering: a ring where the drag is anchored and a dot under the finger.
  const markRing = document.createElement('div');
  markRing.className = 'tc-mark-ring';
  const markDot = document.createElement('div');
  markDot.className = 'tc-mark-dot';
  markRing.hidden = true;
  markDot.hidden = true;

  // Safe-area probe: lets us read env(safe-area-inset-*) as numbers.
  const safeProbe = document.createElement('div');
  safeProbe.className = 'tc-safe';

  wrap.append(pad, zone, base, markRing, markDot, safeProbe);
  if (opts.above) {
    opts.above.el.hidden = true;
    wrap.prepend(opts.above.el); // behind the touch layer, so it can never catch a finger
  }

  const model = new TouchModel(
    { steer: opts.steer, toGame: opts.toGame, onTap: opts.onTap },
    input,
    opts.world,
  );

  const markUsed = (): void => opts.onUse?.();

  // ---- drag / tap layer ----
  const padIds = new Set<number>();
  pad.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    markUsed();
    padIds.add(e.pointerId);
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail if the pointer is already gone; the model copes either way.
    }
    model.down(e.pointerId, e.clientX, e.clientY);
    e.preventDefault();
  });
  pad.addEventListener('pointermove', (e) => {
    if (padIds.has(e.pointerId)) model.move(e.pointerId, e.clientX, e.clientY);
  });
  const padUp = (e: PointerEvent): void => {
    if (!padIds.delete(e.pointerId)) return;
    if (e.type === 'pointerup') model.up(e.pointerId);
    else model.cancel(e.pointerId);
  };
  pad.addEventListener('pointerup', padUp);
  pad.addEventListener('pointercancel', padUp);
  // Capture lost without an up (element hidden, browser gesture): treat it as a cancel.
  pad.addEventListener('lostpointercapture', (e) => {
    if (padIds.delete(e.pointerId)) model.cancel(e.pointerId);
  });

  // ---- legacy fixed stick ----
  let stickId = -1;
  let ox = 0;
  let oy = 0;
  const moveThumb = (dx: number, dy: number): void => {
    const len = Math.hypot(dx, dy);
    const k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
    thumb.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  };
  const endStick = (e?: PointerEvent): void => {
    if (e && e.pointerId !== stickId) return;
    if (stickId === -1) return;
    stickId = -1;
    base.hidden = true;
    input.setStick(0, 0);
  };
  zone.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || stickId !== -1) return;
    markUsed();
    stickId = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    ox = e.clientX;
    oy = e.clientY;
    base.hidden = false;
    base.style.left = `${ox}px`;
    base.style.top = `${oy}px`;
    moveThumb(0, 0);
    e.preventDefault();
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const dx = e.clientX - ox;
    const dy = e.clientY - oy;
    moveThumb(dx, dy);
    const v = stickVector(dx, dy, STICK_RADIUS);
    input.setStick(v.x, v.y);
  });
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  zone.addEventListener('lostpointercapture', endStick);

  // ---- buttons ----
  interface Btn {
    spec: ButtonSpec;
    el: HTMLButtonElement;
    id: number;
  }
  const buttons: Btn[] = [];
  const releaseBtn = (b: Btn): void => {
    if (b.id === -1) return;
    b.id = -1;
    b.el.classList.remove('down');
    for (const a of b.spec.actions) input.release(a);
  };
  for (const spec of BUTTONS) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `tc-btn ${spec.cls}`;
    el.textContent = spec.label;
    el.title = spec.title;
    el.setAttribute('aria-label', spec.title);
    const b: Btn = { spec, el, id: -1 };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || b.id !== -1) return;
      markUsed();
      b.id = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // see above
      }
      el.classList.add('down');
      model.buttonPressed();
      for (const a of spec.actions) input.press(a);
      e.preventDefault();
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId === b.id) releaseBtn(b);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    buttons.push(b);
    wrap.appendChild(el);
  }

  // Long-press menus ("save image", "copy") would pop up over the game.
  wrap.addEventListener('contextmenu', (e) => e.preventDefault());

  root.appendChild(wrap);

  const readSafe = (): Insets => {
    const cs = getComputedStyle(safeProbe);
    const n = (v: string): number => Number.parseFloat(v) || 0;
    return { top: n(cs.paddingTop), right: n(cs.paddingRight), bottom: n(cs.paddingBottom), left: n(cs.paddingLeft) };
  };

  const applyLayout = (): void => {
    const layout = wrap.dataset.layout as TouchLayout;
    for (const b of buttons) {
      const show = b.spec.layouts.includes(layout);
      if (!show) releaseBtn(b); // a hidden button must never stay held
      b.el.hidden = !show;
    }
  };

  const relayout = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    wrap.style.setProperty('--u', `${unitFor(w, h)}px`);
    const safe = readSafe();
    const canvas = opts.canvasRect();
    const placed = placeButtons(w, h, safe, canvas);
    for (const p of placed) {
      const b = buttons.find((x) => x.spec.cls === p.cls);
      if (!b) continue;
      const s = b.el.style;
      s.left = `${p.x}px`;
      s.top = `${p.y}px`;
      s.width = `${p.w}px`;
      s.height = `${p.h}px`;
    }
    if (opts.above) {
      const { el } = opts.above;
      const at = spotAbove(w, h, safe, canvas, placed, opts.above);
      el.hidden = !at;
      if (at) {
        el.classList.toggle('compact', at.compact);
        Object.assign(el.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${opts.above.w}px`, height: `${at.h}px` });
      }
    }
  };

  const cancelAll = (): void => {
    padIds.clear();
    model.cancelAll();
    endStick();
    for (const b of buttons) releaseBtn(b);
    input.releaseAll();
  };

  // Whatever takes the page away from the player: forget every finger, so nothing stays held.
  window.addEventListener('blur', cancelAll);
  window.addEventListener('pagehide', cancelAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAll();
  });
  window.addEventListener('resize', relayout);
  window.visualViewport?.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(relayout, 150));

  applyLayout();

  const handle: TouchHandle = {
    get visible() {
      return !wrap.hidden;
    },
    model,
    setLayout(layout) {
      if (wrap.dataset.layout === layout) return;
      wrap.dataset.layout = layout;
      applyLayout();
    },
    show() {
      wrap.hidden = false;
      relayout();
    },
    hide() {
      wrap.hidden = true;
      cancelAll();
    },
    cancelAll,
    relayout,
    update() {
      model.update();
      // Show the fixed stick only in joystick mode while walking around.
      const stickOn = opts.steer() === 'stick' && (opts.world()?.context() ?? 'other') === 'play';
      zone.hidden = !stickOn;
      if (!stickOn && stickId !== -1) endStick();
      const m = model.mark();
      markRing.hidden = markDot.hidden = !m;
      if (m) {
        markRing.style.transform = `translate(${m.anchor.x}px, ${m.anchor.y}px)`;
        markDot.style.transform = `translate(${m.finger.x}px, ${m.finger.y}px)`;
      }
    },
    destroy() {
      wrap.remove();
    },
  };

  // Show automatically on devices whose primary pointer is a finger, or the first time anything touches the screen.
  if (opts.autoShow !== false) {
    if (window.matchMedia?.('(pointer: coarse)').matches) handle.show();
    window.addEventListener(
      'touchstart',
      () => {
        if (!handle.visible) handle.show();
      },
      { once: true, passive: true },
    );
  }
  return handle;
}
