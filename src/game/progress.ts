// Прогресс игрока: localStorage `sec-quest:progress:v1`. Хранилище подставляется снаружи — удобно для тестов.
import type { LocationInfo } from './types.ts';

export const PROGRESS_KEY = 'sec-quest:progress:v1';

export interface LocationProgress { completed: boolean; stars: number }
export interface ProgressData { version: 1; locations: Record<string, LocationProgress> }

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function empty(): ProgressData {
  return { version: 1, locations: {} };
}

export class Progress {
  data: ProgressData;

  private storage: StorageLike | null;

  constructor(storage: StorageLike | null) {
    this.storage = storage;
    this.data = this.load();
  }

  private load(): ProgressData {
    try {
      const raw = this.storage?.getItem(PROGRESS_KEY);
      if (!raw) return empty();
      const parsed = JSON.parse(raw) as Partial<ProgressData>;
      if (parsed.version !== 1 || typeof parsed.locations !== 'object' || parsed.locations === null) return empty();
      const out = empty();
      for (const [id, v] of Object.entries(parsed.locations)) {
        const stars = Math.max(0, Math.min(3, Math.floor(Number(v?.stars) || 0)));
        out.locations[id] = { completed: Boolean(v?.completed), stars };
      }
      return out;
    } catch {
      return empty();
    }
  }

  private save(): void {
    try {
      this.storage?.setItem(PROGRESS_KEY, JSON.stringify(this.data));
    } catch {
      /* приватный режим / переполнение — играем без сохранения */
    }
  }

  get(id: string): LocationProgress {
    return this.data.locations[id] ?? { completed: false, stars: 0 };
  }

  /** Записать результат прохождения (звёзды только растут). */
  record(id: string, stars: number): void {
    const cur = this.get(id);
    this.data.locations[id] = {
      completed: true,
      stars: Math.max(cur.stars, Math.max(0, Math.min(3, Math.floor(stars)))),
    };
    this.save();
  }

  reset(): void {
    this.data = empty();
    try {
      this.storage?.removeItem(PROGRESS_KEY);
    } catch {
      /* ignore */
    }
  }

  /** Первая локация открыта; следующая — после прохождения предыдущей; «Скоро» — всегда закрыта. */
  isUnlocked(loc: LocationInfo, all: LocationInfo[]): boolean {
    if (loc.status !== 'available') return false;
    const sorted = [...all].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((l) => l.id === loc.id);
    if (idx <= 0) return true;
    return this.get(sorted[idx - 1].id).completed;
  }
}
