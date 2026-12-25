// Игра: канвас, петля, менеджер сцен с плавным переходом.
import locationsJson from '../data/locations.json';
import type { LocationInfo } from '../game/types';
import { Progress } from '../game/progress';
import type { Assets } from './assets';
import { Input } from './input';

export interface Scene {
  enter(params?: unknown): void;
  leave?(): void;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
}

export class Game {
  readonly ctx: CanvasRenderingContext2D;
  readonly input: Input;
  readonly progress: Progress;
  readonly locations: LocationInfo[] = (locationsJson as LocationInfo[]).slice().sort((a, b) => a.order - b.order);
  private scenes = new Map<string, Scene>();
  private current: Scene | null = null;
  private pending: { name: string; params?: unknown } | null = null;
  private fade = 0; // 0..1 затемнение
  private fadeDir: 'out' | 'in' | 'none' = 'none';
  private last = 0;
  time = 0;

  constructor(readonly canvas: HTMLCanvasElement, readonly assets: Assets) {
    this.ctx = canvas.getContext('2d')!;
    this.input = new Input(canvas);
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    this.progress = new Progress(storage);
  }

  register(name: string, scene: Scene): void {
    this.scenes.set(name, scene);
  }

  /** Перейти на другую сцену (с затемнением). */
  go(name: string, params?: unknown, instant = false): void {
    if (!this.scenes.has(name)) throw new Error('Нет сцены: ' + name);
    this.pending = { name, params };
    if (instant || !this.current) this.swap();
    else this.fadeDir = 'out';
  }

  private swap(): void {
    if (!this.pending) return;
    this.current?.leave?.();
    this.current = this.scenes.get(this.pending.name)!;
    this.current.enter(this.pending.params);
    this.pending = null;
    this.fadeDir = 'in';
  }

  start(): void {
    if (document.activeElement === document.body) this.canvas.focus();
    const frame = (t: number): void => {
      const dt = Math.min(0.05, this.last ? (t - this.last) / 1000 : 0);
      this.last = t;
      this.time += dt;
      this.update(dt);
      this.render();
      this.input.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  private update(dt: number): void {
    if (this.fadeDir === 'out') {
      this.fade = Math.min(1, this.fade + dt / 0.18);
      if (this.fade >= 1) this.swap();
    } else if (this.fadeDir === 'in') {
      this.fade = Math.max(0, this.fade - dt / 0.18);
      if (this.fade <= 0) this.fadeDir = 'none';
    }
    if (this.fadeDir !== 'out') this.current?.update(dt);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.current?.render(ctx);
    if (this.fade > 0) {
      ctx.fillStyle = 'rgba(11,14,20,' + this.fade.toFixed(3) + ')';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}
