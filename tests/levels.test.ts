// Проверка данных всех шести уровней: легенда карты, ссылки, достижимость, прохождение до финала.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findPath, isBlocked } from '../src/game/path.ts';
import { Quest } from '../src/game/quest.ts';
import type { LevelData, LocationInfo, Point, ScriptCmd } from '../src/game/types.ts';

const load = <T>(f: string): T => JSON.parse(readFileSync(new URL('../src/data/' + f, import.meta.url), 'utf8')) as T;
const levels = [1, 2, 3, 4, 5, 6].map((n) => load<LevelData>('level' + n + '.json'));
const locations = load<LocationInfo[]>('locations.json');
const manifest = readFileSync(new URL('../src/assets/manifest.ts', import.meta.url), 'utf8');
/** Ключи ассетов, объявленные в manifest.ts (character('…'), portrait('…'), tileset('…'), key: '…'). */
const assetKeys = new Set([...manifest.matchAll(/(?:character|portrait|tileset)\('([a-z0-9_]+)'|key: '([a-z0-9_]+)'/g)].map((m) => m[1] ?? m[2]));

const near = (p: Point): Point[] => [{ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 }];

test('уровни: по одному на каждую локацию', () => {
  assert.deepEqual(levels.map((l) => l.id), [...locations].sort((a, b) => a.order - b.order).map((l) => l.id));
});

for (const lv of levels) {
  test(lv.id + ': карта и легенда', () => {
    const m = lv.map;
    assert.ok(assetKeys.has(lv.tileset ?? 'tiles'), 'тайлсет в манифесте');
    assert.equal(m.width, 30);
    assert.equal(m.height, 20);
    assert.equal(m.ground.length, 20);
    assert.equal(m.objects.length, 20);
    for (const row of [...m.ground, ...m.objects]) assert.equal(row.length, 30);
    for (const row of m.ground) for (const ch of row) assert.ok(m.legend.ground[ch], 'нет в legend.ground: «' + ch + '»');
    for (const row of m.objects) for (const ch of row) assert.ok(ch === '.' || m.legend.objects[ch], 'нет в legend.objects: «' + ch + '»');
    for (const d of [...Object.values(m.legend.ground), ...Object.values(m.legend.objects)]) assert.ok(d.tile >= 0 && d.tile < 32, 'тайл ' + d.tile);
  });

  test(lv.id + ': ссылки диалогов, событий, NPC и ассеты', () => {
    const ids = new Set(Object.keys(lv.dialogs));
    const npcIds = new Set(lv.npcs.map((n) => n.id));
    const props = lv.props ?? [];
    const speakers = new Set([...Object.keys(lv.speakers), ...npcIds, ...props.map((p) => p.id), '$npc', '$helper']);
    const steps = new Set(lv.steps.map((s) => s.id));
    const events = new Set([...Object.keys(lv.events ?? {}), 'finish']);
    assert.ok(steps.has(lv.startStep));
    assert.ok(ids.has(lv.startDialog));
    const checkActions = (where: string, acts?: { type: string; step?: string; name?: string }[]) => {
      for (const a of acts ?? []) {
        if (a.type === 'setStep') assert.ok(steps.has(a.step!), where + ': шаг ' + a.step);
        if (a.type === 'event') assert.ok(events.has(a.name!), where + ': событие ' + a.name);
      }
    };
    for (const [id, n] of Object.entries(lv.dialogs)) {
      assert.ok(speakers.has(n.speaker), id + ': говорящий ' + n.speaker);
      if (n.next) assert.ok(ids.has(n.next), id + ' → ' + n.next);
      assert.ok(n.text.length <= 210, id + ': реплика слишком длинная (' + n.text.length + ')');
      checkActions(id, n.actions);
      for (const c of n.choices ?? []) {
        if (c.next) assert.ok(ids.has(c.next), id + ' choice → ' + c.next);
        if (c.wrong) assert.ok(c.feedback && !c.next, id + ': неверный выбор должен иметь feedback и возвращать к выбору');
        if (c.consequence) {
          assert.ok(c.wrong && c.feedback && !c.actions?.length, id + ' : условная сцена без изменения мира');
          assert.ok(assetKeys.has(c.consequence.portrait));
          assert.ok(c.consequence.text.length <= 210);
        }
        if (c.feedback) assert.ok(c.feedback.length <= 240, id + ': feedback слишком длинный');
        if (c.feedbackSpeaker) assert.ok(speakers.has(c.feedbackSpeaker), id + ': feedbackSpeaker');
        assert.ok(c.text.length <= 130, id + ': вариант слишком длинный');
        checkActions(id, c.actions);
      }
      if (n.choices) assert.ok(n.choices.some((c) => !c.wrong), id + ': нет правильного варианта');
    }
    for (const t of [...lv.npcs, ...props]) for (const d of Object.values(t.talk)) assert.ok(ids.has(d), t.id + ' → ' + d);
    for (const [name, cmds] of Object.entries(lv.events ?? {})) {
      for (const c of cmds) {
        if ('npc' in c && c.npc) assert.ok(npcIds.has(c.npc), name + ': нет NPC ' + c.npc);
        if (c.do === 'dialog') assert.ok(ids.has(c.id), name + ': нет диалога ' + c.id);
        if (c.do === 'approach' && c.dialog) assert.ok(ids.has(c.dialog), name + ': нет диалога ' + c.dialog);
        if (c.do === 'step') assert.ok(steps.has(c.step), name + ': нет шага ' + c.step);
      }
    }
    for (const tr of lv.triggers ?? []) {
      assert.ok(steps.has(tr.step), 'триггер: шаг ' + tr.step);
      assert.ok(events.has(tr.event), 'триггер: событие ' + tr.event);
    }
    for (const n of lv.npcs) {
      assert.ok(assetKeys.has(n.sprite), 'спрайт ' + n.sprite);
      assert.ok(assetKeys.has(n.portrait), 'портрет ' + n.portrait);
    }
    for (const sp of Object.values(lv.speakers)) assert.ok(assetKeys.has(sp.portrait), 'портрет ' + sp.portrait);
    assert.ok(lv.rules.length >= 3 && lv.rules.length <= 5, 'в карточке 3–5 правил');
  });

  test(lv.id + ': всё нужное достижимо с места старта (BFS)', () => {
    const m = lv.map;
    const blocked = (x: number, y: number) => isBlocked(m, x, y);
    const start = lv.hero.start;
    assert.ok(!blocked(start.x, start.y), 'герой на непроходимой клетке');
    const free = (ps: Point[]) => ps.filter((q) => !blocked(q.x, q.y));
    const reach = (goals: Point[], what: string) => assert.ok(goals.length > 0 && findPath(30, 20, blocked, start, goals) !== null || goals.some((g) => g.x === start.x && g.y === start.y), 'не дойти: ' + what);
    for (const n of lv.npcs) {
      assert.ok(!blocked(n.x, n.y), n.id + ' на непроходимой клетке');
      reach(free(near(n)), n.id);
    }
    for (const p of lv.props ?? []) reach(free(near(p)), 'предмет ' + p.id);
    for (const [name, cmds] of Object.entries(lv.events ?? {})) {
      for (const c of cmds as ScriptCmd[]) {
        if (c.do === 'walkTo') reach([c.to], name + ' → ' + JSON.stringify(c.to));
        if (c.do === 'place') { assert.ok(!blocked(c.at.x, c.at.y), name + ': place на стене'); reach([c.at], name + ' place'); }
      }
    }
    for (const tr of lv.triggers ?? []) {
      const cells: Point[] = [];
      for (let y = tr.y; y < tr.y + tr.h; y++) for (let x = tr.x; x < tr.x + tr.w; x++) cells.push({ x, y });
      reach(free(cells), 'зона ' + tr.event);
    }
  });

  test(lv.id + ': любое прохождение с верными ответами доходит до финала без ошибок', () => {
    const finishes = explore(lv);
    assert.ok(finishes > 0, 'финал недостижим');
  });
}

// ── Автопрохождение: перебор решений (с кем говорить, какой верный вариант выбрать, в какую зону зайти) ──
type Decision = { kind: 'choose'; i: number } | { kind: 'talk'; id: string } | { kind: 'trigger'; i: number };
interface Point2 { decisions: Decision[]; options: Decision[]; finished: boolean; sig: string; mistakes: number }

function replay(lv: LevelData, decisions: Decision[]): Point2 {
  const q = new Quest(lv);
  const hidden = new Set(lv.npcs.filter((n) => n.hidden).map((n) => n.id));
  const fired = new Set<number>();
  const events: string[] = [];
  const cmds: ScriptCmd[] = [];
  let finished = false;
  q.start(lv.startDialog);
  let di = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (q.active) {
      const v = q.view()!;
      if (!v.choices) { q.advance(); continue; }
      const options: Decision[] = lv.dialogs[nodeOf(q)]?.choices?.map((c, i) => ({ c, i })).filter((x) => !x.c.wrong).map((x) => ({ kind: 'choose' as const, i: x.i })) ?? [];
      if (di >= decisions.length) return { decisions, options, finished, sig: '', mistakes: q.mistakes };
      const d = decisions[di++];
      assert.equal(d.kind, 'choose');
      q.choose((d as { i: number }).i);
      continue;
    }
    events.push(...q.takeEvents());
    const e = events.shift();
    if (e) {
      const list = lv.events?.[e];
      if (list) cmds.push(...list);
      else if (e === 'finish') cmds.push({ do: 'finish' });
      else assert.fail('нет события ' + e);
      continue;
    }
    const c = cmds.shift();
    if (c) {
      if (c.do === 'finish') { finished = true; return { decisions, options: [], finished, sig: '', mistakes: q.mistakes }; }
      if (c.do === 'approach') { hidden.delete(c.npc); if (c.dialog) q.start(c.dialog, c.npc); }
      if (c.do === 'dialog') q.start(c.id, c.npc);
      if (c.do === 'step') q.step = c.step;
      if (c.do === 'place' || c.do === 'show') hidden.delete(c.npc);
      if (c.do === 'hide' || (c.do === 'walkTo' && c.hide)) hidden.add(c.npc);
      if (c.do === 'walkTo' && !c.hide) hidden.delete(c.npc);
      continue;
    }
    // свободная прогулка: с кем можно поговорить на этом шаге, какие зоны сработают
    const options: Decision[] = [];
    for (const t of [...lv.npcs.filter((n) => !hidden.has(n.id)), ...(lv.props ?? [])]) if (t.talk[q.step]) options.push({ kind: 'talk', id: t.id });
    (lv.triggers ?? []).forEach((tr, i) => { if (tr.step === q.step && !fired.has(i)) options.push({ kind: 'trigger', i }); });
    const sig = q.step + '|' + q.helperId + '|' + [...hidden].sort().join(',') + '|' + [...fired].sort().join(',');
    if (di >= decisions.length) return { decisions, options, finished, sig, mistakes: q.mistakes };
    const d = decisions[di++];
    if (d.kind === 'talk') assert.ok(q.talk(d.id), 'не удалось заговорить с ' + d.id);
    else if (d.kind === 'trigger') { fired.add(d.i); events.push(lv.triggers![d.i].event); }
    else assert.fail('ожидался выбор собеседника');
  }
  assert.fail('прохождение зациклилось');
}

/** id текущей реплики (приватное поле Quest — только для теста). */
function nodeOf(q: Quest): string {
  return (q as unknown as { nodeId: string }).nodeId;
}

function explore(lv: LevelData): number {
  let finishes = 0;
  const walk = (decisions: Decision[], seen: Set<string>): void => {
    assert.ok(decisions.length < 120, lv.id + ': слишком длинное прохождение');
    const p = replay(lv, decisions);
    if (p.finished) {
      assert.equal(p.mistakes, 0, 'без неверных ответов не должно быть ошибок');
      finishes++;
      return;
    }
    let s = seen;
    if (p.sig) {
      if (seen.has(p.sig)) return; // вернулись в то же состояние — эта ветка ничего не меняет
      s = new Set(seen).add(p.sig);
    }
    assert.ok(p.options.length > 0, lv.id + ': тупик после ' + JSON.stringify(decisions));
    for (const o of p.options) walk([...decisions, o], s);
  };
  walk([], new Set());
  return finishes;
}


test('условная сцена только после попытки уйти: риск → правило → повтор без изменения мира', () => {
  const q = new Quest(levels[0]);
  q.start('stranger_offer', 'stranger');
  const normal = q.view()!;
  assert.equal(normal.consequence, undefined);
  const step = q.step;
  q.choose(-1);
  assert.deepEqual(q.view(), normal);
  q.choose(0);
  assert.equal(q.mistakes, 1);
  assert.equal(q.step, step);
  assert.equal(q.view()?.consequence, true);
  assert.equal(q.view()?.portrait, 'portrait_stranger_reveal');
  assert.deepEqual(q.takeEvents(), []);
  q.choose(1);
  assert.equal(q.view()?.consequence, true);
  q.advance();
  assert.equal(q.view()?.isFeedback, true);
  assert.equal(q.view()?.consequence, undefined);
  assert.match(q.view()!.text, /всё ещё на площади/);
  q.advance();
  assert.deepEqual(q.view(), normal);
  assert.equal(q.mistakes, 1);
  q.choose(1);
  assert.equal(q.view()?.consequence, undefined);
  assert.equal(q.step, 'waitParents');
  assert.equal(q.mistakes, 1);
});

test('правильный ответ и другой неверный ответ не запускают условную сцену', () => {
  const q = new Quest(levels[0]);
  q.start('stranger_offer', 'stranger');
  q.choose(2);
  assert.equal(q.view()?.isFeedback, true);
  assert.equal(q.view()?.consequence, undefined);
  q.advance();
  q.choose(1);
  assert.equal(q.view()?.consequence, undefined);
  assert.equal(q.step, 'waitParents');
});
