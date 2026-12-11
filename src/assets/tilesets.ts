// Заглушки тайлсетов локаций 2–6 (рисуются кодом, если нет PNG художника).
// Нумерация тайлов — как у художника (docs/ASSETS.md), совпадает с legend в src/data/level*.json.
import { TILE_SIZE } from './manifest';

type Ctx = CanvasRenderingContext2D;
type TD = (c: Ctx, x: number, y: number) => void;

const T = TILE_SIZE;
const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function disc(c: Ctx, color: string, cx: number, cy: number, r: number): void {
  c.fillStyle = color;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) c.fillRect(cx + x, cy + y, 1, 1);
}
const shadow = (c: Ctx, x: number, y: number, w = 20): void => rect(c, 'rgba(0,0,0,0.2)', x + 16 - w / 2, y + 28, w, 3);

// ── строительные блоки ──
const ground = (base: string, dots: string[], seed: number, n = 28): TD => (c, x, y) => {
  rect(c, base, x, y, T, T);
  const r = rng(seed);
  for (let i = 0; i < n; i++) rect(c, dots[Math.floor(r() * dots.length)], x + Math.floor(r() * 31), y + Math.floor(r() * 31), 2, 1);
};
const over = (a: TD, b: TD): TD => (c, x, y) => { a(c, x, y); b(c, x, y); };
const flowers = (seed: number): TD => (c, x, y) => {
  const cols = ['#ffffff', '#f4d03f', '#e85a7a', '#b06be0'];
  const r = rng(seed);
  for (let i = 0; i < 8; i++) rect(c, cols[i % 4], x + 2 + Math.floor(r() * 27), y + 2 + Math.floor(r() * 27), 2, 2);
};
const tiles = (base: string, line: string): TD => (c, x, y) => {
  rect(c, base, x, y, T, T);
  rect(c, line, x, y + 15, 32, 1);
  rect(c, line, x + 15, y, 1, 16);
  rect(c, line, x + 7, y + 16, 1, 16);
  rect(c, line, x + 23, y + 16, 1, 16);
};
const planks = (base: string, line: string): TD => (c, x, y) => {
  rect(c, base, x, y, T, T);
  for (let i = 0; i < 4; i++) rect(c, line, x, y + i * 8 + 7, 32, 1);
  rect(c, line, x + 12, y, 1, 8);
  rect(c, line, x + 26, y + 8, 1, 8);
  rect(c, line, x + 6, y + 16, 1, 8);
};
const wall = (color: string, base: string): TD => (c, x, y) => {
  rect(c, color, x, y, T, T);
  rect(c, base, x, y + 29, 32, 3);
};
const win = (frame: string, glass: string): TD => (c, x, y) => {
  rect(c, frame, x + 7, y + 6, 18, 17);
  rect(c, glass, x + 9, y + 8, 14, 13);
  rect(c, '#ffffff', x + 10, y + 9, 4, 3);
};
const door = (frame: string, wood: string): TD => (c, x, y) => {
  rect(c, frame, x + 5, y + 2, 22, 30);
  rect(c, wood, x + 7, y + 4, 18, 28);
  rect(c, '#e9d08a', x + 21, y + 18, 2, 3);
};
/** «Мебель» — прямоугольник с крышкой и ножками/тенью. */
const box = (body: string, top: string, x0 = 4, y0 = 10, w = 24, h = 18): TD => (c, x, y) => {
  shadow(c, x, y, w + 2);
  rect(c, body, x + x0, y + y0, w, h);
  rect(c, top, x + x0, y + y0, w, 3);
};
const tree = (leaf: string, light: string, trunk = '#6b4a2b'): TD => (c, x, y) => {
  shadow(c, x, y, 16);
  rect(c, trunk, x + 14, y + 18, 4, 12);
  disc(c, leaf, x + 16, y + 11, 10);
  disc(c, light, x + 13, y + 8, 4);
};
const spruce: TD = (c, x, y) => {
  shadow(c, x, y, 18);
  rect(c, '#5a3a20', x + 14, y + 25, 4, 5);
  for (let i = 0; i < 4; i++) rect(c, i % 2 ? '#1f5a30' : '#2a6a3a', x + 14 - i * 3, y + 2 + i * 6, 4 + i * 6, 6);
};
const bush = (leaf: string, dots?: string): TD => (c, x, y) => {
  shadow(c, x, y, 24);
  disc(c, leaf, x + 16, y + 19, 10);
  disc(c, '#56b85e', x + 12, y + 15, 3);
  if (dots) for (const [dx, dy] of [[10, 18], [19, 15], [15, 23], [21, 21]]) rect(c, dots, x + dx, y + dy, 3, 3);
};
const pole = (head: TD): TD => (c, x, y) => {
  rect(c, '#333a45', x + 15, y + 12, 2, 18);
  rect(c, '#333a45', x + 12, y + 28, 8, 2);
  head(c, x, y);
};
const lamp = pole((c, x, y) => { rect(c, '#333a45', x + 11, y + 4, 10, 5); rect(c, '#ffe28a', x + 12, y + 5, 8, 3); });
const sign = (bg: string, fg: string): TD => pole((c, x, y) => { rect(c, bg, x + 8, y + 1, 16, 13); rect(c, fg, x + 11, y + 4, 10, 7); });
const car = (left: boolean): TD => (c, x, y) => {
  const o = left ? 2 : 0;
  rect(c, 'rgba(0,0,0,0.25)', x + o, y + 27, 30, 3);
  rect(c, '#2fa090', x + o, y + 13, 30, 13);
  rect(c, '#2fa090', x + (left ? 12 : 0), y + 6, 20, 8);
  rect(c, '#bfe3f5', x + (left ? 14 : 2), y + 8, 16, 5);
  disc(c, '#333', x + (left ? 9 : 22), y + 26, 4);
};
const fence = (post: string, rail: string): TD => (c, x, y) => {
  for (let i = 2; i < 32; i += 8) rect(c, post, x + i, y + 8, 3, 22);
  rect(c, rail, x, y + 13, 32, 2);
  rect(c, rail, x, y + 22, 32, 2);
};
const garage: TD = (c, x, y) => {
  rect(c, '#7a7f88', x, y + 4, 32, 28);
  rect(c, '#5a7a9a', x + 3, y + 9, 26, 23);
  for (let i = 0; i < 5; i++) rect(c, '#4a6a8a', x + 3, y + 11 + i * 4, 26, 1);
};
const plant: TD = (c, x, y) => { shadow(c, x, y, 14); rect(c, '#b5563f', x + 10, y + 19, 12, 10); disc(c, '#3f9a4a', x + 16, y + 12, 7); };
const blackboard: TD = (c, x, y) => {
  rect(c, '#7a4a28', x, y + 4, 32, 22);
  rect(c, '#2f5a3a', x, y + 6, 32, 18);
  rect(c, '#e8e4d8', x + 5, y + 10, 10, 1);
  rect(c, '#e8e4d8', x + 18, y + 15, 8, 1);
};

// ── 1. Двор (tiles_yard) ──
const asphalt = ground('#6d717a', ['#62666f', '#7a7e87'], 21, 26);
const grass = ground('#4f9a4a', ['#43873f', '#62ad57', '#3d7d3a'], 1);
const panel = over(wall('#e8dfcc', '#d0c6b0'), win('#ffffff', '#8fcbea'));
const YARD: TD[] = [
  asphalt,
  grass,
  over(grass, flowers(24)),
  over(asphalt, (c, x, y) => rect(c, '#f1f1ea', x + 15, y, 2, 32)),
  tiles('#e8e2d0', '#cfc8b0'),
  panel,
  over(wall('#e8dfcc', '#d0c6b0'), over(door('#333a45', '#2f6ad0'), (c, x, y) => rect(c, '#333a45', x + 27, y + 12, 3, 7))),
  over(panel, (c, x, y) => { rect(c, '#e88a6a', x + 3, y + 18, 26, 11); rect(c, '#3f9a4a', x + 6, y + 16, 6, 3); }),
  box('#c08a4a', '#e2c98a', 3, 8, 26, 20),
  (c, x, y) => { shadow(c, x, y, 26); rect(c, '#2f6ad0', x + 4, y + 4, 2, 26); rect(c, '#2f6ad0', x + 26, y + 4, 2, 26); rect(c, '#2f6ad0', x + 4, y + 4, 24, 2); rect(c, '#555', x + 11, y + 6, 1, 14); rect(c, '#555', x + 20, y + 6, 1, 14); rect(c, '#d84a4a', x + 10, y + 20, 12, 3); },
  (c, x, y) => { shadow(c, x, y, 26); rect(c, '#3a4a6a', x + 4, y + 6, 3, 24); for (let i = 0; i < 18; i++) rect(c, '#e8453b', x + 10 + i, y + 8 + i, 4, 3); },
  box('#a06a3a', '#7a4a28', 3, 12, 26, 10),
  garage,
  garage,
  box('#2f8a4a', '#1f6a3a', 3, 10, 26, 18),
  tree('#2f7d3a', '#4fae58'),
  bush('#3f9a4a'),
  lamp,
  fence('#f4f1e6', '#3f9a4a'),
  (c, x, y) => { disc(c, '#e0a030', x + 16, y + 20, 10); disc(c, '#7a4a28', x + 16, y + 20, 7); disc(c, '#e85a7a', x + 13, y + 18, 2); disc(c, '#f4d03f', x + 19, y + 21, 2); },
  (c, x, y) => { disc(c, '#222a33', x + 8, y + 22, 5); disc(c, '#222a33', x + 24, y + 22, 5); for (let i = 0; i < 12; i++) rect(c, '#d84a4a', x + 9 + i, y + 21 - Math.floor(i / 2), 2, 2); },
];

// ── 2. Дорога (tiles_road) ──
const road = ground('#4a4f5a', ['#40454f', '#555b67'], 3, 24);
const ROAD: TD[] = [
  tiles('#f1ece0', '#d8d0bc'),
  road,
  over(road, (c, x, y) => { rect(c, '#f1f1ea', x + 4, y + 14, 10, 3); rect(c, '#f1f1ea', x + 20, y + 14, 8, 3); }),
  over(ground('#4a4f5a', ['#40454f'], 5, 18), (c, x, y) => { for (let i = 0; i < 4; i++) rect(c, '#f1f1ea', x + 2, y + 2 + i * 8, 28, 5); }),
  ground('#a89a6a', ['#968858', '#b8aa7a', '#7a8a4a'], 26, 34),
  pole((c, x, y) => { rect(c, '#222a33', x + 11, y + 1, 10, 13); disc(c, '#e8453b', x + 16, y + 4, 2); disc(c, '#3ad06a', x + 16, y + 10, 2); }),
  (c, x, y) => { rect(c, '#2f6ad0', x, y + 2, 32, 4); rect(c, '#bfe3f5', x + 1, y + 6, 30, 18); rect(c, '#2f6ad0', x, y + 6, 2, 24); rect(c, '#c08a4a', x + 4, y + 22, 24, 3); },
  sign('#2f6ad0', '#ffffff'),
  car(true),
  car(false),
  (c, x, y) => { rect(c, '#bfe3f5', x, y + 8, 32, 22); rect(c, '#2f8a4a', x, y + 2, 32, 6); for (let i = 0; i < 6; i++) rect(c, ['#e85a7a', '#f4d03f', '#3a7bd5'][i % 3], x + 3 + i * 5, y + 12, 3, 8); },
  (c, x, y) => { rect(c, '#bfe3f5', x, y + 8, 32, 22); rect(c, '#2f8a4a', x, y + 2, 32, 6); for (let i = 0; i < 6; i++) rect(c, ['#3a7bd5', '#e85a7a', '#f4d03f'][i % 3], x + 2 + i * 5, y + 12, 3, 8); },
  over(garage, (c, x, y) => rect(c, '#8a5a3a', x + 8, y + 16, 5, 4)),
  over(garage, (c, x, y) => rect(c, '#8a5a3a', x + 20, y + 20, 5, 4)),
  lamp,
  tree('#3f9a4a', '#6ac05a'),
  bush('#4fae58'),
  (c, x, y) => { rect(c, '#a0a6b0', x, y + 4, 32, 26); rect(c, '#8a8f98', x + 15, y + 4, 2, 26); rect(c, '#6a8a4a', x + 4, y + 26, 2, 4); },
  (c, x, y) => { for (let i = 0; i < 7; i++) rect(c, i % 2 ? '#6a7a3a' : '#7a8a4a', x + 5 + i * 3, y + 10 + (i % 3) * 3, 2, 20 - (i % 3) * 3); },
  (c, x, y) => { disc(c, '#6fa6d0', x + 16, y + 18, 9); disc(c, '#9fd2ec', x + 13, y + 16, 3); },
  (c, x, y) => { disc(c, '#222', x + 16, y + 20, 8); disc(c, '#555', x + 16, y + 20, 4); },
  (c, x, y) => { shadow(c, x, y, 12); rect(c, '#6b4a2b', x + 14, y + 8, 4, 22); rect(c, '#6b4a2b', x + 8, y + 6, 6, 2); rect(c, '#6b4a2b', x + 18, y + 4, 6, 2); },
  sign('#2f6ad0', '#ffffff'),
  // levels_v2: фасад дома 23–30
  (c, x, y) => { rect(c, '#b5432f', x, y, 32, 32); for (let i = 4; i < 32; i += 7) rect(c, '#9a3524', x, y + i, 32, 1);  },
  (c, x, y) => { rect(c, '#b5432f', x, y, 32, 32); for (let i = 4; i < 32; i += 7) rect(c, '#9a3524', x, y + i, 32, 1); rect(c, '#7a2a1c', x, y, 3, 32); },
  (c, x, y) => { rect(c, '#b5432f', x, y, 32, 32); for (let i = 4; i < 32; i += 7) rect(c, '#9a3524', x, y + i, 32, 1); rect(c, '#7a2a1c', x + 29, y, 3, 32); rect(c, '#8a5a3a', x + 22, y, 5, 9); },
  over(wall('#f0dcb0', '#c9a878'), win('#ffffff', '#8fcbea')),
  over(wall('#f0dcb0', '#c9a878'), over(door('#6a3a1c', '#2f6ad0'), (c, x, y) => { rect(c, '#8a3a2a', x + 4, y, 24, 3); rect(c, '#333a45', x + 27, y + 14, 3, 6); })),
  wall('#f0dcb0', '#c9a878'),
  over(wall('#f0dcb0', '#c9a878'), (c, x, y) => rect(c, '#c9a878', x, y, 3, 32)),
  over(wall('#f0dcb0', '#c9a878'), (c, x, y) => rect(c, '#c9a878', x + 29, y, 3, 32)),
];

// ── 3. Комната (tiles_room) ──
const floor = planks('#c08a5a', '#a87444');
const paper: TD = (c, x, y) => { rect(c, '#d8f0e0', x, y, T, T); for (let i = 4; i < 32; i += 10) for (let j = 4; j < 32; j += 10) rect(c, '#ffffff', x + i, y + j, 2, 2); };
const ROOM: TD[] = [
  floor,
  (c, x, y) => { rect(c, '#4a7ac0', x, y, T, T); for (let i = 0; i < 32; i += 8) disc(c, '#e8453b', x + i + 4, y + 16, 3); },
  paper,
  over(paper, (c, x, y) => { rect(c, '#f4f1e6', x, y + 22, 32, 4); rect(c, '#8a5a3a', x, y + 26, 32, 6); }),
  over(floor, (c, x, y) => { c.fillStyle = 'rgba(255,240,180,0.35)'; c.fillRect(x, y, 32, 32); }),
  over(paper, win('#ffffff', '#6aa0e0')),
  (c, x, y) => { rect(c, '#a06a3a', x + 2, y + 2, 28, 30); rect(c, '#ffffff', x + 5, y + 5, 22, 10); rect(c, '#3a7bd5', x + 4, y + 16, 24, 16); },
  (c, x, y) => { rect(c, '#3a7bd5', x + 4, y, 24, 26); rect(c, '#a06a3a', x + 2, y + 26, 28, 4); },
  over(box('#a07040', '#8a5a3a', 1, 14, 31, 8), (c, x, y) => { rect(c, '#333a45', x + 6, y + 2, 16, 11); rect(c, '#6fd0f0', x + 8, y + 4, 12, 7); }),
  over(box('#a07040', '#8a5a3a', 0, 14, 30, 8), (c, x, y) => rect(c, '#f2d080', x + 12, y + 4, 8, 6)),
  box('#d84a4a', '#a0301f', 9, 8, 14, 14),
  (c, x, y) => { rect(c, '#8a5a3a', x + 3, y + 2, 26, 28); for (let s = 0; s < 3; s++) for (let b = 0; b < 5; b++) rect(c, ['#c0392b', '#2f9ad6', '#f2b632', '#3f9a4a', '#8a5ad0'][(b + s) % 5], x + 5 + b * 4, y + 4 + s * 9, 3, 7); },
  pole((c, x, y) => rect(c, '#f2d080', x + 9, y + 2, 14, 10)),
  plant,
  over(paper, (c, x, y) => { rect(c, '#223355', x + 8, y + 4, 16, 20); rect(c, '#f4f1e6', x + 15, y + 8, 2, 10); }),
  box('#3fae5a', '#2f8a4a', 4, 12, 24, 16),
  door('#8a5a3a', '#c08a4a'),
  box('#b07a4a', '#8a5a3a', 3, 2, 26, 28),
  // levels_v2: 18 тумбочка со смартфоном, 19 смартфон на полу
  over(box('#a06a3a', '#c08a4a', 5, 10, 22, 18), (c, x, y) => { rect(c, '#222a33', x + 9, y + 5, 7, 11); rect(c, '#6fd0f0', x + 10, y + 6, 5, 8); rect(c, '#333a45', x + 19, y + 6, 5, 5); }),
  (c, x, y) => { shadow(c, x, y, 10); rect(c, '#222a33', x + 12, y + 6, 8, 18); rect(c, '#6fd0f0', x + 13, y + 8, 6, 14); },
];

// ── 4. Школа (tiles_school) ──
const cream: TD = (c, x, y) => rect(c, '#f8eccc', x, y, T, T);
const SCHOOL: TD[] = [
  tiles('#e4e0ec', '#cfc8dc'),
  planks('#c08a4a', '#a87038'),
  cream,
  (c, x, y) => { rect(c, '#8ac8a0', x, y, T, T); for (let i = 0; i < 32; i += 8) rect(c, '#7ab890', x + i, y, 1, 28); rect(c, '#6a4a2a', x, y + 28, 32, 4); },
  planks('#a8743a', '#8a5a30'),
  over(cream, blackboard),
  over(cream, blackboard),
  over(cream, blackboard),
  box('#5ab04a', '#3a8a3a', 3, 8, 26, 12),
  box('#3a7bd5', '#2a5ba5', 9, 8, 14, 14),
  box('#a0703a', '#7a4a28', 2, 8, 30, 20),
  box('#a0703a', '#7a4a28', 0, 8, 30, 20),
  (c, x, y) => { rect(c, '#3a6ab0', x + 1, y, 30, 32); rect(c, '#2a5aa0', x + 15, y, 2, 32); rect(c, '#e8e8e8', x + 10, y + 16, 2, 4); rect(c, '#e8e8e8', x + 26, y + 16, 2, 4); },
  over((c, x, y) => rect(c, '#8ac8a0', x, y, T, T), door('#6a4a2a', '#c08a4a')),
  over(cream, win('#ffffff', '#8fcbea')),
  plant,
  box('#c08a4a', '#a06a3a', 2, 12, 28, 10),
  over(cream, (c, x, y) => { rect(c, '#a0703a', x + 4, y + 4, 24, 22); rect(c, '#ffffff', x + 7, y + 7, 7, 6); rect(c, '#f4d03f', x + 17, y + 8, 7, 6); }),
  over(cream, (c, x, y) => { disc(c, '#c0392b', x + 16, y + 14, 9); disc(c, '#ffffff', x + 16, y + 14, 7); rect(c, '#222', x + 15, y + 9, 2, 6); }),
  box('#2f8a4a', '#1f6a3a', 9, 10, 14, 18),
];

// ── 5. Лес (tiles_forest) ──
const fgrass = ground('#5aa848', ['#4a9a3e', '#6ab858'], 51);
const stream: TD = (c, x, y) => { rect(c, '#3d9ad8', x, y, T, T); const r = rng(54); for (let i = 0; i < 8; i++) rect(c, '#9fd2f2', x + Math.floor(r() * 26), y + Math.floor(r() * 30), 5, 1); };
const windfall = (left: boolean): TD => (c, x, y) => { shadow(c, x, y, 30); rect(c, '#7a4a28', x, y + 14, 32, 9); rect(c, left ? '#5a3a20' : '#d8b07a', x + (left ? 2 : 26), y + 13, 5, 11); };
const FOREST: TD[] = [
  fgrass,
  ground('#c8a46a', ['#b8945a', '#d8b47a'], 52, 30),
  ground('#4a8a3e', ['#5a9a40', '#3a7a30'], 53, 40),
  stream,
  ground('#6a7a3a', ['#8a6a3a', '#5a6a30'], 56, 40),
  tree('#2f7d3a', '#4fae58', '#8a4a20'),
  spruce,
  tree('#8ad05a', '#b0e080', '#f0f0e8'),
  bush('#6ac05a'),
  box('#8a5a30', '#d8b07a', 8, 14, 16, 14),
  windfall(true),
  windfall(false),
  (c, x, y) => { for (const [dx, dy] of [[8, 14], [18, 18]]) { rect(c, '#f0e8d0', x + dx + 2, y + dy + 4, 3, 5); rect(c, '#d8453b', x + dx, y + dy, 8, 5); rect(c, '#ffffff', x + dx + 2, y + dy + 1, 2, 1); } },
  bush('#2f7d3a', '#3a3a9a'),
  (c, x, y) => { shadow(c, x, y, 30); for (let i = 0; i < 13; i++) rect(c, '#e8732a', x + 16 - i - 1, y + 4 + i * 2, (i + 1) * 2, 2); for (let i = 0; i < 6; i++) rect(c, '#5a2a10', x + 16 - i, y + 18 + i * 2, i * 2, 2); },
  over(stream, (c, x, y) => { rect(c, '#a0703a', x + 2, y, 28, 32); for (let i = 0; i < 8; i++) rect(c, '#7a4a28', x + 2, y + i * 4 + 3, 28, 1); }),
  (c, x, y) => { shadow(c, x, y, 22); disc(c, '#8a8f98', x + 16, y + 20, 9); disc(c, '#a0a6b0', x + 13, y + 17, 4); },
  (c, x, y) => { for (let i = 0; i < 5; i++) { const a = (i - 2) * 5; rect(c, '#3f9a4a', x + 15 + a, y + 10 + Math.abs(a), 3, 18 - Math.abs(a)); } },
  (c, x, y) => { for (let i = 0; i < 6; i++) rect(c, '#9aa0aa', x + 6 + i * 4, y + 24, 4, 4); disc(c, '#f28a1e', x + 16, y + 18, 6); disc(c, '#ffd23f', x + 16, y + 20, 3); },
  // levels_v2: 19 оранжевый рюкзак со свистком и водой
  (c, x, y) => { shadow(c, x, y, 22); rect(c, '#e8732a', x + 8, y + 6, 17, 23); rect(c, '#c85a1a', x + 10, y + 17, 13, 9); rect(c, '#3a7bd5', x + 25, y + 14, 4, 12); rect(c, '#f4d03f', x + 4, y + 16, 4, 4); },
];

export const TILESET_DRAWERS: Record<string, TD[]> = {
  tiles_yard: YARD,
  tiles_road: ROAD,
  tiles_room: ROOM,
  tiles_school: SCHOOL,
  tiles_forest: FOREST,
};

export function drawTileset(key: string, c: Ctx): void {
  TILESET_DRAWERS[key].forEach((d, i) => d(c, (i % 8) * T, Math.floor(i / 8) * T));
}
