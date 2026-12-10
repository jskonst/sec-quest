// SEC//QUEST — JRPG по информационной безопасности.
// Каркас MVP: заглушка канваса + игровая петля. Тайл-движение, диалоги, бой — по мере развития.

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

interface Vec { x: number; y: number }

const TILE = 32;
const player: Vec & { moving: boolean } = { x: 15, y: 10, moving: false };

// Временная «карта» — сетка оттенков, заменю на Tiled JSON.
function drawMap(): void {
  for (let y = 0; y < canvas.height / TILE; y++) {
    for (let x = 0; x < canvas.width / TILE; x++) {
      const shade = (x + y) % 2 === 0 ? '#141922' : '#10151d';
      ctx.fillStyle = shade;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    }
  }
}

function drawPlayer(): void {
  ctx.fillStyle = '#58a6ff';
  ctx.fillRect(player.x * TILE, player.y * TILE, TILE, TILE);
  ctx.fillStyle = '#0b0e14';
  ctx.font = '18px monospace';
  ctx.fillText('🐙', player.x * TILE + 6, player.y * TILE + 22);
}

function loop(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMap();
  drawPlayer();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e: KeyboardEvent) => {
  const step = 1;
  if (e.key === 'ArrowUp' || e.key === 'w') player.y = Math.max(0, player.y - step);
  if (e.key === 'ArrowDown' || e.key === 's') player.y = Math.min(19, player.y + step);
  if (e.key === 'ArrowLeft' || e.key === 'a') player.x = Math.max(0, player.x - step);
  if (e.key === 'ArrowRight' || e.key === 'd') player.x = Math.min(29, player.x + step);
});

loop();
