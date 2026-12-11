import { ICON } from '../assets/manifest';
import { KEYS, LOGICAL_W } from '../core/input';
import type { Game, Scene } from '../core/game';
import { COLORS, button, drawIcon, drawParagraph, drawText, font, inRect, panel, wrapText, type Rect } from '../core/ui';

export interface ResultParams {
  locationId: string;
  title: string;
  rules: string[];
  stars: 1 | 2 | 3;
  mistakes: number;
}

const MAP: Rect = { x: 220, y: 556, w: 240, h: 56 };
const AGAIN: Rect = { x: 500, y: 556, w: 240, h: 56 };

const MESSAGES: Record<number, string> = {
  3: 'Ни одной ошибки! Ты настоящий мастер безопасности!',
  2: 'Отлично! Ты почти не ошибался.',
  1: 'Ты справился! Пройди ещё раз, чтобы получить больше звёзд.',
};

export class ResultScene implements Scene {
  private p: ResultParams | null = null;
  private t = 0;
  constructor(private game: Game) {}

  enter(params?: unknown): void {
    this.p = params as ResultParams;
    this.t = 0;
    this.game.progress.record(this.p.locationId, this.p.stars);
  }

  update(dt: number): void {
    this.t += dt;
    const inp = this.game.input;
    if (inp.wasPressed(KEYS.back) || inp.wasPressed(KEYS.confirm)) this.game.go('levelSelect');
    const click = inp.takeClick();
    if (!click || !this.p) return;
    if (inRect(click, MAP)) this.game.go('levelSelect');
    else if (inRect(click, AGAIN)) this.game.go('level', { locationId: this.p.locationId });
  }

  render(ctx: CanvasRenderingContext2D): void {
    const p = this.p;
    if (!p) return;
    const a = this.game.assets;
    ctx.fillStyle = '#2a3f6a';
    ctx.fillRect(0, 0, LOGICAL_W, 640);
    ctx.fillStyle = '#34507f';
    for (let y = 0; y < 640; y += 32) for (let x = (y / 32) % 2 ? 0 : 32; x < LOGICAL_W; x += 64) ctx.fillRect(x, y, 32, 32);

    panel(ctx, a, { x: 120, y: 24, w: 720, h: 600 });
    drawText(ctx, 'Карточка безопасности', 480, 46, { size: 34, bold: true, align: 'center', color: COLORS.gold });
    drawText(ctx, 'Локация: ' + p.title, 480, 92, { size: 20, align: 'center', color: COLORS.dim });

    // звёзды появляются по очереди (сверху, чтобы правилам хватило места)
    const shown = Math.min(3, Math.floor(this.t / 0.35));
    for (let i = 0; i < 3; i++) {
      const on = i < shown;
      const pop = on ? Math.max(0, 1 - (this.t - i * 0.35) * 4) : 0;
      const size = 44 + Math.round(pop * 10);
      drawIcon(ctx, a, on && i < p.stars ? ICON.star : ICON.starEmpty, 480 - 76 + i * 54 - (size - 44) / 2, 122 - (size - 44) / 2, size);
    }
    drawText(ctx, MESSAGES[p.stars] + '  Ошибок: ' + p.mistakes, 480, 174, { size: 16, align: 'center', color: COLORS.text });

    // правила: шрифт уменьшается, если их много или они длинные
    const top = 210;
    const bottom = MAP.y - 14;
    let size = 20;
    let lh = 26;
    const height = (sz: number, l: number): number =>
      p.rules.reduce((s, r) => s + Math.max(28, wrapText(ctx, r, 600, font(sz)).length * l) + 12, 0) - 12;
    while (size > 14 && height(size, lh) > bottom - top) {
      size -= 1;
      lh = Math.round(size * 1.3);
    }
    let y = top;
    p.rules.forEach((rule, i) => {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(156, y + 1, 26, 26);
      drawText(ctx, String(i + 1), 169, y + 4, { size: 18, bold: true, align: 'center', color: '#0b1020' });
      y += Math.max(28, drawParagraph(ctx, rule, 200, y + 2, 600, { size, lineHeight: lh })) + 12;
    });

    const ptr = this.game.input.pointer;
    button(ctx, a, MAP, 'На карту', { hover: inRect(ptr, MAP), size: 22 });
    button(ctx, a, AGAIN, 'Сыграть ещё раз', { hover: inRect(ptr, AGAIN), size: 20 });
  }
}
