// Проверка логики без браузера: npm test (Node 22.6+).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findPath } from '../src/game/path.ts';
import { Progress, PROGRESS_KEY, type StorageLike } from '../src/game/progress.ts';
import { Quest, starsForMistakes } from '../src/game/quest.ts';
import type { LevelData, LocationInfo } from '../src/game/types.ts';

const load = <T>(f: string): T => JSON.parse(readFileSync(new URL('../src/data/' + f, import.meta.url), 'utf8')) as T;
const level = load<LevelData>('level1.json');
const locations = load<LocationInfo[]>('locations.json');
const manifest = readFileSync(new URL('../src/assets/manifest.ts', import.meta.url), 'utf8');

class MemStorage implements StorageLike {
  m = new Map<string, string>();
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void { this.m.set(k, v); }
  removeItem(k: string): void { this.m.delete(k); }
}

/** Пройти диалог до конца: на выборе берёт индекс из picks (по очереди), иначе первый «неошибочный». */
function run(q: Quest, picks: number[] = []): void {
  let guard = 0;
  while (q.active && guard++ < 50) {
    const v = q.view()!;
    if (v.choices) q.choose(picks.length ? picks.shift()! : 0);
    else q.advance();
  }
  assert.ok(guard < 50, 'диалог зациклился');
}

test('данные: все ссылки диалогов и NPC существуют', () => {
  const ids = new Set(Object.keys(level.dialogs));
  const speakers = new Set([...Object.keys(level.speakers), ...level.npcs.map((n) => n.id), '$npc', '$helper']);
  const steps = new Set(level.steps.map((s) => s.id));
  assert.ok(steps.has(level.startStep));
  assert.ok(ids.has(level.startDialog));
  for (const [id, n] of Object.entries(level.dialogs)) {
    assert.ok(speakers.has(n.speaker), id + ': говорящий ' + n.speaker);
    if (n.next) assert.ok(ids.has(n.next), id + ' → ' + n.next);
    assert.ok(n.text.length <= 210, id + ': реплика слишком длинная (' + n.text.length + ')');
    for (const a of n.actions ?? []) if (a.type === 'setStep') assert.ok(steps.has(a.step), id + ': шаг ' + a.step);
    for (const c of n.choices ?? []) {
      if (c.next) assert.ok(ids.has(c.next), id + ' choice → ' + c.next);
      if (c.wrong) assert.ok(c.feedback && !c.next, id + ': неверный выбор должен иметь feedback и возвращать к выбору');
      if (c.feedback) assert.ok(c.feedback.length <= 240, id + ': feedback слишком длинный');
      assert.ok(c.text.length <= 130, id + ': вариант слишком длинный');
      for (const a of c.actions ?? []) if (a.type === 'setStep') assert.ok(steps.has(a.step));
    }
  }
  for (const npc of level.npcs) for (const d of Object.values(npc.talk)) assert.ok(ids.has(d), npc.id + ' → ' + d);
});

test('данные: карта 30×20, NPC и герой стоят на проходимых клетках, спрайты есть в манифесте', () => {
  const m = level.map;
  assert.equal(m.ground.length, 20);
  assert.equal(m.objects.length, 20);
  for (const row of [...m.ground, ...m.objects]) assert.equal(row.length, 30);
  const blocked = (x: number, y: number): boolean => Boolean(m.legend.ground[m.ground[y][x]]?.blocked || m.legend.objects[m.objects[y][x]]?.blocked);
  assert.ok(!blocked(level.hero.start.x, level.hero.start.y));
  for (const n of level.npcs) {
    assert.ok(!blocked(n.x, n.y), n.id + ' на непроходимой клетке');
    assert.ok(manifest.includes("'" + n.sprite + "'") || manifest.includes('key: ' + "'" + n.sprite), n.sprite);
    assert.ok(manifest.includes(n.portrait), n.portrait);
    const p = findPath(30, 20, blocked, level.hero.start, [{ x: n.x + 1, y: n.y }, { x: n.x - 1, y: n.y }, { x: n.x, y: n.y + 1 }, { x: n.x, y: n.y - 1 }].filter((q) => q.x >= 0 && q.y >= 0 && q.y < 20 && q.x < 30 && !blocked(q.x, q.y)));
    assert.ok(p, 'до ' + n.id + ' не дойти');
  }
  const exit = level.events?.strangerLeave?.[0];
  assert.ok(exit && exit.do === 'walkTo' && findPath(30, 20, blocked, level.hero.start, [exit.to]), 'выход незнакомца недостижим');
  for (const sp of Object.values(level.speakers)) assert.ok(manifest.includes(sp.portrait));
});

test('сюжет: идеальное прохождение — 3 звезды, события в нужном порядке', () => {
  const q = new Quest(level);
  q.start(level.startDialog);
  run(q, [2]); // позвонить родителям
  assert.equal(q.step, 'findHelper');
  assert.equal(q.mistakes, 0);
  assert.ok(q.talk('mum'));
  run(q, [0, 0]); // попросить помощи, назвать место
  assert.equal(q.step, 'stranger');
  assert.equal(q.helperId, 'mum');
  assert.deepEqual(q.takeEvents(), ['strangerApproach']);
  q.start('stranger_offer', 'stranger');
  run(q, [1]);
  assert.equal(q.step, 'waitParents');
  assert.deepEqual(q.takeEvents(), ['strangerLeave', 'parentArrive']);
  q.start('parents_1', 'parent');
  run(q);
  assert.deepEqual(q.takeEvents(), ['finish']);
  assert.equal(q.stars, 3);
});

test('сюжет: ошибки возвращают к выбору, дают мягкую обратную связь и снижают звёзды', () => {
  const q = new Quest(level);
  q.start(level.startDialog);
  q.advance(); // intro_1 → intro_2
  assert.ok(q.view()?.choices);
  q.choose(0); // неверно
  assert.equal(q.mistakes, 1);
  assert.equal(q.view()?.isFeedback, true);
  assert.equal(q.view()?.speaker, 'mentor');
  q.advance();
  assert.ok(q.view()?.choices, 'после подсказки снова выбор');
  assert.equal(q.step, 'call', 'шаг не сдвинулся');
  q.choose(1); // тоже неверно
  q.advance();
  q.choose(2);
  q.advance();
  assert.equal(q.mistakes, 2);
  assert.equal(q.view()?.text, level.dialogs.call_1.text);
});

test('сюжет: NPC, у которых нельзя просить помощи, засчитывают ошибку', () => {
  const q = new Quest(level);
  q.start(level.startDialog);
  run(q, [2]);
  assert.ok(q.talk('stranger'));
  q.advance();
  q.choose(0); // «Да, попрошу его помочь» — неверно
  assert.equal(q.mistakes, 1);
  q.advance();
  q.choose(1); // отказаться
  q.advance();
  assert.ok(!q.active);
  assert.equal(q.step, 'findHelper');
  assert.ok(q.talk('police'));
  assert.equal(q.view()?.speaker, 'police');
});

test('звёзды по ошибкам', () => {
  assert.equal(starsForMistakes(0), 3);
  assert.equal(starsForMistakes(1), 2);
  assert.equal(starsForMistakes(2), 2);
  assert.equal(starsForMistakes(3), 1);
  assert.equal(starsForMistakes(9), 1);
});

test('путь: обходит препятствия и возвращает null, если пути нет', () => {
  const wall = (x: number, y: number): boolean => x === 2 && y !== 4;
  const p = findPath(5, 5, wall, { x: 0, y: 0 }, [{ x: 4, y: 0 }]);
  assert.ok(p && p.length >= 8 && p.at(-1)!.x === 4);
  assert.equal(findPath(5, 5, () => true, { x: 0, y: 0 }, [{ x: 4, y: 4 }]), null);
});

test('локации: 6 штук, сначала открыта первая, каждая следующая — после прохождения предыдущей', () => {
  assert.equal(locations.length, 6);
  const p = new Progress(new MemStorage());
  const open = () => locations.filter((l) => p.isUnlocked(l, locations)).map((l) => l.id);
  assert.deepEqual(open(), ['city']);
  const sorted = [...locations].sort((x, y) => x.order - y.order);
  // по одной: пройденная локация открывает следующую (если та уже не «Скоро»)
  for (let i = 0; i < sorted.length - 1; i++) {
    p.record(sorted[i].id, 2);
    const next = sorted[i + 1];
    assert.equal(p.isUnlocked(next, locations), next.status === 'available', next.id);
  }
  assert.ok(open().includes('street'), 'после города открывается двор');
});

test('прогресс: сохраняется, звёзды только растут, сброс, битые данные', () => {
  const st = new MemStorage();
  const p = new Progress(st);
  p.record('city', 2);
  p.record('city', 1);
  assert.deepEqual(p.get('city'), { completed: true, stars: 2 });
  assert.ok(st.getItem(PROGRESS_KEY)!.includes('"version":1'));
  assert.deepEqual(new Progress(st).get('city'), { completed: true, stars: 2 });
  p.reset();
  assert.deepEqual(new Progress(st).get('city'), { completed: false, stars: 0 });
  st.setItem(PROGRESS_KEY, '{oops');
  assert.deepEqual(new Progress(st).get('city'), { completed: false, stars: 0 });
  assert.deepEqual(new Progress(null).get('x'), { completed: false, stars: 0 });
});
