// Ввод: клавиатура (по физическим клавишам — работает в любой раскладке), мышь и тач через pointer events.
import type { Point } from '../game/types';

export const LOGICAL_W = 960;
export const LOGICAL_H = 640;

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  confirm: ['Enter', 'Space', 'KeyE', 'NumpadEnter'],
  back: ['Escape'],
} as const;

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);

export class Input {
  private held = new Set<string>();
  private pressedNow = new Set<string>();
  private clicks: Point[] = [];
  /** Положение указателя в логических координатах (или null, если он вне поля). */
  pointer: Point | null = null;
  /** Последний ввод был касанием — можно показывать подсказки для тача. */
  touch = false;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedNow.add(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    const clearKeys = (): void => {
      this.held.clear();
      this.pressedNow.clear();
    };
    canvas.addEventListener('blur', clearKeys);
    window.addEventListener('blur', clearKeys);
    canvas.addEventListener('pointerdown', (e) => {
      this.touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      this.pointer = this.toLogical(e);
      this.clicks.push(this.pointer);
      canvas.focus();
    });
    canvas.addEventListener('pointermove', (e) => {
      this.pointer = this.toLogical(e);
    });
    canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
    });
  }

  private toLogical(e: PointerEvent): Point {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * this.canvas.width, y: ((e.clientY - r.top) / r.height) * this.canvas.height };
  }

  isHeld(codes: readonly string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  wasPressed(codes: readonly string[]): boolean {
    return codes.some((c) => this.pressedNow.has(c));
  }

  /** Нажата ли конкретная клавиша в этом кадре (например 'Digit1'). */
  codePressed(code: string): boolean {
    return this.pressedNow.has(code);
  }

  /** Забрать клик (каждый клик достаётся только одному обработчику). */
  takeClick(): Point | null {
    return this.clicks.shift() ?? null;
  }

  peekClick(): boolean {
    return this.clicks.length > 0;
  }

  /** Вызывается в конце кадра. */
  endFrame(): void {
    this.pressedNow.clear();
    this.clicks.length = 0;
  }
}
