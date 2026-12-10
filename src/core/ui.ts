// Рисование интерфейса: текст с переносами, панели 9-slice, кнопки.
import { FONT_FAMILY, FRAME_SIZE, FRAME_SLICE, ICON, ICON_SIZE } from '../assets/manifest';
import type { Point } from '../game/types';
import type { Assets } from './assets';

export interface Rect { x: number; y: number; w: number; h: number }

/** Пиксельный шрифт (если положен в public/assets/fonts) или системный моноширинный — кириллица работает в обоих. */
export const FONT_STACK = '"' + FONT_FAMILY + '", ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, monospace';

export const COLORS = {
  text: '#f4f1e6',
  dim: '#a9b4cc',
  gold: '#ffd23f',
  panel: '#1c2a4a',
  good: '#7be07b',
  bad: '#ff8a7a',
};

export const font = (size: number, bold = false): string => (bold ? 'bold ' : '') + size + 'px ' + FONT_STACK;

export const inRect = (p: Point | null, r: Rect): boolean => p !== null && p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, fnt: string): string[] {
  ctx.font = fnt;
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > maxW) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  return lines;
}

export interface TextOpts {
  size?: number;
  bold?: boolean;
  color?: string;
  align?: CanvasTextAlign;
  shadow?: boolean;
}

export function drawText(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, o: TextOpts = {}): void {
  ctx.font = font(o.size ?? 20, o.bold);
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = 'top';
  if (o.shadow) {
    ctx.fillStyle = '#0b1020';
    ctx.fillText(str, x + 2, y + 2);
  }
  ctx.fillStyle = o.color ?? COLORS.text;
  ctx.fillText(str, x, y);
}

/** Многострочный текст; возвращает высоту блока. */
export function drawParagraph(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, maxW: number, o: TextOpts & { lineHeight?: number } = {}): number {
  const lh = o.lineHeight ?? Math.round((o.size ?? 20) * 1.35);
  const lines = wrapText(ctx, str, maxW, font(o.size ?? 20, o.bold));
  lines.forEach((l, i) => drawText(ctx, l, x, y + i * lh, o));
  return lines.length * lh;
}

export function panel(ctx: CanvasRenderingContext2D, assets: Assets, r: Rect): void {
  const img = assets.get('ui_frame');
  const s = FRAME_SLICE;
  const n = FRAME_SIZE;
  const m = n - 2 * s;
  ctx.imageSmoothingEnabled = false;
  const d = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void => {
    if (dw > 0 && dh > 0) ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  };
  const { x, y, w, h } = r;
  d(0, 0, s, s, x, y, s, s);
  d(n - s, 0, s, s, x + w - s, y, s, s);
  d(0, n - s, s, s, x, y + h - s, s, s);
  d(n - s, n - s, s, s, x + w - s, y + h - s, s, s);
  d(s, 0, m, s, x + s, y, w - 2 * s, s);
  d(s, n - s, m, s, x + s, y + h - s, w - 2 * s, s);
  d(0, s, s, m, x, y + s, s, h - 2 * s);
  d(n - s, s, s, m, x + w - s, y + s, s, h - 2 * s);
  d(s, s, m, m, x + s, y + s, w - 2 * s, h - 2 * s);
}

export function drawIcon(ctx: CanvasRenderingContext2D, assets: Assets, icon: number, x: number, y: number, size = ICON_SIZE): void {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(assets.get('icons'), icon * ICON_SIZE, 0, ICON_SIZE, ICON_SIZE, x, y, size, size);
}

export function drawStars(ctx: CanvasRenderingContext2D, assets: Assets, count: number, x: number, y: number, size: number, gap = 4): void {
  for (let i = 0; i < 3; i++) drawIcon(ctx, assets, i < count ? ICON.star : ICON.starEmpty, x + i * (size + gap), y, size);
}

export function button(ctx: CanvasRenderingContext2D, assets: Assets, r: Rect, label: string, o: { hover?: boolean; size?: number; disabled?: boolean } = {}): void {
  panel(ctx, assets, r);
  if (o.hover && !o.disabled) {
    ctx.fillStyle = 'rgba(255,210,63,0.22)';
    ctx.fillRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
  }
  const size = o.size ?? 22;
  drawText(ctx, label, r.x + r.w / 2, r.y + (r.h - size) / 2 + 1, { size, bold: true, align: 'center', color: o.disabled ? COLORS.dim : o.hover ? COLORS.gold : COLORS.text });
}
