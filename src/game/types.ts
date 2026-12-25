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
  /** Условная иллюстрация риска перед обычной подсказкой; только для неверного выбора. */
  consequence?: { text: string; portrait: string };
  /** Кто говорит feedback (по умолчанию наставник). */
  feedbackSpeaker?: string;
  /** Куда идти после выбора (у неверного выбора — не задаётся). */
  next?: string;
  actions?: Action[];
}

export interface DialogNode {
  /** Показывать портрет также в мобильном диалоге. */
  mobilePortrait?: boolean;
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

/** Предмет, с которым можно взаимодействовать (компьютер, ягодный куст…). Обычно стоит на непроходимой клетке-объекте карты. */
export interface PropData {
  id: string;
  name: string;
  /** Портрет для реплик, где говорит сам предмет (необязательно). */
  portrait?: string;
  x: number;
  y: number;
  /** step → id диалога; default — для остальных шагов. */
  talk: Record<string, string>;
}

/** Команда сценария: события из диалогов (action type=event) разворачиваются в список таких команд. */
export type ScriptCmd =
  /** NPC появляется (если был скрыт), подходит к герою, оба поворачиваются, начинается диалог.
   *  wait: false — не ждать прихода (несколько NPC подходят одновременно). */
  | { do: 'approach'; npc: string; dialog?: string; wait?: boolean }
  /** NPC идёт к точке; hide — исчезнуть по прибытии; wait — ждать прихода перед следующей командой. */
  | { do: 'walkTo'; npc: string; to: Point; hide?: boolean; wait?: boolean }
  /** Мгновенно поставить NPC в точку (и показать). */
  | { do: 'place'; npc: string; at: Point; face?: Dir }
  | { do: 'show'; npc: string }
  | { do: 'hide'; npc: string }
  /** Начать диалог (npc — кто будет $npc). */
  | { do: 'dialog'; id: string; npc?: string }
  | { do: 'step'; step: string }
  /** Пауза, секунд. */
  | { do: 'wait'; sec: number }
  | { do: 'finish' };

/** Зона на карте: когда герой входит в неё на шаге step, срабатывает событие (один раз). */
export interface TriggerData { step: string; x: number; y: number; w: number; h: number; event: string }

export interface StepData { id: string; objective: string }

/** blocked — клетка непроходима; pass (у объекта) — делает клетку проходимой, даже если земля под ней непроходима (мостик). */
export interface TileDef { tile: number; blocked?: boolean; pass?: boolean }

export interface LevelData {
  id: string;
  title: string;
  /** Ключ тайлсета из manifest.ts (по умолчанию tiles); номера в legend относятся к нему. */
  tileset?: string;
  map: {
    width: number;
    height: number;
    /** Символ → тайл в тайлсете уровня (с нуля, слева направо, сверху вниз). В objects «.» — пусто. */
    legend: { ground: Record<string, TileDef>; objects: Record<string, TileDef> };
    ground: string[];
    objects: string[];
  };
  hero: { start: Point; face: Dir; sprite: string };
  speakers: Record<string, Speaker>;
  npcs: NpcData[];
  props?: PropData[];
  steps: StepData[];
  startStep: string;
  startDialog: string;
  /** Сценарные события: имя → команды. Событие finish встроено (карточка безопасности). */
  events?: Record<string, ScriptCmd[]>;
  triggers?: TriggerData[];
  dialogs: Record<string, DialogNode>;
  /** Правила для «Карточки безопасности». */
  rules: string[];
}
