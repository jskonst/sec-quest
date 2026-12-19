import { ICON, MARKER_SIZE } from '../assets/manifest';
import { KEYS, LOGICAL_W } from '../core/input';
import type { Game, Scene } from '../core/game';
import { COLORS, button, drawIcon, drawParagraph, drawStars, drawText, inRect, panel, type Rect } from '../core/ui';

const BACK: Rect = { x: 836, y: 14, w: 112, h: 44 };
const RESET: Rect = { x: 640, y: 14, w: 188, h: 44 };
const PLAY: Rect = { x: 744, y: 506, w: 184, h: 60 };

export class LevelSelectScene implements Scene {
  private sel = 0;
  private t = 0;
  private resetArmed = 0; // секунды, пока кнопка «Точно?» активна
  private toast = '';
  private toastT = 0;
  constructor(private game: Game) {}

  enter(): void {
    this.t = 0;
    this.resetArmed = 0;
    const locs = this.game.locations;
    // выбрать первую открытую непройденную локацию, иначе последнюю открытую
    let idx = locs.findIndex((l) => this.game.progress.isUnlocked(l, locs) && !this.game.progress.get(l.id).completed);
    if (idx < 0) {
      for (let i = locs.length - 1; i >= 0; i--) {
        if (this.game.progress.isUnlocked(locs[i], locs)) {
          idx = i;
          break;
        }
      }
    }
    this.sel = Math.max(0, idx);
  }

  private unlocked(i: number): boolean {
    return this.game.progress.isUnlocked(this.game.locations[i], this.game.locations);
  }

  private activate(i: number): void {
    const loc = this.game.locations[i];
    if (this.unlocked(i)) this.game.go('level', { locationId: loc.id });
    else this.say(loc.status === 'available' ? 'Сначала пройди предыдущую локацию!' : 'Эта локация скоро появится!');
  }

  private say(msg: string): void {
    this.toast = msg;
    this.toastT = 2.2;
  }

  update(dt: number): void {
    this.t += dt;
    this.toastT = Math.max(0, this.toastT - dt);
    this.resetArmed = Math.max(0, this.resetArmed - dt);
    const inp = this.game.input;
    const n = this.game.locations.length;
    if (inp.wasPressed(KEYS.left) || inp.wasPressed(KEYS.up)) this.sel = (this.sel + n - 1) % n;
    if (inp.wasPressed(KEYS.right) || inp.wasPressed(KEYS.down)) this.sel = (this.sel + 1) % n;
    if (inp.wasPressed(KEYS.confirm)) this.activate(this.sel);
    if (inp.wasPressed(KEYS.back)) this.game.go('title');

    const click = inp.takeClick();
    if (!click) return;
    if (inRect(click, BACK)) return this.game.go('title');
    if (inRect(click, RESET)) {
      if (this.resetArmed > 0) {
        this.game.progress.reset();
        this.resetArmed = 0;
        this.say('Прогресс сброшен');
      } else this.resetArmed = 3;
      return;
    }
    if (inRect(click, PLAY) && this.unlocked(this.sel)) return this.activate(this.sel);
    const locs = this.game.locations;
    for (let i = 0; i < locs.length; i++) {
      const m = locs[i].marker;
      if (Math.abs(click.x - m.x) <= 40 && Math.abs(click.y - m.y) <= 44) {
        if (this.sel === i) this.activate(i);
        else this.sel = i;
        return;
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const g = this.game;
    const a = g.assets;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(a.get('map_world'), 0, 0, LOGICAL_W, 640);

    panel(ctx, a, { x: 14, y: 14, w: 330, h: 44 });
    drawText(ctx, 'Выбери локацию', 30, 25, { size: 22, bold: true, color: COLORS.gold });
    const p = g.input.pointer;
    button(ctx, a, RESET, this.resetArmed > 0 ? 'Точно сбросить?' : 'Сбросить прогресс', { hover: inRect(p, RESET), size: 16 });
    button(ctx, a, BACK, '← Назад', { hover: inRect(p, BACK), size: 18 });

    const locs = g.locations;
    // маркеры
    locs.forEach((loc, i) => {
      const open = this.unlocked(i);
      const prog = g.progress.get(loc.id);
      const m = loc.marker;
      const bob = i === this.sel ? Math.round(Math.sin(this.t * 6) * 3) : 0;
      if (i === this.sel) {
        ctx.fillStyle = 'rgba(255,210,63,0.45)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 40 + Math.round(Math.sin(this.t * 6) * 2), 0, Math.PI * 2);
        ctx.fill();
      }
      const src = open ? a.get('markers') : a.gray('markers');
      ctx.drawImage(src, loc.icon * MARKER_SIZE, 0, MARKER_SIZE, MARKER_SIZE, m.x - 32, m.y - 32 + bob, MARKER_SIZE, MARKER_SIZE);
      if (!open) drawIcon(ctx, a, ICON.lock, m.x - 16, m.y - 12 + bob);
      if (prog.completed) {
        drawIcon(ctx, a, ICON.flag, m.x + 14, m.y - 46);
        drawStars(ctx, a, prog.stars, m.x - 27, m.y + 30, 18, 0);
      }
      // подпись
      const label = loc.order + '. ' + loc.title;
      ctx.font = 'bold 15px monospace';
      const w = Math.max(ctx.measureText(label).width, 70) + 16;
      const ly = m.y + (prog.completed ? 50 : 34);
      ctx.fillStyle = open ? 'rgba(11,16,32,0.85)' : 'rgba(40,44,56,0.85)';
      ctx.fillRect(m.x - w / 2, ly, w, open ? 22 : 40);
      drawText(ctx, label, m.x, ly + 3, { size: 15, bold: true, align: 'center', color: open ? COLORS.text : COLORS.dim });
      if (!open) drawText(ctx, loc.status === 'available' ? 'Закрыто' : 'Скоро', m.x, ly + 21, { size: 14, align: 'center', color: COLORS.gold });
      if (i === this.sel) drawIcon(ctx, a, ICON.cursor, m.x - 16, m.y - 70 + bob * 2);
    });

    // информационная панель
    const loc = locs[this.sel];
    const open = this.unlocked(this.sel);
    const prog = g.progress.get(loc.id);
    panel(ctx, a, { x: 14, y: 480, w: 932, h: 146 });
    drawText(ctx, loc.order + '. ' + loc.title, 34, 496, { size: 28, bold: true, color: COLORS.gold });
    drawText(ctx, 'Тема: ' + loc.theme, 34, 534, { size: 18, color: COLORS.dim });
    drawParagraph(ctx, loc.teaser, 34, 560, 680, { size: 19 });
    if (open) {
      button(ctx, a, PLAY, prog.completed ? 'Ещё раз' : 'Играть', { hover: inRect(p, PLAY), size: 26 });
      if (prog.completed) drawStars(ctx, a, prog.stars, PLAY.x + 40, PLAY.y - 40, 32, 8);
    } else {
      drawIcon(ctx, a, ICON.lock, PLAY.x + 20, PLAY.y + 10);
      drawText(ctx, loc.status === 'available' ? 'Закрыто' : 'Скоро', PLAY.x + 64, PLAY.y + 14, { size: 26, bold: true, color: COLORS.gold });
      if (loc.status === 'available') drawText(ctx, 'Сначала пройди предыдущую', PLAY.x + 92, PLAY.y + 50, { size: 13, align: 'center', color: COLORS.dim });
    }
    if (this.toastT > 0) {
      panel(ctx, a, { x: 300, y: 80, w: 360, h: 48 });
      drawText(ctx, this.toast, 480, 94, { size: 18, align: 'center' });
    }
  }
}
