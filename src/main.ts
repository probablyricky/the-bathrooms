import './style.css';
import { Game } from './core/Game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const app = document.getElementById('app') as HTMLElement;
const game = new Game(canvas, app);
game.start();

if (import.meta.env.DEV) {
  (window as unknown as { game: Game }).game = game;
}
