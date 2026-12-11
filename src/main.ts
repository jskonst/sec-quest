// SEC//QUEST — пиксельная RPG о личной безопасности для детей 10–13 лет.
// Точка входа: загрузка графики, сцены title → levelSelect → level → result.
import { Assets } from './core/assets';
import { Game } from './core/game';
import { setupMusic } from './core/music';
import { LevelScene } from './scenes/level';
import { LevelSelectScene } from './scenes/levelSelect';
import { ResultScene } from './scenes/result';
import { TitleScene } from './scenes/title';

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '24px monospace';
  ctx.fillStyle = '#c9d1d9';
  ctx.fillText('Загрузка…', 20, 40);

  const assets = await Assets.load(import.meta.env.BASE_URL);
  const game = new Game(canvas, assets);
  game.register('title', new TitleScene(game));
  game.register('levelSelect', new LevelSelectScene(game));
  game.register('level', new LevelScene(game));
  game.register('result', new ResultScene(game));
  // Для отладки и скриншотов: ?scene=levelSelect
  const wanted = new URLSearchParams(location.search).get('scene');
  game.go(wanted === 'levelSelect' ? 'levelSelect' : wanted === 'level' ? 'level' : 'title', { locationId: 'city' }, true);
  game.start();
  setupMusic(import.meta.env.BASE_URL, canvas);
  (window as unknown as { __game: Game }).__game = game;
}

void boot();
