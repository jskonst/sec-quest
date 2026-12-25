// Уровень: тайловая карта, герой и NPC, сюжет по шагам (Quest) и диалоги.
import { SPRITE_FRAMES, SPRITE_FRAME_SIZE, SPRITE_WORLD_SIZE, TILE_SIZE } from '../assets/manifest';
import { KEYS, LOGICAL_W, LOGICAL_H, type ClickPoint } from '../core/input';
import { worldPoint } from '../core/projection';
import type { Game, Scene } from '../core/game';
import { COLORS, button, drawParagraph, drawText, inRect, panel, type Rect } from '../core/ui';
import { findPath, isBlocked } from '../game/path';
import { Quest } from '../game/quest';
import type { Dir, LevelData, NpcData, Point, ScriptCmd } from '../game/types';
import { DialogBox } from '../ui/dialogBox';
import level1 from '../data/level1.json';
import level2 from '../data/level2.json';
import level3 from '../data/level3.json';
import level4 from '../data/level4.json';
import level5 from '../data/level5.json';
import level6 from '../data/level6.json';

/** Все уровни: id локации (src/data/locations.json) → данные уровня. */
export const LEVELS: Record<string, LevelData> = Object.fromEntries(
  [level1, level2, level3, level4, level5, level6].map((l) => [l.id, l as unknown as LevelData]),
);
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
  /** Предмет (компьютер, куст…): не рисуется и не двигается, но с ним можно «поговорить». */
  prop?: boolean;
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
  private cmds: ScriptCmd[] = [];
  private waitUntil = 0;
  private firedTriggers = new Set<number>();
  private task: Task | null = null;
  private pendingTalk: string | null = null;
  private finished = false;
  private t = 0;
  private cam: Point = { x: 0, y: 0 };
  private readonly compact = window.matchMedia('(max-width:720px) and (orientation:portrait)');
  private mobileHud: HTMLElement | null = null;
  private taskText: HTMLElement | null = null;
  private movementStatus: HTMLElement | null = null;
  private stopButton: HTMLButtonElement | null = null;
  private destination: { point: Point; npc?: string } | null = null;
  private rejected: { point: Point; until: number } | null = null;
  private message = '';
  private messageUntil = 0;
  private blockedSince: number | null = null;
  private renderedActors: { actor: Actor; x: number; y: number; frame: number; row: number }[] = [];
  private spriteAlpha = new Map<string, Uint8ClampedArray>();

  /** Finish an already-started tile step, never freeze between tile coordinates. */
  private stopTravel(message = ''): void {
    this.hero.path = [];
    this.pendingTalk = null;
    this.destination = null;
    this.blockedSince = null;
    if (message) this.notifyMovement(message);
  }

  private notifyMovement(message: string): void {
    this.message = message;
    this.messageUntil = this.t + 1.8;
  }

  private scriptBusy(): boolean {
    return Boolean(this.task || this.events.length || this.cmds.length || this.t < this.waitUntil);
  }

  private rejectTarget(point: Point, message: string): void {
    this.rejected = { point, until: this.t + 0.85 };
    this.notifyMovement(message);
  }

  leave(): void {
    this.dialog?.dispose();
    this.game.input.setTouchTargetCapture(null);
    this.clearMobileHud();
    this.game.canvas.classList.remove('sq-level-mobile');
    document.body.classList.remove('sq-level-mobile-open');
    this.game.canvas.width = LOGICAL_W;
    this.game.canvas.height = LOGICAL_H;
  }

  private clearMobileHud(): void {
    this.mobileHud?.remove();
    this.mobileHud = null;
    this.taskText = null;
    this.movementStatus = null;
    this.stopButton = null;
  }

  private syncViewport(): void {
    const canvas = this.game.canvas;
    canvas.classList.toggle('sq-level-mobile', this.compact.matches);
    document.body.classList.toggle('sq-level-mobile-open', this.compact.matches);
    const rect = canvas.getBoundingClientRect();
    const w = this.compact.matches ? 480 : LOGICAL_W;
    const h = this.compact.matches ? Math.round(w * rect.height / Math.max(1, rect.width)) : LOGICAL_H;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  private renderMobileHud(): void {
    if (!this.compact.matches || this.quest.active) { this.clearMobileHud(); return; }
    if (!this.mobileHud) {
      this.mobileHud = document.createElement('section');
      this.mobileHud.className = 'sq-level-hud';
      this.mobileHud.setAttribute('aria-label', 'Задача');
      const back = document.createElement('button');
      back.className = 'sq-level-back';
      back.type = 'button';
      back.textContent = '← К карте';
      back.addEventListener('click', () => this.game.go('levelSelect'));
      const task = document.createElement('div');
      task.className = 'sq-level-task';
      const header = document.createElement('div');
      header.className = 'sq-level-task-header';
      const title = document.createElement('strong');
      title.textContent = 'Задача';
      const stop = document.createElement('button');
      stop.type = 'button';
      stop.className = 'sq-level-stop';
      stop.textContent = 'Стоп';
      stop.setAttribute('aria-label', 'Остановить движение');
      stop.addEventListener('click', () => {
        if (!this.quest.active && !this.scriptBusy()) this.stopTravel('Остановка после текущего шага.');
      });
      this.stopButton = stop;
      header.append(title, stop);
      this.taskText = document.createElement('p');
      const hint = document.createElement('small');
      hint.setAttribute('role', 'status');
      hint.setAttribute('aria-live', 'polite');
      this.movementStatus = hint;
      task.append(header, this.taskText, hint);
      this.mobileHud.append(back, task);
      document.body.append(this.mobileHud);
    }
    const objective = this.quest.objective();
    if (this.taskText!.textContent !== objective) this.taskText!.textContent = objective;
    const busy = this.scriptBusy();
    const status = busy ? 'Подожди: идёт сцена.'
      : this.t < this.messageUntil ? this.message
      : this.destination ? (this.destination.npc ? 'Подхожу к персонажу…' : 'Иду к отмеченной точке…')
      : 'Коснись места на карте, чтобы идти. Коснись персонажа, чтобы поговорить.';
    if (this.movementStatus!.textContent !== status) this.movementStatus!.textContent = status;
    this.stopButton!.disabled = busy || (!this.hero.path.length && !this.hero.moving && !this.pendingTalk);
  }

  constructor(private game: Game) {}

  enter(params?: unknown): void {
    const id = (params as { locationId?: string } | undefined)?.locationId ?? 'city';
    this.level = LEVELS[id];
    this.quest = new Quest(this.level);
    this.dialog = new DialogBox(this.game, this.level);
    this.finished = false;
    this.task = null;
    this.events = [];
    this.cmds = [];
    this.waitUntil = 0;
    this.firedTriggers = new Set();
    this.pendingTalk = null;
    this.destination = null;
    this.rejected = null;
    this.message = '';
    this.messageUntil = 0;
    this.blockedSince = null;
    this.renderedActors = [];
    this.t = 0;
    this.buildBackground();
    const mk = (id: string, name: string, sprite: string, p: Point, dir: Dir, speed: number, hidden = false): Actor => ({
      id, name, sprite, tx: p.x, ty: p.y, fx: p.x, fy: p.y, moving: false, t: 0, dir, anim: 0, speed, path: [], hidden,
    });
    this.hero = mk('hero', 'Ты', this.level.hero.sprite, this.level.hero.start, this.level.hero.face, 0.16);
    this.actors = [this.hero, ...this.level.npcs.map((n: NpcData) => mk(n.id, n.name, n.sprite, { x: n.x, y: n.y }, n.face, 0.2, Boolean(n.hidden)))];
    for (const p of this.level.props ?? []) this.actors.push({ ...mk(p.id, p.name, '', { x: p.x, y: p.y }, 'down', 1), prop: true });
    this.quest.start(this.level.startDialog);
    this.syncViewport();
    this.game.input.setTouchTargetCapture(point => {
      const world = this.toWorld(point);
      const npc = this.hitTouchNpc(world);
      return { world, npcId: npc?.id };
    });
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
    const tiles = this.game.assets.get(this.level.tileset ?? 'tiles');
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
    return isBlocked(m, x, y);
  }

  private occupied(x: number, y: number, except?: Actor): boolean {
    return this.actors.some((a) => a !== except && !a.hidden && !a.prop && ((a.tx === x && a.ty === y) || (a.moving && a.fx === x && a.fy === y)));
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
  private walkNear(a: Actor, target: Actor, done: () => void, wait = true): void {
    // не занимать клетку, куда уже идёт другой NPC
    const taken = (p: Point) => this.actors.some((o) => o !== a && o.path.length > 0 && o.path[o.path.length - 1].x === p.x && o.path[o.path.length - 1].y === p.y);
    const goals = this.neighbours({ x: target.tx, y: target.ty }).filter((p) => !this.blockedFor(a, p.x, p.y) && !taken(p));
    a.hidden = false;
    if (!this.walkTo(a, goals) && goals.length > 0) {
      a.tx = a.fx = goals[0].x;
      a.ty = a.fy = goals[0].y;
      a.path = [];
    }
    if (wait) this.task = { actor: a, started: this.t, done };
    else a.onArrive = done;
  }

  // ── события сюжета ──
  private actor(id: string): Actor {
    return this.actors.find((a) => a.id === id)!;
  }

  /** Событие из диалога → команды сценария (events в JSON уровня). */
  private handleEvent(name: string): void {
    const cmds = this.level.events?.[name];
    if (cmds) this.cmds.push(...cmds);
    else if (name === 'finish') this.cmds.push({ do: 'finish' });
    else console.warn('[level] нет события ' + name);
  }

  private runCmd(c: ScriptCmd): void {
    const lv = this.level;
    switch (c.do) {
      case 'approach': {
        const s = this.actor(c.npc);
        this.stopTravel();
        this.walkNear(s, this.hero, () => {
          this.face(s, this.hero);
          this.face(this.hero, s);
          if (c.dialog) this.quest.start(c.dialog, c.npc);
        }, c.wait !== false);
        break;
      }
      case 'walkTo': {
        const s = this.actor(c.npc);
        s.hidden = false;
        if (!this.walkTo(s, [c.to])) {
          s.tx = s.fx = c.to.x;
          s.ty = s.fy = c.to.y;
        }
        if (c.hide) s.onArrive = () => (s.hidden = true);
        if (c.wait) this.task = { actor: s, started: this.t, done: () => {} };
        break;
      }
      case 'place': {
        const s = this.actor(c.npc);
        s.tx = s.fx = c.at.x;
        s.ty = s.fy = c.at.y;
        s.path = [];
        s.moving = false;
        s.hidden = false;
        if (c.face) s.dir = c.face;
        break;
      }
      case 'show':
        this.actor(c.npc).hidden = false;
        break;
      case 'hide':
        this.actor(c.npc).hidden = true;
        break;
      case 'dialog':
        this.quest.start(c.id, c.npc);
        break;
      case 'step':
        this.quest.step = c.step;
        break;
      case 'wait':
        this.waitUntil = this.t + c.sec;
        break;
      case 'finish':
        this.finished = true;
        this.game.go('result', {
          locationId: lv.id,
          title: lv.title,
          rules: lv.rules,
          stars: this.quest.stars,
          mistakes: this.quest.mistakes,
        });
        break;
    }
  }

  /** Зоны-триггеры: герой вошёл в зону на нужном шаге. */
  private checkTriggers(): void {
    const h = this.hero;
    if (h.moving) return;
    (this.level.triggers ?? []).forEach((tr, i) => {
      if (this.firedTriggers.has(i) || tr.step !== this.quest.step) return;
      if (h.tx >= tr.x && h.tx < tr.x + tr.w && h.ty >= tr.y && h.ty < tr.y + tr.h) {
        this.firedTriggers.add(i);
        this.stopTravel();
        this.handleEvent(tr.event);
      }
    });
  }

  // ── игровой цикл ──
  update(dt: number): void {
    this.t += dt;
    const inp = this.game.input;
    for (const a of this.actors) if (!a.hidden && !a.prop) this.stepActor(a, dt);
    this.events.push(...this.quest.takeEvents());
    if (this.finished) return;

    if (this.quest.active) {
      this.dialog.update(dt, this.quest);
      this.events.push(...this.quest.takeEvents());
      return;
    }

    if (inp.wasPressed(KEYS.back)) return this.game.go('levelSelect');
    const click = inp.takeClick();
    if (!this.compact.matches && click && inRect(click, BACK)) return this.game.go('levelSelect');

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

    if (this.t < this.waitUntil) return;
    const ev = this.events.shift();
    if (ev) return this.handleEvent(ev);
    const cmd = this.cmds.shift();
    if (cmd) return this.runCmd(cmd);

    this.checkTriggers();
    if (this.events.length > 0 || this.cmds.length > 0) return;
    this.control(click);
  }

  private control(click: ClickPoint | null): void {
    const inp = this.game.input;
    const h = this.hero;

    let dir: Dir | null = null;
    if (inp.isHeld(KEYS.up)) dir = 'up';
    else if (inp.isHeld(KEYS.down)) dir = 'down';
    else if (inp.isHeld(KEYS.left)) dir = 'left';
    else if (inp.isHeld(KEYS.right)) dir = 'right';

    if (click) this.onClick(click);

    if (dir) {
      this.stopTravel();
      if (!h.moving) {
        const nx = h.tx + DELTA[dir].x;
        const ny = h.ty + DELTA[dir].y;
        h.dir = dir;
        if (!this.blockedFor(h, nx, ny)) this.startMove(h, { x: nx, y: ny });
      }
    }

    // A moving NPC can temporarily occupy the next tile after a path was planned.
    if (this.destination && !h.moving && h.path.length && this.blockedFor(h, h.path[0].x, h.path[0].y)) {
      this.blockedSince ??= this.t;
      if (this.t - this.blockedSince > 0.6) {
        const dest = this.destination;
        const npc = dest?.npc ? this.actor(dest.npc) : null;
        const goals = npc ? this.neighbours({ x: npc.tx, y: npc.ty }).filter(p => !this.blockedFor(h, p.x, p.y))
          : dest ? [dest.point] : [];
        if (!goals.length || !this.walkTo(h, goals)) this.stopTravel('Путь перекрыт. Выбери другое место.');
        this.blockedSince = null;
      }
    } else this.blockedSince = null;
    if (!h.moving && h.path.length === 0) {
      const touchRoute = Boolean(this.destination);
      this.destination = null;
      if (this.pendingTalk) {
        const id = this.pendingTalk;
        this.pendingTalk = null;
        const npc = this.actor(id);
        if (this.adjacent(npc) && (!touchRoute || !npc.moving)) this.talkTo(npc);
        else if (touchRoute) this.notifyMovement('Собеседник отошёл. Коснись его снова.');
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
    const cand = this.actors.filter((a) => a !== this.hero && this.adjacent(a) && !a.moving && this.canTalk(a));
    if (cand.length === 0) return null;
    const f = DELTA[this.hero.dir];
    return cand.find((a) => a.tx === this.hero.tx + f.x && a.ty === this.hero.ty + f.y) ?? cand[0];
  }

  /** Есть ли у собеседника реплика на текущем шаге (у предметов — только по шагу или default). */
  private canTalk(a: Actor): boolean {
    if (!a.prop) return true;
    const p = this.level.props?.find((x) => x.id === a.id);
    return Boolean(p && (p.talk[this.quest.step] ?? p.talk.default));
  }

  private talkTo(npc: Actor): void {
    this.stopTravel();
    this.messageUntil = 0;
    this.rejected = null;
    this.face(this.hero, npc);
    if (!npc.prop) this.face(npc, this.hero);
    this.quest.talk(npc.id);
  }

  private hitNpc(w: Point): Actor | undefined {
    const h = this.hero;
    const tx = Math.floor(w.x / TILE_SIZE), ty = Math.floor(w.y / TILE_SIZE);
    const tileNpc = this.actors.find((a) => a !== h && !a.hidden && a.tx === tx && a.ty === ty);
    // Keep exact tile interaction; also let a tap on a taller sprite's head
    // above its tile identify that NPC instead of sending the hero behind it.
    const headNpc = tileNpc ? null : this.actors.filter(a => a !== h && !a.hidden && !a.prop)
      .sort((a,b) => this.pos(b).y - this.pos(a).y)
      .find(a => { const p = this.pos(a); return w.y >= p.y - (SPRITE_WORLD_SIZE - TILE_SIZE)
        && w.y < p.y && Math.abs(w.x - p.x - TILE_SIZE / 2) <= (a.id === 'mum' ? 16 : 11); });
    return tileNpc ?? headNpc ?? undefined;
  }

  /** Only the rendered sprite's opaque pixels above its tile are an NPC hit.
   * Keep the original stationary tile hit for feet/props, but do not select
   * an NPC that is visually in transit somewhere else. */
  private hitTouchNpc(w: Point): Actor | undefined {
    for (const rendered of [...this.renderedActors].reverse()) {
      const { actor, x, y, frame, row } = rendered;
      const sx = Math.floor((w.x - x) * SPRITE_FRAME_SIZE / SPRITE_WORLD_SIZE);
      const sy = Math.floor((w.y - y) * SPRITE_FRAME_SIZE / SPRITE_WORLD_SIZE);
      const size = SPRITE_FRAME_SIZE;
      if (sx < 0 || sx >= size || sy < 0 || sy >= size) continue;
      let pixels = this.spriteAlpha.get(actor.sprite);
      if (!pixels) {
        const sheet = document.createElement('canvas');
        sheet.width = SPRITE_FRAMES * size;
        sheet.height = 4 * size;
        const ctx = sheet.getContext('2d')!;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.game.assets.get(actor.sprite), 0, 0);
        pixels = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
        this.spriteAlpha.set(actor.sprite, pixels);
      }
      const alpha = pixels[((row * size + sy) * size * SPRITE_FRAMES + frame * size + sx) * 4 + 3];
      if (alpha >= 128) return actor === this.hero ? undefined : actor;
    }
    const tx = Math.floor(w.x / TILE_SIZE), ty = Math.floor(w.y / TILE_SIZE);
    return this.actors.find(a => a !== this.hero && !a.hidden && !a.moving && a.tx === tx && a.ty === ty);
  }

  private onClick(p: ClickPoint): void {
    // Desktop mouse path selection stays byte-for-byte equivalent in behaviour.
    if (!p.target) return this.onMouseClick(p);
    const h = this.hero;
    const w = p.target!.world;
    const tx = Math.floor(w.x / TILE_SIZE), ty = Math.floor(w.y / TILE_SIZE);
    const npc = p.target!.npcId ? this.actors.find(a => a.id === p.target!.npcId && !a.hidden) : undefined;
    const point = { x: tx, y: ty };
    const refusal = h.path.length || h.moving ? 'Туда нельзя пройти. Продолжаю путь.' : 'Туда нельзя пройти.';
    if (p.target?.npcId && !npc) {
      this.rejectTarget(point, 'Персонаж отошёл. Выбери другое место.');
      return;
    }
    if (npc) {
      if (npc.moving || npc.path.length) {
        this.rejectTarget({ x: npc.tx, y: npc.ty }, 'Подожди, пока персонаж остановится.');
        return;
      }
      if (this.adjacent(npc) && !h.moving) return this.talkTo(npc);
      const goals = this.neighbours({ x: npc.tx, y: npc.ty }).filter((q) => !this.blockedFor(h, q.x, q.y));
      if (this.walkTo(h, goals)) {
        this.pendingTalk = npc.id;
        this.destination = { point: { x: npc.tx, y: npc.ty }, npc: npc.id };
        this.rejected = null;
        this.messageUntil = 0;
        this.blockedSince = null;
      } else this.rejectTarget({ x: npc.tx, y: npc.ty }, refusal);
      return;
    }
    if (!this.tileBlocked(tx, ty) && !this.occupied(tx, ty, h) && this.walkTo(h, [point])) {
      this.pendingTalk = null;
      this.destination = { point };
      this.rejected = null;
      this.messageUntil = 0;
      this.blockedSince = null;
    } else this.rejectTarget(point, refusal);
  }

  private onMouseClick(p: Point): void {
    const h = this.hero, w = this.toWorld(p);
    const tx = Math.floor(w.x / TILE_SIZE), ty = Math.floor(w.y / TILE_SIZE);
    const npc = this.hitNpc(w);
    this.stopTravel();
    if (npc) {
      if (this.adjacent(npc) && !h.moving) return this.talkTo(npc);
      const goals = this.neighbours({ x: npc.tx, y: npc.ty }).filter(q => !this.blockedFor(h, q.x, q.y));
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
    const canvas = this.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const cover = this.quest.active ? document.querySelector('.sq-dialog') : this.mobileHud?.querySelector('.sq-level-task');
    const visible = cover ? Math.min(rect.height, cover.getBoundingClientRect().top - rect.top) : rect.height;
    const focusY = this.compact.matches
      ? Math.max(TILE_SIZE * ZOOM, visible / Math.max(1, rect.height) * canvas.height / 2)
      : VIEW_FOCUS_Y;
    // Mobile dialogue/HUD is opaque. Clamp against the *visible* map region,
    // not the covered full canvas: at bottom map edge the hero must stay above the sheet.
    const visibleVh = this.compact.matches
      ? Math.min(vh, Math.max(TILE_SIZE * 2, visible / Math.max(1, rect.height) * vh))
      : vh;
    const y = clamp(p.y + TILE_SIZE / 2 - focusY / ZOOM, m.height * TILE_SIZE - visibleVh);
    this.cam = { x: Math.round(x * ZOOM) / ZOOM, y: Math.round(y * ZOOM) / ZOOM };
  }

  private toWorld(p: Point): Point {
    return worldPoint(p, this.cam, ZOOM);
  }

  private toScreen(p: Point): Point {
    return { x: (p.x - this.cam.x) * ZOOM, y: (p.y - this.cam.y) * ZOOM };
  }

  render(ctx: CanvasRenderingContext2D): void {
    this.syncViewport();
    this.renderMobileHud();
    ctx.imageSmoothingEnabled = false;
    this.updateCamera();
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, ctxW(this.game), ctxH(this.game));
    ctx.save();
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-this.cam.x, -this.cam.y);
    ctx.drawImage(this.bg, 0, 0);
    if (!this.quest.active && this.compact.matches) this.drawTravelMarkers(ctx);
    const sorted = this.actors.filter((a) => !a.hidden && !a.prop).sort((a, b) => this.pos(a).y - this.pos(b).y);
    this.renderedActors = [];
    for (const a of sorted) this.drawActor(ctx, a);
    ctx.restore();

    // подсказка «E» над собеседником
    if (!this.quest.active && !this.task) {
      const n = this.nearestNpc();
      if (n && !this.finished) {
        const w = this.pos(n);
        const sc = this.toScreen(w);
        const p = { x: sc.x + (TILE_SIZE * ZOOM) / 2 - 16, y: sc.y - (SPRITE_WORLD_SIZE - TILE_SIZE) * ZOOM };
        const bob = Math.round(Math.sin(this.t * 6) * 2);
        ctx.fillStyle = '#fff6d0';
        ctx.fillRect(p.x + 6, p.y - 22 + bob, 20, 18);
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(p.x + 14, p.y - 4 + bob, 4, 4);
        drawText(ctx, this.game.input.touch ? '!' : 'E', p.x + 16, p.y - 21 + bob, { size: 16, bold: true, align: 'center', color: '#0b1020' });
      }
    }

    if (!this.compact.matches) this.renderHud(ctx);
    this.dialog.render(ctx, this.quest);
  }

  private drawTravelMarkers(ctx: CanvasRenderingContext2D): void {
    if (this.destination) {
      const npc = this.destination.npc ? this.actor(this.destination.npc) : null;
      const p = npc ? { x: npc.tx, y: npc.ty } : this.destination.point;
      const x = p.x * TILE_SIZE, y = p.y * TILE_SIZE;
      ctx.fillStyle = 'rgba(255,218,99,.20)';
      ctx.fillRect(x+3,y+3,TILE_SIZE-6,TILE_SIZE-6);
      ctx.strokeStyle = '#745621';
      ctx.lineWidth = 3;
      ctx.strokeRect(x+4,y+4,TILE_SIZE-8,TILE_SIZE-8);
      ctx.strokeStyle = '#ffdb69';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x+4,y+4,TILE_SIZE-8,TILE_SIZE-8);
      ctx.fillStyle = '#ffdb69';
      ctx.fillRect(x+TILE_SIZE/2-2,y+TILE_SIZE/2-2,4,4);
    }
    if (this.rejected && this.t < this.rejected.until) {
      const x=this.rejected.point.x*TILE_SIZE,y=this.rejected.point.y*TILE_SIZE;
      ctx.strokeStyle='#c13a37';ctx.lineWidth=2;
      ctx.strokeRect(x+3,y+3,TILE_SIZE-6,TILE_SIZE-6);
      ctx.beginPath();ctx.moveTo(x+10,y+10);ctx.lineTo(x+22,y+22);ctx.moveTo(x+22,y+10);ctx.lineTo(x+10,y+22);ctx.stroke();
    }
  }

  private pos(a: Actor): Point {
    const k = a.moving ? a.t : 0;
    return { x: (a.fx + (a.tx - a.fx) * k) * TILE_SIZE, y: (a.fy + (a.ty - a.fy) * k) * TILE_SIZE };
  }

  private drawActor(ctx: CanvasRenderingContext2D, a: Actor): void {
    const p = this.pos(a);
    const frame = a.moving ? [0, 1, 2, 1][Math.floor(a.anim / 0.1) % 4] : 1;
    const x = Math.round(p.x) + (TILE_SIZE - SPRITE_WORLD_SIZE) / 2;
    const y = Math.round(p.y) + TILE_SIZE - SPRITE_WORLD_SIZE;
    const col = Math.min(frame, SPRITE_FRAMES - 1), row = DIR_ROW[a.dir];
    this.renderedActors.push({ actor: a, x, y, frame: col, row });
    ctx.drawImage(this.game.assets.get(a.sprite), col * SPRITE_FRAME_SIZE,
      row * SPRITE_FRAME_SIZE, SPRITE_FRAME_SIZE, SPRITE_FRAME_SIZE,
      x, y, SPRITE_WORLD_SIZE, SPRITE_WORLD_SIZE);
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
