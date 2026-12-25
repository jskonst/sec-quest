// Диалоговое окно: портрет, имя, печатающийся текст, варианты ответа (клавиши, мышь, тач).
import { KEYS } from '../core/input';
import type { Game } from '../core/game';
import type { DialogView, Quest } from '../game/quest';
import type { LevelData } from '../game/types';
import { COLORS, drawText, font, inRect, panel, wrapText, type Rect } from '../core/ui';

const BOX: Rect = { x: 14, y: 432, w: 932, h: 194 };
const TEXT_X = 188;
const TEXT_W = 724;
const CHARS_PER_SEC = 70;

const PORTRAIT_CSS = `
@media (max-width:720px) and (orientation:portrait){
body.sq-dialog-open{align-items:flex-start}
body.sq-dialog-open #music-toggle{top:max(12px,env(safe-area-inset-top));bottom:auto;z-index:21}
.sq-dialog{position:fixed;z-index:20;inset:auto 0 0;box-sizing:border-box;max-height:70vh;max-height:70dvh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y pinch-zoom;padding:16px 14px max(16px,env(safe-area-inset-bottom));border:1px solid #7188b9;border-radius:16px 16px 0 0;color:#f7f4e8;background:#182544;font:16px/1.5 system-ui,sans-serif;box-shadow:0 -8px 24px #0b102080}
.sq-dialog h2{color:#ffda63;font-size:20px;line-height:1.2;margin:0 0 8px}
.sq-dialog-header{display:flex;gap:12px;align-items:center;margin-bottom:8px}
.sq-dialog-portrait{width:80px;height:80px;flex:none;image-rendering:pixelated;border:1px solid #7188b9;border-radius:8px;background:#233660}
.sq-dialog.sq-consequence{background:#232840;border-color:#909bc1}
.sq-dialog.sq-consequence h2{color:#ffe49e}
.sq-dialog p{margin:0 0 14px;white-space:pre-line;overflow-wrap:anywhere}
.sq-dialog-actions{display:grid;gap:8px}
.sq-dialog button{width:100%;min-height:48px;box-sizing:border-box;padding:10px 12px;border:1px solid #859cca;border-radius:8px;background:#233660;color:#f7f4e8;font:inherit;text-align:left;overflow-wrap:anywhere;cursor:pointer}
.sq-dialog button:only-child{color:#0b1020;background:#ffda63;font-weight:700}
.sq-dialog button:focus-visible,.sq-dialog h2:focus-visible{outline:3px solid #ffda63;outline-offset:2px}
.sq-dialog button:only-child:focus-visible{outline-color:#a3edbd}
}`;

export class DialogBox {
  private shown = 0;
  private sig = '';
  private sel = 0;
  private rects: Rect[] = [];
  private t = 0;
  private readonly portraitMode = window.matchMedia('(max-width: 720px) and (orientation: portrait)');
  private portrait: HTMLElement | null = null;
  private portraitKey = '';
  private previousInert = false;
  private consequenceFade = 0;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private game: Game, private level: LevelData) {}

  private speakerInfo(id: string): { name: string; portrait: string } {
    const prop = this.level.props?.find((p) => p.id === id);
    if (prop) return { name: prop.name, portrait: prop.portrait ?? this.level.speakers.hero?.portrait ?? 'portrait_hero' };
    return this.level.speakers[id] ?? this.level.npcs.find((n) => n.id === id) ?? this.level.speakers.mentor;
  }

  dispose(): void { this.hidePortrait(); }

  private hidePortrait(): void {
    if (!this.portrait) return;
    const hadFocus = this.portrait.contains(document.activeElement);
    this.portrait.remove();
    this.portrait = null;
    this.portraitKey = '';
    this.game.canvas.inert = this.previousInert;
    document.body.classList.remove('sq-dialog-open');
    if (hadFocus && !this.previousInert) this.game.canvas.focus({ preventScroll: true });
  }

  private renderPortrait(quest: Quest): void {
    const v: DialogView | null = quest.view();
    if (!v) { this.hidePortrait(); return; }
    const key = JSON.stringify([v.speaker, v.text, v.choices, v.isFeedback, v.consequence, v.portrait, v.mobilePortrait]);
    if (this.portrait && key === this.portraitKey) return;
    if (!document.getElementById('sq-dialog-style')) {
      const style = document.createElement('style');
      style.id = 'sq-dialog-style';
      style.textContent = PORTRAIT_CSS;
      document.head.append(style);
    }
    if (!this.portrait) {
      this.portrait = document.createElement('section');
      this.portrait.className = 'sq-dialog';
      this.portrait.setAttribute('aria-labelledby', 'sq-dialog-speaker');
      this.previousInert = this.game.canvas.inert;
      this.game.canvas.inert = true;
      document.body.classList.add('sq-dialog-open');
      document.body.append(this.portrait);
      this.sig = '';
    }
    const sheet = this.portrait;
    this.portraitKey = key;
    const heading = document.createElement('h2');
    heading.id = 'sq-dialog-speaker';
    heading.tabIndex = -1;
    heading.setAttribute('aria-describedby', 'sq-dialog-line');
    const info = this.speakerInfo(v.speaker);
    heading.textContent = v.consequence ? 'Возможное последствие' : info.name + (v.isFeedback ? ' подсказывает' : '');
    sheet.classList.toggle('sq-consequence', Boolean(v.consequence));
    let header: HTMLElement = heading;
    {
      header = document.createElement('div');
      header.className = 'sq-dialog-header';
      const portrait = document.createElement('canvas');
      portrait.width = portrait.height = 64;
      portrait.className = 'sq-dialog-portrait';
      portrait.setAttribute('aria-hidden', 'true');
      const ctx = portrait.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.game.assets.get(v.portrait ?? info.portrait), 0, 0, 64, 64);
      header.append(portrait, heading);
    }
    const line = document.createElement('p');
    line.id = 'sq-dialog-line';
    line.textContent = v.text;
    const actions = document.createElement('div');
    actions.className = 'sq-dialog-actions';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', v.choices?.length ? 'Варианты ответа' : 'Действие');
    const buttons = (v.choices?.length ? v.choices : [v.consequence ? 'К правилу безопасности' : 'Продолжить']).map((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        if (!button.isConnected || this.portrait !== sheet) return;
        if (v.choices?.length) quest.choose(index);
        else quest.advance();
        this.portraitKey = '';
        this.renderPortrait(quest);
      });
      return button;
    });
    sheet.onkeydown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
      if (v.choices?.length && /^[1-9]$/.test(event.key)) {
        const button = buttons[Number(event.key) - 1];
        if (!button) return;
        event.preventDefault();
        button.click();
      } else if (!v.choices?.length && event.target === heading && ['Enter', ' ', 'e', 'E', 'у', 'У'].includes(event.key)) {
        event.preventDefault();
        buttons[0].click();
      }
    };
    actions.append(...buttons);
    sheet.replaceChildren(header, line, actions);
    sheet.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }

  update(dt: number, quest: Quest): void {
    this.consequenceFade = quest.view()?.consequence
      ? (this.reducedMotion.matches ? 1 : Math.min(1, this.consequenceFade + dt / .30))
      : 0;
    if (this.portraitMode.matches) { this.renderPortrait(quest); return; }
    this.hidePortrait();
    const v = quest.view();
    if (!v) return;
    this.t += dt;
    const sig = v.speaker + '|' + v.text + '|' + (v.consequence ? 'c' : v.isFeedback ? 'f' : 'n') + '|' + (v.choices?.length ?? 0);
    if (sig !== this.sig) {
      this.sig = sig;
      this.shown = 0;
      this.sel = 0;
      this.rects = [];
    }
    this.shown = v.consequence ? v.text.length : Math.min(v.text.length, this.shown + dt * CHARS_PER_SEC);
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
    // Только визуальная метафора; карта и персонажи остаются на своих местах.
    if (quest.view()?.consequence) {
      const fade = this.reducedMotion.matches ? 1 : Math.max(.08, this.consequenceFade);
      ctx.fillStyle = `rgba(14,24,57,${.52 * fade})`;
      ctx.fillRect(0, 0, this.game.canvas.width, this.game.canvas.height);
      const vignette = ctx.createRadialGradient(this.game.canvas.width / 2, this.game.canvas.height / 2, 60, this.game.canvas.width / 2, this.game.canvas.height / 2, Math.hypot(this.game.canvas.width, this.game.canvas.height) / 2);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, `rgba(7,11,33,${.55 * fade})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, this.game.canvas.width, this.game.canvas.height);
    }
    if (this.portraitMode.matches) { this.renderPortrait(quest); return; }
    this.hidePortrait();
    const v = quest.view();
    if (!v) return;
    const a = this.game.assets;
    ctx.fillStyle = 'rgba(8,12,24,0.38)';
    ctx.fillRect(0, 0, this.game.canvas.width, this.game.canvas.height);

    // текстовая панель
    panel(ctx, a, BOX);
    const info = this.speakerInfo(v.speaker);
    panel(ctx, a, { x: 28, y: 452, w: 140, h: 154 - 6 });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(a.get(v.portrait ?? info.portrait), 0, 0, 64, 64, 34, 464, 128, 128);
    const nameColor = v.isFeedback || v.consequence ? COLORS.gold : COLORS.good;
    drawText(ctx, v.consequence ? 'Возможное последствие' : info.name + (v.isFeedback ? ' подсказывает' : ''), TEXT_X, 448, { size: 20, bold: true, color: nameColor });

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
      const by = v.consequence || this.reducedMotion.matches ? 596 : 596 + Math.round(Math.sin(this.t * 8) * 2);
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(900, by);
      ctx.lineTo(920, by);
      ctx.lineTo(910, by + 12);
      ctx.fill();
      drawText(ctx, v.consequence ? 'К правилу / Enter' : this.game.input.touch ? 'тапни' : 'Enter / E', 880, 598, { size: 13, align: 'right', color: COLORS.dim });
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
