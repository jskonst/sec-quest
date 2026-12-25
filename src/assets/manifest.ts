// Манифест графики. Подробная спецификация для художника — docs/ASSETS.md.
//
// Как это работает: для каждой записи игра пытается загрузить PNG из public/assets/<file>
// (в билде это <base>/assets/<file>). Если файла нет — рисуется встроенная заглушка (src/assets/placeholders.ts).
// Чтобы заменить заглушку, достаточно положить PNG с тем же именем и размером в public/assets/ — код менять не нужно.

export interface AssetSpec {
  /** Ключ, по которому графику запрашивает код. */
  key: string;
  /** Имя файла в public/assets/. */
  file: string;
  /** Размер файла в пикселях. */
  width: number;
  height: number;
  /** Что это и как устроен лист (кратко; полное описание — в docs/ASSETS.md). */
  doc: string;
}

export const TILE_SIZE = 32;
export const PORTRAIT_SIZE = 64;
/** Размер исходного пиксельного кадра не связан с геометрией тайлов. */
export const SPRITE_FRAME_SIZE = 64;
/** Размер изображения на карте; ноги остаются внутри прежней клетки 32×32. */
export const SPRITE_WORLD_SIZE = 44;
/** Лист персонажа: 3 кадра ходьбы по горизонтали × 4 направления по вертикали (вниз, влево, вправо, вверх). */
export const SPRITE_FRAMES = 3;
export const SPRITE_DIRS = ['down', 'left', 'right', 'up'] as const;
/** Размер ячейки маркера и иконки. */
export const MARKER_SIZE = 64;
export const ICON_SIZE = 32;
/** 9-slice рамка: размер файла и ширина угла. */
export const FRAME_SIZE = 36;
export const FRAME_SLICE = 12;

const character = (key: string, who: string): AssetSpec => ({
  key,
  file: key + '.png',
  width: SPRITE_FRAME_SIZE * SPRITE_FRAMES,
  height: SPRITE_FRAME_SIZE * SPRITE_DIRS.length,
  doc: who + '. Лист 192×256: 3 кадра ходьбы × 4 направления (строки: вниз, влево, вправо, вверх), кадр 64×64.',
});
const portrait = (key: string, who: string): AssetSpec => ({
  key,
  file: key + '.png',
  width: 64,
  height: 64,
  doc: 'Портрет для диалога: ' + who + '. 64×64, смотрит чуть вправо.',
});

const tileset = (key: string, where: string): AssetSpec => ({
  key,
  file: key + '.png',
  width: 256,
  height: 128,
  doc: 'Тайлсет локации «' + where + '»: 8×4 тайла 32×32, нумерация слева направо, сверху вниз. Таблица — docs/ASSETS.md.',
});

export const ASSETS: AssetSpec[] = [
  { key: 'tiles', file: 'tiles.png', width: 256, height: 128, doc: 'Тайлсет города 8×4 тайла по 32×32. Нумерация тайлов — слева направо, сверху вниз, с нуля.' },
  character('hero', 'Герой'),
  character('npc_mum', 'Мама с малышом'),
  character('npc_police', 'Полицейский'),
  character('npc_seller', 'Продавец магазина'),
  character('npc_stranger', 'Незнакомый мужчина (обычная внешность, без «злодейских» примет)'),
  character('npc_teen', 'Подросток'),
  character('npc_parent', 'Мама героя'),
  character('npc_mentor', 'Волонтёр поискового отряда (оранжевый жилет с белой полосой)'),
  portrait('portrait_hero', 'герой'),
  portrait('portrait_mentor', 'волонтёр поискового отряда (оранжевый жилет)'),
  portrait('portrait_mum', 'мама с малышом'),
  portrait('portrait_police', 'полицейский'),
  portrait('portrait_seller', 'продавец'),
  portrait('portrait_stranger', 'незнакомый мужчина'),
  portrait('portrait_stranger_reveal', 'тот же человек в условной сцене возможного риска'),
  portrait('portrait_teen', 'подросток'),
  portrait('portrait_parent', 'мама героя'),
  // ── локации 2–6 (таблицы тайлов и описания — docs/ASSETS.md) ──
  tileset('tiles_yard', 'Улица и двор'),
  tileset('tiles_road', 'Дорога домой'),
  tileset('tiles_room', 'Интернет: комната героя'),
  tileset('tiles_school', 'Школа'),
  tileset('tiles_forest', 'Лес'),
  character('npc_neighbor', 'Соседка-бабушка'),
  character('npc_friend', 'Друг героя, ровесник'),
  character('npc_teacher', 'Учительница'),
  character('npc_bully', 'Задира-одноклассник (обычный школьник, не «монстр»)'),
  character('npc_classmate', 'Одноклассник, которого дразнят (в очках, с рюкзаком)'),
  character('npc_grandpa', 'Дедушка-грибник (корзинка, шляпа)'),
  portrait('portrait_neighbor', 'соседка-бабушка'),
  portrait('portrait_friend', 'друг героя'),
  portrait('portrait_teacher', 'учительница'),
  portrait('portrait_bully', 'задира'),
  portrait('portrait_classmate', 'одноклассник в очках'),
  portrait('portrait_grandpa', 'дедушка-грибник'),
  { key: 'portrait_online', file: 'portrait_online.png', width: 64, height: 64, doc: 'Аватарка «нового друга» из интернета: мультяшная картинка (лисёнок), НЕ лицо человека — мы не знаем, кто за ней.' },
  character('npc_mentor2', 'Вторая волонтёрка в лесу (рыжий хвост, фонарик, оранжевый жилет)'),
  portrait('portrait_mentor2', 'вторая волонтёрка (рыжий хвост, оранжевый жилет)'),
  portrait('portrait_rescue', 'диспетчер службы спасения 112, гарнитура, красная форма, плашка «112»'),
  { key: 'map_world', file: 'map_world.png', width: 960, height: 640, doc: 'Фон карты мира для выбора уровней, 960×640. Маркеры рисуются поверх по координатам из src/data/locations.json.' },
  { key: 'markers', file: 'markers.png', width: 384, height: 64, doc: 'Иконки 6 локаций, ячейки 64×64 слева направо: город, улица, дорога, интернет, школа, лес. Закрытые локации игра делает серыми сама.' },
  { key: 'icons', file: 'icons.png', width: 192, height: 32, doc: 'Иконки 32×32 слева направо: замок, звезда, пустая звезда, флажок, телефон, указатель-стрелка.' },
  { key: 'ui_frame', file: 'ui_frame.png', width: 36, height: 36, doc: 'Рамка панелей (9-slice), 36×36, угол 12 px. Центр растягивается.' },
  { key: 'logo', file: 'logo.png', width: 480, height: 96, doc: 'Логотип SEC//QUEST для титульного экрана, 480×96, прозрачный фон.' },
];

/** Номера иконок в icons.png. */
export const ICON = { lock: 0, star: 1, starEmpty: 2, flag: 3, phone: 4, cursor: 5 } as const;

/** Необязательный пиксельный шрифт с кириллицей: public/assets/fonts/pixel.woff2 (иначе системный моноширинный). */
export const FONT_FILE = 'fonts/pixel.woff2';
export const FONT_FAMILY = 'PixelFont';
