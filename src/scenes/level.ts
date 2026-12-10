// Уровень: тайловая карта, герой и NPC, сюжет по шагам (Quest) и диалоги.
import { SPRITE_FRAMES, TILE_SIZE } from '../assets/manifest';
import { KEYS } from '../core/input';
import type { Game, Scene } from '../core/game';
import { COLORS, button, drawParagraph, drawText, inRect, panel, type Rect } from '../core/ui';
import { findPath } from '../game/path';
import { Quest } from '../game/quest';
import type { Dir, LevelData, NpcData, Point } from '../game/types';
import { DialogBox } from '../ui/dialogBox';
import level1 from '../data/level1.json';

const LEVELS: Record<string, LevelData> = { city: level1 as unknown as LevelData };
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };
const DELTA: Record<Dir, Point> = { down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 } };
const BACK: Rect = { x: 836, y: 12, w: 112, h: 40 };
/** Во сколько раз крупнее рисуется игровое поле; камера едет за героем. */
export const ZOOM = 2;
/** Экранная высота над панелью задачи: героя держим по центру этой области. */
const VIEW_FOCUS_Y = 270;

interface Actor {
  id: string;
  name: string;
  sprite: string;
  tx: number;
  ty: number;
  fx: number;
  fy: number;
  moving: boolean;
  t: number;
  dir: Dir;
  anim: number;
  speed: number; // секунд на клетку
  path: Point[];
  hidden: boolean;
  onArrive?: () => void;
}

interface Task { actor: Actor; started: number; done: () => void }

export class LevelScene implements Scene {
  private level!: LevelData;
  private quest!: Quest;
  private dialog!: DialogBox;
  private bg!: HTMLCanvasElement;
  private actors: Actor[] = [];
  private hero!: Actor;
  private events: string[] = [];
  private task: Task | null = null;
  private pendingTalk: string | null = null;
  private finished = false;
  private t = 0;
  private cam: Point = { x: 0, y: 0 };

  constructor(private game: Game) {}

  enter(params?: unknown): void {
    const id = (params as { locationId?: string } | undefined)?.locationId ?? 'city';
    this.level = LEVELS[id];
    this.quest = new Quest(this.level);
    this.dialog = new DialogBox(this.game, this.level);
    this.finished = false;
    this.task = null;
    this.events = [];
    this.pendingTalk = null;
    this.t = 0;
    this.buildBackground();
    const mk = (id: string, name: string, sprite: string, p: Point, dir: Dir, speed: number, hidden = false): Actor => ({
      id, name, sprite, tx: p.x, ty: p.y, fx: p.x, fy: p.y, moving: false, t: 0, dir, anim: 0, speed, path: [], hidden,
    });
    this.hero = mk('hero', 'Ты', this.level.hero.sprite, this.level.hero.start, this.level.hero.face, 0.16);
    this.actors = [this.hero, ...this.level.npcs.map((n: NpcData) => mk(n.id, n.name, n.sprite, { x: n.x, y: n.y }, n.face, 0.2, Boolean(n.hidden)))];
    this.quest.start(this.level.startDialog);
    // Отладка и автотесты в браузере: состояние сюжета доступно как window.__quest
    (window as unknown as { __quest: Quest }).__quest = this.quest;
  }

  // ── карта ──
  private buildBackground(): void {
    const m = this.level.map;
    const c = document.createElement('canvas');
    c.width = m.width * TILE_SIZE;
    c.height = m.height * TILE_SIZE;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const tiles = this.game.assets.get('tiles');
    const put = (tile: number, x: number, y: number): void => {
      ctx.drawImage(tiles, (tile % 8) * TILE_SIZE, Math.floor(tile / 8) * TILE_SIZE, TILE_SIZE, TILE_SIZE, x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    };
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const g = m.legend.ground[m.ground[y][x]];
        if (g) put(g.tile, x, y);
      }
    }
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const o = m.legend.objects[m.objects[y][x]];
        if (o) put(o.tile, x, y);
      }
    }
    this.bg = c;
  }

  private tileBlocked(x: number, y: number): boolean {
    const m = this.level.map;
    if (x < 0 || y < 0 || x >= m.width || y >= m.height) return true;
    return Boolean(m.legend.ground[m.ground[y][x]]?.blocked || m.legend.objects[m.objects[y][x]]?.blocked);
  }

  private occupied(x: number, y: number, except?: Actor): boolean {
    return this.actors.some((a) => a !== except && !a.hidden && ((a.tx === x && a.ty === y) || (a.moving && a.fx === x && a.fy === y)));
  }

  private blockedFor(a: Actor, x: number, y: number): boolean {
    return this.tileBlocked(x, y) || this.occupied(x, y, a);
  }

  // ── движение ──
  private startMove(a: Actor, to: Point): void {
    a.fx = a.tx;
    a.fy = a.ty;
    a.tx = to.x;
    a.ty = to.y;
    a.moving = true;
    a.t = 0;
    if (to.x > a.fx) a.dir = 'right';
    else if (to.x < a.fx) a.dir = 'left';
    else if (to.y > a.fy) a.dir = 'down';
    else if (to.y < a.fy) a.dir = 'up';
  }

  private stepActor(a: Actor, dt: number): void {
    if (a.moving) {
      a.t += dt / a.speed;
      a.anim += dt;
      if (a.t >= 1) {
        a.moving = false;
        a.t = 0;
        a.fx = a.tx;
        a.fy = a.ty;
      }
    }
    if (!a.moving && a.path.length > 0) {
      const next = a.path[0];
      if (!this.blockedFor(a, next.x, next.y)) {
        a.path.shift();
        this.startMove(a, next);
      }
    }
    if (!a.moving && a.path.length === 0 && a.onArrive) {
      const cb = a.onArrive;
      a.onArrive = undefined;
      cb();
    }
  }

  private face(a: Actor, toward: Actor): void {
    const dx = toward.tx - a.tx;
    const dy = toward.ty - a.ty;
    a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }

  private neighbours(p: Point): Point[] {
    return (['down', 'up', 'left', 'right'] as Dir[]).map((d) => ({ x: p.x + DELTA[d].x, y: p.y + DELTA[d].y }));
  }

  private walkTo(a: Actor, goals: Point[]): boolean {
    const m = this.level.map;
    const path = findPath(m.width, m.height, (x, y) => this.blockedFor(a, x, y), { x: a.tx, y: a.ty }, goals);
    if (!path) return false;
    a.path = path;
    return true;
  }

  /** Подойти к цели и вызвать done; если пути нет — телепорт рядом. */
  private walkNear(a: Actor, target: Actor, done: () => void): void {
    const goals = this.neighbours({ x: target.tx, y: target.ty }).filter((p) => !this.blockedFor(a, p.x, p.y));
    a.hidden = false;
    if (!this.walkTo(a, goals) && goals.length > 0) {
      a.tx = a.fx = goals[0].x;
      a.ty = a.fy = goals[0].y;
      a.path = [];
    }
    this.task = { actor: a, started: this.t, done };
  }

  // ── события сюжета ──
  private actor(id: string): Actor {
    return this.actors.find((a) => a.id === id)!;
  }

  private handleEvent(name: string): void {
    const lv = this.level;
    if (name === 'strangerApproach') {
      const s = this.actor('stranger');
      this.hero.path = [];
      this.walkNear(s, this.hero, () => {
        this.face(s, this.hero);
        this.face(this.hero, s);
        this.quest.start('stranger_offer', 'stranger');
      });
    } else if (name === 'strangerLeave') {
      const s = this.actor('stranger');
      this.walkTo(s, [lv.spawns.strangerExit]);
      s.onArrive = () => {
        s.hidden = true;
      };
    } else if (name === 'parentArrive') {
      const p = this.actor('parent');
      p.tx = p.fx = lv.spawns.parent.x;
      p.ty = p.fy = lv.spawns.parent.y;
      this.walkNear(p, this.hero, () => {
        this.face(p, this.hero);
        this.face(this.hero, p);
        this.quest.start('parents_1', 'parent');
      });
    } else if (name === 'finish') {
      this.finished = true;
      this.game.go('result', {
        locationId: lv.id,
        title: lv.title,
        rules: lv.rules,
        stars: this.quest.stars,
        mistakes: this.quest.mistakes,
      });
    }
  }

  // ── игровой цикл ──
  update(dt: number): void {
    this.t += dt;
    const inp = this.game.input;
    for (const a of this.actors) if (!a.hidden) this.stepActor(a, dt);
    this.events.push(...this.quest.takeEvents());
    if (this.finished) return;

    if (this.quest.active) {
      this.dialog.update(dt, this.quest);
      this.events.push(...this.quest.takeEvents());
      return;
    }

    if (inp.wasPressed(KEYS.back)) return this.game.go('levelSelect');
    const click = inp.takeClick();
    if (click && inRect(click, BACK)) return this.game.go('levelSelect');

    if (this.task) {
      const tk = this.task;
      const a = tk.actor;
      const arrived = !a.moving && a.path.length === 0;
      if (arrived || this.t - tk.started > 14) {
        this.task = null;
        tk.done();
      }
      return;
    }

    const ev = this.events.shift();
    if (ev) return this.handleEvent(ev);

    this.control(click);
  }

  private control(click: Point | null): void {
    const inp = this.game.input;
    const h = this.hero;

    let dir: Dir | null = null;
    if (inp.isHeld(KEYS.up)) dir = 'up';
    else if (inp.isHeld(KEYS.down)) dir = 'down';
    else if (inp.isHeld(KEYS.left)) dir = 'left';
    else if (inp.isHeld(KEYS.right)) dir = 'right';

    if (click) this.onClick(click);

    if (dir) {
      h.path = [];
      this.pendingTalk = null;
      if (!h.moving) {
        const nx = h.tx + DELTA[dir].x;
        const ny = h.ty + DELTA[dir].y;
        h.dir = dir;
        if (!this.blockedFor(h, nx, ny)) this.startMove(h, { x: nx, y: ny });
      }
    }

    if (!h.moving && h.path.length === 0) {
      if (this.pendingTalk) {
        const id = this.pendingTalk;
        this.pendingTalk = null;
        const npc = this.actor(id);
        if (this.adjacent(npc)) this.talkTo(npc);
      } else if (inp.wasPressed(KEYS.confirm)) {
        const npc = this.nearestNpc();
        if (npc) this.talkTo(npc);
      }
    }
  }

  private adjacent(n: Actor): boolean {
    return !n.hidden && Math.abs(n.tx - this.hero.tx) + Math.abs(n.ty - this.hero.ty) === 1;
  }

  private nearestNpc(): Actor | null {
    const cand = this.actors.filter((a) => a !== this.hero && this.adjacent(a) && !a.moving);
    if (cand.length === 0) return null;
    const f = DELTA[this.hero.dir];
    return cand.find((a) => a.tx === this.hero.tx + f.x && a.ty === this.hero.ty + f.y) ?? cand[0];
  }

  private talkTo(npc: Actor): void {
    this.face(this.hero, npc);
    this.face(npc, this.hero);
    this.quest.talk(npc.id);
  }

  private onClick(p: Point): void {
    const h = this.hero;
    const w = this.toWorld(p);
    const tx = Math.floor(w.x / TILE_SIZE);
    const ty = Math.floor(w.y / TILE_SIZE);
    const npc = this.actors.find((a) => a !== h && !a.hidden && a.tx === tx && a.ty === ty);
    h.path = [];
    this.pendingTalk = null;
    if (npc) {
      if (this.adjacent(npc) && !h.moving) return this.talkTo(npc);
      const goals = this.neighbours({ x: npc.tx, y: npc.ty }).filter((q) => !this.blockedFor(h, q.x, q.y));
      if (this.walkTo(h, goals)) this.pendingTalk = npc.id;
      return;
    }
    if (!this.tileBlocked(tx, ty) && !this.occupied(tx, ty, h)) this.walkTo(h, [{ x: tx, y: ty }]);
  }

  // ── отрисовка ──
  /** Камера: герой в центре, но не выходим за края карты. Положение кратно экранному пикселю. */
  private updateCamera(): void {
    const m = this.level.map;
    const vw = ctxW(this.game) / ZOOM;
    const vh = ctxH(this.game) / ZOOM;
    const p = this.pos(this.hero);
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
    const x = clamp(p.x + TILE_SIZE / 2 - vw / 2, m.width * TILE_SIZE - vw);
    const y = clamp(p.y + TILE_SIZE / 2 - VIEW_FOCUS_Y / ZOOM, m.height * TILE_SIZE - vh);
    this.cam = { x: Math.round(x * ZOOM) / ZOOM, y: Math.round(y * ZOOM) / ZOOM };
  }

  private toWorld(p: Point): Point {
    return { x: p.x / ZOOM + this.cam.x, y: p.y / ZOOM + this.cam.y };
  }

  private toScreen(p: Point): Point {
    return { x: (p.x - this.cam.x) * ZOOM, y: (p.y - this.cam.y) * ZOOM };
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.imageSmoothingEnabled = false;
    this.updateCamera();
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, ctxW(this.game), ctxH(this.game));
    ctx.save();
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-this.cam.x, -this.cam.y);
    ctx.drawImage(this.bg, 0, 0);
    const sorted = this.actors.filter((a) => !a.hidden).sort((a, b) => this.pos(a).y - this.pos(b).y);
    for (const a of sorted) this.drawActor(ctx, a);
    ctx.restore();

    // подсказка «E» над собеседником
    if (!this.quest.active && !this.task) {
      const n = this.nearestNpc();
      if (n && !this.finished) {
        const w = this.pos(n);
        const sc = this.toScreen(w);
        const p = { x: sc.x + (TILE_SIZE * ZOOM) / 2 - 16, y: sc.y };
        const bob = Math.round(Math.sin(this.t * 6) * 2);
        ctx.fillStyle = '#fff6d0';
        ctx.fillRect(p.x + 6, p.y - 22 + bob, 20, 18);
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(p.x + 14, p.y - 4 + bob, 4, 4);
        drawText(ctx, this.game.input.touch ? '!' : 'E', p.x + 16, p.y - 21 + bob, { size: 16, bold: true, align: 'center', color: '#0b1020' });
      }
    }

    this.renderHud(ctx);
    if (this.quest.active) this.dialog.render(ctx, this.quest);
  }

  private pos(a: Actor): Point {
    const k = a.moving ? a.t : 0;
    return { x: (a.fx + (a.tx - a.fx) * k) * TILE_SIZE, y: (a.fy + (a.ty - a.fy) * k) * TILE_SIZE };
  }

  private drawActor(ctx: CanvasRenderingContext2D, a: Actor): void {
    const p = this.pos(a);
    const frame = a.moving ? [0, 1, 2, 1][Math.floor(a.anim / 0.1) % 4] : 1;
    ctx.drawImage(this.game.assets.get(a.sprite), Math.min(frame, SPRITE_FRAMES - 1) * TILE_SIZE, DIR_ROW[a.dir] * TILE_SIZE, TILE_SIZE, TILE_SIZE, Math.round(p.x), Math.round(p.y), TILE_SIZE, TILE_SIZE);
  }

  private renderHud(ctx: CanvasRenderingContext2D): void {
    // Во время диалога подсказки не нужны: реплика важнее.
    if (this.quest.active) return;
    const a = this.game.assets;
    panel(ctx, a, { x: 10, y: 538, w: 700, h: 94 });
    drawText(ctx, 'Задача', 26, 546, { size: 15, bold: true, color: COLORS.gold });
    drawParagraph(ctx, this.quest.objective(), 26, 566, 668, { size: 17, lineHeight: 22 });
    drawText(ctx, 'Идти: стрелки/WASD или тап · Говорить: E', 26, 612, { size: 12, color: COLORS.dim });
    button(ctx, a, BACK, '← К карте', { hover: inRect(this.game.input.pointer, BACK), size: 16 });
  }
}

function ctxW(g: Game): number {
  return g.canvas.width;
}
function ctxH(g: Game): number {
  return g.canvas.height;
}
