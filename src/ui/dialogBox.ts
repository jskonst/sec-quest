// Диалоговое окно: портрет, имя, печатающийся текст, варианты ответа (клавиши, мышь, тач).
import { KEYS, LOGICAL_W } from '../core/input';
import type { Game } from '../core/game';
import type { Quest } from '../game/quest';
import type { LevelData } from '../game/types';
import { COLORS, drawText, font, inRect, panel, wrapText, type Rect } from '../core/ui';

const BOX: Rect = { x: 14, y: 432, w: 932, h: 194 };
const TEXT_X = 188;
const TEXT_W = 724;
const CHARS_PER_SEC = 70;

export class DialogBox {
  private shown = 0;
  private sig = '';
  private sel = 0;
  private rects: Rect[] = [];
  private t = 0;

  constructor(private game: Game, private level: LevelData) {}

  private speakerInfo(id: string): { name: string; portrait: string } {
    const prop = this.level.props?.find((p) => p.id === id);
    if (prop) return { name: prop.name, portrait: prop.portrait ?? this.level.speakers.hero?.portrait ?? 'portrait_hero' };
    return this.level.speakers[id] ?? this.level.npcs.find((n) => n.id === id) ?? this.level.speakers.mentor;
  }

  update(dt: number, quest: Quest): void {
    const v = quest.view();
    if (!v) return;
    this.t += dt;
    const sig = v.speaker + '|' + v.text + '|' + (v.isFeedback ? 'f' : 'n') + '|' + (v.choices?.length ?? 0);
    if (sig !== this.sig) {
      this.sig = sig;
      this.shown = 0;
      this.sel = 0;
      this.rects = [];
    }
    this.shown = Math.min(v.text.length, this.shown + dt * CHARS_PER_SEC);
    const typed = this.shown >= v.text.length;
    const inp = this.game.input;
    const n = v.choices?.length ?? 0;

    if (typed && n > 0) {
      if (inp.wasPressed(KEYS.up)) this.sel = (this.sel + n - 1) % n;
      if (inp.wasPressed(KEYS.down)) this.sel = (this.sel + 1) % n;
      for (let i = 0; i < n; i++) if (inp.codePressed('Digit' + (i + 1)) || inp.codePressed('Numpad' + (i + 1))) return quest.choose(i);
      const ptr = inp.pointer;
      this.rects.forEach((r, i) => {
        if (inp.pointer && inRect(ptr, r)) this.sel = i;
      });
    }

    const click = inp.takeClick();
    if (click) {
      if (!typed) {
        this.shown = v.text.length;
        return;
      }
      if (n > 0) {
        const hit = this.rects.findIndex((r) => inRect(click, r));
        if (hit >= 0) quest.choose(hit);
        return;
      }
      return quest.advance();
    }
    if (inp.wasPressed(KEYS.confirm)) {
      if (!typed) this.shown = v.text.length;
      else if (n > 0) quest.choose(this.sel);
      else quest.advance();
    }
  }

  render(ctx: CanvasRenderingContext2D, quest: Quest): void {
    const v = quest.view();
    if (!v) return;
    const a = this.game.assets;
    ctx.fillStyle = 'rgba(8,12,24,0.38)';
    ctx.fillRect(0, 0, LOGICAL_W, 640);

    // текстовая панель
    panel(ctx, a, BOX);
    const info = this.speakerInfo(v.speaker);
    panel(ctx, a, { x: 28, y: 452, w: 140, h: 154 - 6 });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(a.get(info.portrait), 0, 0, 64, 64, 34, 464, 128, 128);
    const nameColor = v.isFeedback ? COLORS.gold : COLORS.good;
    drawText(ctx, info.name + (v.isFeedback ? ' подсказывает' : ''), TEXT_X, 448, { size: 20, bold: true, color: nameColor });

    let size = 23;
    let lines = wrapText(ctx, v.text, TEXT_W, font(size));
    if (lines.length > 4) {
      size = 20;
      lines = wrapText(ctx, v.text, TEXT_W, font(size));
    }
    const lh = Math.round(size * 1.4);
    let left = Math.floor(this.shown);
    lines.forEach((line, i) => {
      if (left <= 0) return;
      const part = line.slice(0, left);
      left -= line.length + 1;
      drawText(ctx, part, TEXT_X, 482 + i * lh, { size });
    });

    const typed = this.shown >= v.text.length;
    if (typed && !v.choices) {
      const by = 596 + Math.round(Math.sin(this.t * 8) * 2);
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(900, by);
      ctx.lineTo(920, by);
      ctx.lineTo(910, by + 12);
      ctx.fill();
      drawText(ctx, this.game.input.touch ? 'тапни' : 'Enter / E', 880, 598, { size: 13, align: 'right', color: COLORS.dim });
    }

    // варианты ответа — над текстовой панелью
    this.rects = [];
    if (typed && v.choices) {
      const bw = 724;
      const bx = 220;
      const heights = v.choices.map((c) => wrapText(ctx, c, bw - 64, font(20)).length * 26 + 18);
      let y = BOX.y - 10 - heights.reduce((s, h) => s + h + 10, 0) + 10;
      v.choices.forEach((c, i) => {
        const r: Rect = { x: bx, y, w: bw, h: heights[i] };
        this.rects.push(r);
        const sel = i === this.sel;
        ctx.fillStyle = sel ? '#33477a' : '#1c2a4a';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = sel ? COLORS.gold : '#6a7fb0';
        ctx.lineWidth = sel ? 4 : 2;
        ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        ctx.fillStyle = sel ? COLORS.gold : '#6a7fb0';
        ctx.fillRect(r.x + 10, r.y + r.h / 2 - 14, 28, 28);
        drawText(ctx, String(i + 1), r.x + 24, r.y + r.h / 2 - 10, { size: 20, bold: true, align: 'center', color: '#0b1020' });
        wrapText(ctx, c, bw - 64, font(20)).forEach((line, k) => drawText(ctx, line, r.x + 52, r.y + 9 + k * 26, { size: 20, color: sel ? '#ffffff' : COLORS.text }));
        y += heights[i] + 10;
      });
    }
  }
}
