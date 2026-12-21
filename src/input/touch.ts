import type { Action } from './actions';
import type { InputManager } from './manager';
import { stickVector } from './stick';

/** 'basic' shows only A, B and menu. 'full' adds guard, special, chip and hero swap (for combat). */
export type TouchLayout = 'basic' | 'full';

export interface TouchHandle {
  setLayout(layout: TouchLayout): void;
  show(): void;
  hide(): void;
  readonly visible: boolean;
  destroy(): void;
}

interface ButtonSpec {
  label: string;
  title: string;
  actions: Action[];
  cls: string;
}

/**
 * On touch screens the A button is context sensitive: it sends both
 * `confirm` and `attack`, and the world decides which one it means (talking
 * wins if someone is in reach). B does the same for `cancel` and `dodge`.
 */
const BUTTONS: ButtonSpec[] = [
  { label: 'A', title: 'Action', actions: ['confirm', 'attack'], cls: 'tc-a' },
  { label: 'B', title: 'Dodge', actions: ['cancel', 'dodge'], cls: 'tc-b' },
  { label: 'G', title: 'Guard', actions: ['guard'], cls: 'tc-g' },
  { label: 'S', title: 'Special', actions: ['special'], cls: 'tc-s' },
  { label: 'C', title: 'Chip', actions: ['chip'], cls: 'tc-c' },
  { label: '<', title: 'Previous hero', actions: ['prev'], cls: 'tc-prev' },
  { label: '>', title: 'Next hero', actions: ['next'], cls: 'tc-next' },
  { label: '=', title: 'Menu', actions: ['menu'], cls: 'tc-menu' },
];

const STICK_RADIUS = 46;

export function attachTouch(root: HTMLElement, input: InputManager, opts: { autoShow?: boolean } = {}): TouchHandle {
  const wrap = document.createElement('div');
  wrap.className = 'tc';
  wrap.hidden = true;
  wrap.dataset.layout = 'basic';
  wrap.setAttribute('aria-hidden', 'true');

  const zone = document.createElement('div');
  zone.className = 'tc-zone';
  const base = document.createElement('div');
  base.className = 'tc-stick';
  const thumb = document.createElement('div');
  thumb.className = 'tc-thumb';
  base.appendChild(thumb);
  base.hidden = true;
  wrap.append(zone, base);

  let stickId = -1;
  let ox = 0;
  let oy = 0;

  const moveThumb = (dx: number, dy: number): void => {
    const len = Math.hypot(dx, dy);
    const k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
    thumb.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  };

  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== -1) return;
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
  const endStick = (e: PointerEvent): void => {
    if (e.pointerId !== stickId) return;
    stickId = -1;
    base.hidden = true;
    input.setStick(0, 0);
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);

  for (const spec of BUTTONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tc-btn ${spec.cls}`;
    b.textContent = spec.label;
    b.title = spec.title;
    b.setAttribute('aria-label', spec.title);
    let id = -1;
    b.addEventListener('pointerdown', (e) => {
      if (id !== -1) return;
      id = e.pointerId;
      b.setPointerCapture(e.pointerId);
      b.classList.add('down');
      for (const a of spec.actions) input.press(a);
      e.preventDefault();
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      id = -1;
      b.classList.remove('down');
      for (const a of spec.actions) input.release(a);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    wrap.appendChild(b);
  }

  root.appendChild(wrap);

  const handle: TouchHandle = {
    get visible() {
      return !wrap.hidden;
    },
    setLayout(layout) {
      wrap.dataset.layout = layout;
    },
    show() {
      wrap.hidden = false;
    },
    hide() {
      wrap.hidden = true;
      input.releaseAll();
    },
    destroy() {
      wrap.remove();
    },
  };

  // Show automatically on devices whose primary pointer is a finger, or the
  // first time anything touches the screen.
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
