import { ICON, ICON_SIZE } from '../assets/manifest';
import { KEYS, LOGICAL_H, LOGICAL_W } from '../core/input';
import type { Game, Scene } from '../core/game';
import { COLORS, button, drawText, inRect, type Rect } from '../core/ui';

const PLAY: Rect = { x: 380, y: 372, w: 200, h: 60 };

export class TitleScene implements Scene {
  private t = 0;
  constructor(private game: Game) {}

  enter(): void {
    this.t = 0;
  }

  update(dt: number): void {
    this.t += dt;
    const inp = this.game.input;
    if (inp.wasPressed(KEYS.confirm)) this.game.go('levelSelect');
    const click = inp.takeClick();
    if (click) this.game.go('levelSelect');
  }

  render(ctx: CanvasRenderingContext2D): void {
    const a = this.game.assets;
    // небо полосами
    const sky = ['#6cc3f0', '#7fcdf3', '#92d6f6', '#a8dff8', '#c2e8fa'];
    sky.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * 80, LOGICAL_W, 80);
    });
    // облака
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 280 + this.t * 12) % (LOGICAL_W + 160)) - 120;
      const y = 40 + i * 26;
      ctx.fillRect(x, y, 96, 16);
      ctx.fillRect(x + 16, y - 12, 56, 14);
      ctx.fillRect(x + 8, y + 16, 72, 8);
    }
    // холмы и город
    ctx.fillStyle = '#4fa24a';
    for (let x = 0; x < LOGICAL_W; x += 8) ctx.fillRect(x, 470 + Math.round(Math.sin(x / 70) * 14), 8, 200);
    const cols = ['#e6d6a8', '#d9b8a0', '#c9d6e6', '#e6c8a8'];
    for (let i = 0; i < 12; i++) {
      const w = 56 + ((i * 37) % 40);
      const h = 70 + ((i * 53) % 90);
      const x = 20 + i * 78;
      ctx.fillStyle = cols[i % 4];
      ctx.fillRect(x, 470 - h + Math.round(Math.sin(x / 70) * 14), w, h);
      ctx.fillStyle = '#9fd2ec';
      for (let r = 0; r < Math.floor(h / 28); r++) for (let q = 0; q < 2; q++) ctx.fillRect(x + 10 + q * 22, 470 - h + 14 + r * 26 + Math.round(Math.sin(x / 70) * 14), 10, 12);
    }
    // дорожка и герой, который идёт на месте
    ctx.fillStyle = '#d9bf86';
    ctx.fillRect(0, 548, LOGICAL_W, 56);
    ctx.fillStyle = '#c4a870';
    for (let x = -((this.t * 60) % 48); x < LOGICAL_W; x += 48) ctx.fillRect(x, 572, 24, 6);
    const frame = [0, 1, 2, 1][Math.floor(this.t * 6) % 4];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(a.get('hero'), frame * 32, 2 * 32, 32, 32, 464, 480, 96, 96);

    // логотип
    ctx.drawImage(a.get('logo'), (LOGICAL_W - 480) / 2, 70, 480, 96);
    drawText(ctx, 'Пиксельная игра о личной безопасности', LOGICAL_W / 2, 196, { size: 24, bold: true, align: 'center', shadow: true });
    drawText(ctx, 'для ребят 10–13 лет', LOGICAL_W / 2, 228, { size: 20, align: 'center', shadow: true });

    const hover = inRect(this.game.input.pointer, PLAY);
    button(ctx, a, PLAY, 'Играть', { hover, size: 28 });
    ctx.drawImage(a.get('icons'), ICON.phone * ICON_SIZE, 0, ICON_SIZE, ICON_SIZE, PLAY.x - 44, PLAY.y + 14, 32, 32);
    if (Math.floor(this.t * 2) % 2 === 0) drawText(ctx, 'Нажми Enter или тапни по экрану', LOGICAL_W / 2, 446, { size: 18, align: 'center', color: COLORS.text, shadow: true });
    drawText(ctx, 'По мотивам беседы волонтёров-поисковиков «Безопасность — это просто»', LOGICAL_W / 2, LOGICAL_H - 40, { size: 14, align: 'center', color: '#0b1020' });
    // оговорка: небольшая и приглушённая, внизу экрана
    drawText(ctx, 'Неофициальная игра по мотивам беседы о безопасности для детей', LOGICAL_W / 2, LOGICAL_H - 18, { size: 12, align: 'center', color: 'rgba(11,16,32,0.6)' });
  }
}
