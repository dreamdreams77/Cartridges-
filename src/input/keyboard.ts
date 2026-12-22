import type { InputManager } from './manager';
import type { KeyBindings } from './bindings';

/** Wire keyboard events to the input manager. Returns a detach function. */
export function attachKeyboard(target: Window | HTMLElement, input: InputManager, bindings: () => KeyBindings): () => void {
  const onDown = (e: Event): void => {
    const ev = e as KeyboardEvent;
    // Ctrl+R, Cmd+Option+I, Alt+Left: those belong to the browser, not the game. A Mac also never
    // reports letting go of a key while Cmd is down, so forget what was held when it goes down.
    if (ev.ctrlKey || ev.metaKey || ev.altKey) {
      if (ev.metaKey) input.releaseAll();
      return;
    }
    const action = bindings()[ev.code];
    if (!action) return;
    // Keep the page from scrolling or tabbing away while playing.
    ev.preventDefault();
    if (!ev.repeat) input.press(action);
  };
  const onUp = (e: Event): void => {
    const ev = e as KeyboardEvent;
    const action = bindings()[ev.code];
    if (!action) return;
    ev.preventDefault();
    input.release(action);
  };
  const onBlur = (): void => input.releaseAll();

  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  window.addEventListener('blur', onBlur);
  return () => {
    target.removeEventListener('keydown', onDown);
    target.removeEventListener('keyup', onUp);
    window.removeEventListener('blur', onBlur);
  };
}
