import './style.css';
import { Game } from './game/game';

const root = document.getElementById('app');
if (!root) throw new Error('#app not found');
const game = new Game(root);
game.start();
