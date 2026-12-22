import './style.css';
import { Game } from './game';
import { TitleScene } from './scenes/title';
import { WorldScene } from './scenes/world';
import { WORLD_CONTENT } from './content';
import { SAVE_VERSION } from './save/store';
import { consoleGreeting, createDevApi } from './dev/console';

const canvas = document.getElementById('game') as HTMLCanvasElement | null;
const app = document.getElementById('app');
if (!canvas || !app) throw new Error('Cartridge Zero: missing #game canvas or #app container');

const game = new Game(canvas, app);
game.start(new TitleScene());

// Handy for debugging and automated screenshots. Not part of the game API.
(window as unknown as { __game: Game }).__game = game;

// Developer console: open the browser console and type cz.help().
const cz = createDevApi({
  content: WORLD_CONTENT,
  recorder: game.recorder,
  world: () => game.scenes.find(WorldScene)?.world ?? null,
  replay: (rec) => {
    game.scenes.find(WorldScene)?.save();
    game.scenes.replace(new WorldScene({ save: { version: SAVE_VERSION, savedAt: 0, playTicks: 0, world: rec.start }, ephemeral: true }));
    // Then back to the real game. The replayed world never saves, so nobody should be left playing in it.
    game.playFrames(rec.frames, () => {
      const slot = game.saves.read(0);
      game.scenes.replace(slot.kind === 'ok' ? new WorldScene({ save: slot.data }) : new TitleScene());
    });
  },
});
(window as unknown as { cz: typeof cz }).cz = cz;
console.log(...consoleGreeting());

// Offline play: cache the game after the first visit. Only on a real web origin
// (not file:// and not the dev server, where a stale cache would be a nuisance).
if (import.meta.env.PROD && !import.meta.env.VITE_SINGLE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Not fatal: the game works online either way.
    });
  });
}
