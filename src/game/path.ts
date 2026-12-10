// Поиск пути по сетке (BFS, 4 направления). Без зависимостей.
import type { Point } from './types.ts';

/** Кратчайший путь от from до ближайшей из целевых клеток. Возвращает клетки БЕЗ стартовой; null — пути нет. */
export function findPath(
  width: number,
  height: number,
  isBlocked: (x: number, y: number) => boolean,
  from: Point,
  goals: Point[],
): Point[] | null {
  const key = (x: number, y: number): number => y * width + x;
  const goalSet = new Set(goals.map((g) => key(g.x, g.y)));
  if (goalSet.has(key(from.x, from.y))) return [];
  const prev = new Map<number, number>();
  prev.set(key(from.x, from.y), -1);
  const queue: Point[] = [from];
  const dirs = [
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 1, y: 0 },
  ];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of dirs) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const k = key(nx, ny);
      if (prev.has(k) || isBlocked(nx, ny)) continue;
      prev.set(k, key(cur.x, cur.y));
      if (goalSet.has(k)) {
        const path: Point[] = [];
        let c = k;
        while (c !== -1 && c !== key(from.x, from.y)) {
          path.push({ x: c % width, y: Math.floor(c / width) });
          c = prev.get(c) ?? -1;
        }
        return path.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
