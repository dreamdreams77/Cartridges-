import './style.css';
import { Game } from './game';
import { TitleScene } from './scenes/title';

const canvas = document.getElementById('game') as HTMLCanvasElement | null;
const app = document.getElementById('app');
if (!canvas || !app) throw new Error('Cartridge Zero: missing #game canvas or #app container');

const game = new Game(canvas, app);
game.start(new TitleScene());

// Handy for debugging and automated screenshots. Not part of the game API.
(window as unknown as { __game: Game }).__game = game;
