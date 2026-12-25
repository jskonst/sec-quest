// Ввод: клавиатура (по физическим клавишам — работает в любой раскладке), мышь и тач через pointer events.
import { TouchTap } from './touchTap';
import { canvasPoint } from './projection';
import type { Point } from '../game/types';

/** World target is captured on touch-down (never acted on until touch-up),
 * so camera motion under a resting finger cannot change the chosen tile. */
export interface TouchTarget { world: Point; npcId?: string }
export interface ClickPoint extends Point { target?: TouchTarget }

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
  private clicks: ClickPoint[] = [];
  private taps = new TouchTap();
  private captureTarget: ((p: Point) => TouchTarget) | null = null;
  private contact: { id: number; point: Point; target?: TouchTarget; w: number; h: number } | null = null;

  setTouchTargetCapture(capture: ((p: Point) => TouchTarget) | null): void {
    this.captureTarget = capture;
    this.taps.reset();
    this.contact = null;
  }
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
      this.taps.reset();
      this.contact = null;
    };
    canvas.addEventListener('blur', clearKeys);
    window.addEventListener('blur', clearKeys);
    const isTouch = (e: PointerEvent): boolean => e.pointerType === 'touch' || e.pointerType === 'pen';
    canvas.addEventListener('pointerdown', (e) => {
      this.touch = isTouch(e);
      this.pointer = this.toLogical(e);
      if (this.touch) {
        this.taps.begin(e.pointerId, e.clientX, e.clientY);
        const point = this.pointer;
        const r = canvas.getBoundingClientRect();
        this.contact = { id: e.pointerId, point, target: this.captureTarget?.(point), w: r.width, h: r.height };
        // Keep tracking a sliding finger, including a release outside the canvas.
        try { canvas.setPointerCapture(e.pointerId); } catch { /* implicit capture is sufficient */ }
        return;
      }
      this.clicks.push(this.pointer);
      canvas.focus();
    });
    canvas.addEventListener('pointermove', (e) => {
      this.pointer = this.toLogical(e);
      if (isTouch(e)) this.taps.move(e.pointerId, e.clientX, e.clientY);
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!isTouch(e)) return;
      const tap = this.taps.end(e.pointerId, e.clientX, e.clientY);
      const r = canvas.getBoundingClientRect();
      const contact = this.contact?.id === e.pointerId ? this.contact : null;
      if (contact) this.contact = null;
      // A rotating view is not the same target. In a level, a small resize
      // from mobile browser bars is safe because the world target was captured.
      const sameView = contact && Math.abs(r.width - contact.w) <= 2 &&
        (contact.target || Math.abs(r.height - contact.h) <= 2);
      if (tap && sameView && !canvas.inert && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) {
        this.pointer = this.toLogical(e);
        this.clicks.push({ ...contact.point, target: contact.target });
        canvas.focus();
      }
    });
    const cancel = (e: PointerEvent): void => {
      if (!isTouch(e)) return;
      this.taps.cancel(e.pointerId);
      if (this.contact?.id === e.pointerId) this.contact = null;
    };
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('lostpointercapture', cancel);
    canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
    });
  }

  private toLogical(e: PointerEvent): Point {
    const r = this.canvas.getBoundingClientRect();
    return canvasPoint({ x: e.clientX, y: e.clientY }, r, this.canvas);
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
  takeClick(): ClickPoint | null {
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
