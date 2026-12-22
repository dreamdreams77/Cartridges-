import type { Action } from './actions';

/** KeyboardEvent.code -> action. Several keys may map to one action. */
export type KeyBindings = Record<string, Action>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyZ: 'confirm',
  Enter: 'confirm',
  Space: 'confirm',
  KeyX: 'cancel',
  Escape: 'menu',
  KeyJ: 'attack',
  KeyK: 'dodge',
  ShiftLeft: 'dodge',
  ShiftRight: 'dodge',
  KeyL: 'guard',
  KeyI: 'special',
  KeyE: 'chip',
  KeyQ: 'prev',
  KeyR: 'next',
  Tab: 'menu',
};

export const BINDINGS_STORAGE_KEY = 'cz.bindings.v1';

export function loadBindings(storage?: Pick<Storage, 'getItem'>): KeyBindings {
  try {
    const raw = storage?.getItem(BINDINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEY_BINDINGS };
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') return { ...DEFAULT_KEY_BINDINGS, ...(parsed as KeyBindings) };
  } catch {
    /* fall through to defaults */
  }
  return { ...DEFAULT_KEY_BINDINGS };
}
