// Общие типы данных игры. Чистые типы — без зависимостей от браузера.

export type Dir = 'down' | 'left' | 'right' | 'up';

export interface Point { x: number; y: number }

/** Локация на экране выбора уровней (src/data/locations.json). */
export interface LocationInfo {
  id: string;
  order: number;
  title: string;
  /** Тема беседы, на которой основана локация. */
  theme: string;
  /** Короткое описание для ребёнка. */
  teaser: string;
  status: 'available' | 'coming_soon';
  /** Центр маркера на карте мира (логические пиксели 960×640). */
  marker: Point;
  /** Номер иконки в markers.png (слева направо, с нуля). */
  icon: number;
}

export interface Speaker { name: string; portrait: string }

export type Action =
  | { type: 'setStep'; step: string }
  /** Запомнить собеседника как «помощника» (он нужен в следующих репликах). */
  | { type: 'setHelper' }
  /** Событие для сцены (появление персонажа, финал и т.п.). */
  | { type: 'event'; name: string };

export interface Choice {
  text: string;
  /** Неверный выбор: ошибка засчитывается, показывается feedback и игрок возвращается к выбору. */
  wrong?: boolean;
  feedback?: string;
  /** Кто говорит feedback (по умолчанию наставник). */
  feedbackSpeaker?: string;
  /** Куда идти после выбора (у неверного выбора — не задаётся). */
  next?: string;
  actions?: Action[];
}

export interface DialogNode {
  /** id говорящего из speakers/npcs, либо $npc (текущий собеседник), либо $helper. */
  speaker: string;
  text: string;
  next?: string;
  choices?: Choice[];
  actions?: Action[];
}

export interface NpcData {
  id: string;
  name: string;
  portrait: string;
  sprite: string;
  x: number;
  y: number;
  face: Dir;
  /** Скрыт, пока сцена не покажет его по событию. */
  hidden?: boolean;
  /** step → id диалога; default — для остальных шагов. */
  talk: Record<string, string>;
}

export interface StepData { id: string; objective: string }

export interface TileDef { tile: number; blocked?: boolean }

export interface LevelData {
  id: string;
  title: string;
  map: {
    width: number;
    height: number;
    /** Символ → тайл в tiles.png (с нуля, слева направо, сверху вниз). */
    legend: { ground: Record<string, TileDef>; objects: Record<string, TileDef> };
    ground: string[];
    objects: string[];
  };
  hero: { start: Point; face: Dir; sprite: string };
  speakers: Record<string, Speaker>;
  npcs: NpcData[];
  steps: StepData[];
  startStep: string;
  startDialog: string;
  spawns: { parent: Point; strangerExit: Point };
  dialogs: Record<string, DialogNode>;
  /** Правила для «Карточки безопасности». */
  rules: string[];
}
