// Встроенная «заглушечная» графика: рисуется кодом, пока художник не положил настоящие PNG в public/assets/.
// Размеры и раскладка листов совпадают со спецификацией в manifest.ts и docs/ASSETS.md.
import { FRAME_SIZE, ICON_SIZE, MARKER_SIZE, TILE_SIZE, SPRITE_FRAME_SIZE, type AssetSpec } from './manifest';
import { TILESET_DRAWERS, drawTileset } from './tilesets';

type Ctx = CanvasRenderingContext2D;
type Drawer = (c: Ctx, w: number, h: number) => void;

const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

/** Детерминированный «шум» для фактуры тайлов. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Закрасить многоугольник «по пикселям» — без сглаживания. */
function poly(c: Ctx, color: string, pts: Array<[number, number]>, x0: number, y0: number, w: number, h: number): void {
  c.fillStyle = color;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) c.fillRect(x0 + x, y0 + y, 1, 1);
    }
  }
}

function disc(c: Ctx, color: string, cx: number, cy: number, r: number): void {
  c.fillStyle = color;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) c.fillRect(cx + x, cy + y, 1, 1);
}

// ───────────────────────── Тайлы ─────────────────────────

function noise(c: Ctx, ox: number, oy: number, base: string, dots: string[], seed: number, count = 28): void {
  rect(c, base, ox, oy, TILE_SIZE, TILE_SIZE);
  const r = rng(seed);
  for (let i = 0; i < count; i++) rect(c, dots[Math.floor(r() * dots.length)], ox + Math.floor(r() * 31), oy + Math.floor(r() * 31), 2, 1);
}

const TILE_DRAWERS: Array<(c: Ctx, x: number, y: number) => void> = [
  // 0 трава
  (c, x, y) => noise(c, x, y, '#4f9a4a', ['#43873f', '#62ad57', '#3d7d3a'], 1),
  // 1 тротуар (плитка)
  (c, x, y) => {
    noise(c, x, y, '#cfc9ba', ['#c1bbaa', '#d9d4c6'], 2, 14);
    rect(c, '#aaa492', x, y + 15, 32, 1);
    rect(c, '#aaa492', x + 15, y, 1, 16);
    rect(c, '#aaa492', x + 7, y + 16, 1, 16);
    rect(c, '#aaa492', x + 23, y + 16, 1, 16);
  },
  // 2 дорога
  (c, x, y) => noise(c, x, y, '#4a4f5a', ['#40454f', '#555b67'], 3, 24),
  // 3 дорога с разметкой
  (c, x, y) => {
    noise(c, x, y, '#4a4f5a', ['#40454f', '#555b67'], 4, 24);
    rect(c, '#e8e2a0', x + 4, y + 14, 10, 4);
    rect(c, '#e8e2a0', x + 20, y + 14, 8, 4);
  },
  // 4 пешеходный переход
  (c, x, y) => {
    noise(c, x, y, '#4a4f5a', ['#40454f', '#555b67'], 5, 20);
    for (let i = 0; i < 4; i++) rect(c, '#f1f1ea', x + 3 + i * 8, y, 5, 32);
  },
  // 5 крыша магазина
  (c, x, y) => {
    rect(c, '#8a4b3a', x, y, 32, 32);
    for (let i = 0; i < 4; i++) rect(c, i % 2 ? '#9c5a47' : '#7a4132', x, y + i * 8, 32, 7);
    rect(c, '#5d2f24', x, y + 28, 32, 4);
  },
  // 6 стена с окном
  (c, x, y) => {
    rect(c, '#dccfa8', x, y, 32, 32);
    rect(c, '#c7b88e', x, y + 28, 32, 4);
    rect(c, '#5d3b2a', x + 4, y + 5, 24, 20);
    rect(c, '#8fcbea', x + 6, y + 7, 20, 16);
    rect(c, '#bfe3f5', x + 8, y + 9, 6, 5);
    rect(c, '#5d3b2a', x + 15, y + 7, 2, 16);
  },
  // 7 вывеска
  (c, x, y) => {
    rect(c, '#dccfa8', x, y, 32, 32);
    rect(c, '#1f4f8f', x, y + 4, 32, 22);
    rect(c, '#2f6fb0', x + 2, y + 6, 28, 18);
    for (let i = 0; i < 5; i++) rect(c, '#fff4c2', x + 4 + i * 5, y + 11, 3, 8);
    rect(c, '#c7b88e', x, y + 28, 32, 4);
  },
  // 8 дверь
  (c, x, y) => {
    rect(c, '#dccfa8', x, y, 32, 32);
    rect(c, '#4a2f20', x + 3, y + 2, 26, 30);
    rect(c, '#8fcbea', x + 6, y + 5, 9, 27);
    rect(c, '#8fcbea', x + 17, y + 5, 9, 27);
    rect(c, '#e9d08a', x + 13, y + 17, 2, 4);
    rect(c, '#e9d08a', x + 17, y + 17, 2, 4);
  },
  // 9 дерево (прозрачный фон)
  (c, x, y) => {
    rect(c, '#6b4a2b', x + 13, y + 18, 6, 12);
    rect(c, '#563a21', x + 13, y + 18, 2, 12);
    disc(c, '#2f7d3a', x + 16, y + 11, 11);
    disc(c, '#3f9a4a', x + 13, y + 8, 7);
    disc(c, '#4fae58', x + 12, y + 7, 3);
    rect(c, 'rgba(0,0,0,0.2)', x + 9, y + 29, 14, 2);
  },
  // 10 фонарь
  (c, x, y) => {
    rect(c, '#333a45', x + 15, y + 8, 2, 22);
    rect(c, '#333a45', x + 12, y + 28, 8, 3);
    rect(c, '#333a45', x + 11, y + 4, 10, 4);
    rect(c, '#ffe28a', x + 12, y + 5, 8, 3);
    rect(c, 'rgba(255,226,138,0.25)', x + 6, y, 20, 12);
  },
  // 11 скамейка
  (c, x, y) => {
    rect(c, 'rgba(0,0,0,0.2)', x + 3, y + 26, 26, 3);
    rect(c, '#7a4a28', x + 3, y + 12, 26, 3);
    rect(c, '#a06a3a', x + 3, y + 15, 26, 4);
    rect(c, '#a06a3a', x + 3, y + 20, 26, 4);
    rect(c, '#333a45', x + 5, y + 14, 3, 14);
    rect(c, '#333a45', x + 24, y + 14, 3, 14);
  },
  // 12 клумба
  (c, x, y) => {
    noise(c, x, y, '#4f9a4a', ['#43873f'], 6, 10);
    rect(c, '#8a8f98', x + 2, y + 6, 28, 22);
    rect(c, '#5b3a22', x + 4, y + 8, 24, 18);
    const cols = ['#e85a7a', '#f4d03f', '#ffffff', '#b06be0'];
    const r = rng(9);
    for (let i = 0; i < 12; i++) rect(c, cols[i % 4], x + 5 + Math.floor(r() * 21), y + 9 + Math.floor(r() * 15), 3, 3);
  },
  // 13 остановка (навес)
  (c, x, y) => {
    rect(c, '#3b4a63', x, y + 2, 32, 5);
    rect(c, '#9fd2ec', x + 1, y + 7, 30, 18);
    rect(c, '#c6e7f7', x + 4, y + 9, 6, 8);
    rect(c, '#3b4a63', x, y + 7, 2, 23);
    rect(c, '#3b4a63', x + 30, y + 7, 2, 23);
    rect(c, '#a06a3a', x + 4, y + 22, 24, 3);
  },
  // 14 знак остановки
  (c, x, y) => {
    rect(c, '#333a45', x + 15, y + 8, 2, 22);
    rect(c, '#1f6fd0', x + 6, y + 2, 20, 14);
    rect(c, '#ffffff', x + 9, y + 5, 14, 8);
    rect(c, '#1f6fd0', x + 11, y + 6, 4, 4);
    rect(c, '#1f6fd0', x + 17, y + 6, 4, 4);
  },
  // 15 урна
  (c, x, y) => {
    rect(c, 'rgba(0,0,0,0.2)', x + 8, y + 27, 16, 3);
    rect(c, '#2f7a4b', x + 9, y + 12, 14, 16);
    rect(c, '#1f5a36', x + 8, y + 10, 16, 4);
    rect(c, '#bfe8cf', x + 12, y + 17, 8, 6);
  },
  // 16 трава с цветами
  (c, x, y) => {
    noise(c, x, y, '#4f9a4a', ['#43873f', '#62ad57'], 11, 20);
    const cols = ['#ffffff', '#f4d03f', '#e85a7a'];
    const r = rng(12);
    for (let i = 0; i < 6; i++) rect(c, cols[i % 3], x + 2 + Math.floor(r() * 27), y + 2 + Math.floor(r() * 27), 2, 2);
  },
];

function drawTiles(c: Ctx): void {
  TILE_DRAWERS.forEach((d, i) => d(c, (i % 8) * TILE_SIZE, Math.floor(i / 8) * TILE_SIZE));
}

// ───────────────────────── Персонажи ─────────────────────────

type Kind = 'hero' | 'mum' | 'police' | 'seller' | 'stranger' | 'teen' | 'parent' | 'volunteer' | 'granny' | 'friend' | 'teacher' | 'bully' | 'classmate' | 'grandpa';
interface Look { kind: Kind; skin: string; hair: string; shirt: string; pants: string; shoes: string; long?: boolean }

const LOOKS: Record<string, Look> = {
  hero: { kind: 'hero', skin: '#f2c9a0', hair: '#4a2f1a', shirt: '#2f9ad6', pants: '#35405a', shoes: '#d8453b' },
  npc_mum: { kind: 'mum', skin: '#f0c4a0', hair: '#7a4a22', shirt: '#e0709a', pants: '#5b4b7a', shoes: '#4a3a2a', long: true },
  npc_police: { kind: 'police', skin: '#e9bd96', hair: '#2b2b2b', shirt: '#4a6a9a', pants: '#2b3550', shoes: '#1c1c1c' },
  npc_seller: { kind: 'seller', skin: '#f2c9a0', hair: '#5a3a1e', shirt: '#6aa86a', pants: '#3a4a5a', shoes: '#3a2a1a' },
  npc_stranger: { kind: 'stranger', skin: '#e6b790', hair: '#5a4a3a', shirt: '#b8a888', pants: '#3a4a6a', shoes: '#2a2a2a' },
  npc_teen: { kind: 'teen', skin: '#f2c9a0', hair: '#c46a2a', shirt: '#8a5ad0', pants: '#2a3a5a', shoes: '#eeeeee' },
  npc_parent: { kind: 'parent', skin: '#f0c4a0', hair: '#8a5a2a', shirt: '#e8a33a', pants: '#3a5a8a', shoes: '#4a3a2a', long: true },
  npc_mentor: { kind: 'volunteer', skin: '#f0c4a0', hair: '#3a2a1a', shirt: '#2f3a4a', pants: '#2f3a4a', shoes: '#222222' },
  portrait_mentor: { kind: 'volunteer', skin: '#f0c4a0', hair: '#3a2a1a', shirt: '#2f3a4a', pants: '#2f3a4a', shoes: '#222222' },
  npc_mentor2: { kind: 'volunteer', skin: '#f0c4a0', hair: '#c4622a', shirt: '#2f3a4a', pants: '#2f3a4a', shoes: '#222222' },
  npc_neighbor: { kind: 'granny', skin: '#f0c8a8', hair: '#d8d8d8', shirt: '#8a5a8a', pants: '#5a4a6a', shoes: '#3a2a2a', long: true },
  npc_friend: { kind: 'friend', skin: '#e8b890', hair: '#2a1a10', shirt: '#d84a4a', pants: '#3a4a7a', shoes: '#f4f1e6' },
  npc_teacher: { kind: 'teacher', skin: '#f0c4a0', hair: '#3a2a1a', shirt: '#2f9a8a', pants: '#2a3a4a', shoes: '#2a2a2a', long: true },
  npc_bully: { kind: 'bully', skin: '#ecc098', hair: '#5a3a1a', shirt: '#2f8a4a', pants: '#2a2a3a', shoes: '#eeeeee' },
  npc_classmate: { kind: 'classmate', skin: '#f2c9a0', hair: '#e0c060', shirt: '#6aa0e0', pants: '#3a4a6a', shoes: '#5a3a2a' },
  npc_grandpa: { kind: 'grandpa', skin: '#e9bd96', hair: '#e8e8e8', shirt: '#6a7a3a', pants: '#4a4a3a', shoes: '#3a2a1a' },
};
const PORTRAIT_LOOK: Record<string, string> = {
  portrait_hero: 'hero',
  portrait_mum: 'npc_mum',
  portrait_police: 'npc_police',
  portrait_seller: 'npc_seller',
  portrait_stranger: 'npc_stranger',
  portrait_teen: 'npc_teen',
  portrait_parent: 'npc_parent',
  portrait_mentor: 'portrait_mentor',
  portrait_neighbor: 'npc_neighbor',
  portrait_friend: 'npc_friend',
  portrait_teacher: 'npc_teacher',
  portrait_bully: 'npc_bully',
  portrait_classmate: 'npc_classmate',
  portrait_grandpa: 'npc_grandpa',
  portrait_mentor2: 'npc_mentor2',
};

function drawChar(c: Ctx, ox: number, oy: number, dir: number, frame: number, p: Look): void {
  // dir: 0 вниз, 1 влево, 2 вправо, 3 вверх
  const side = dir === 1 || dir === 2;
  rect(c, 'rgba(0,0,0,0.25)', ox + 9, oy + 28, 14, 3);
  // ноги
  const raiseL = frame === 0 ? 2 : 0;
  const raiseR = frame === 2 ? 2 : 0;
  if (side) {
    rect(c, p.pants, ox + 12, oy + 22, 4, 6 - raiseL);
    rect(c, p.pants, ox + 16, oy + 22, 4, 6 - raiseR);
    rect(c, p.shoes, ox + (dir === 1 ? 10 : 12), oy + 28 - raiseL, 6, 2);
    rect(c, p.shoes, ox + (dir === 1 ? 14 : 16), oy + 28 - raiseR, 6, 2);
  } else {
    rect(c, p.pants, ox + 11, oy + 22, 5, 6 - raiseL);
    rect(c, p.pants, ox + 16, oy + 22, 5, 6 - raiseR);
    rect(c, p.shoes, ox + 11, oy + 28 - raiseL, 5, 2);
    rect(c, p.shoes, ox + 16, oy + 28 - raiseR, 5, 2);
  }
  // тело
  const bx = side ? 12 : 10;
  const bw = side ? 8 : 12;
  rect(c, p.shirt, ox + bx, oy + 13, bw, 10);
  // руки
  const swing = frame === 0 ? 1 : frame === 2 ? -1 : 0;
  if (side) {
    rect(c, p.shirt, ox + 14, oy + 14 + swing, 3, 7);
    rect(c, p.skin, ox + 14, oy + 20 + swing, 3, 2);
  } else {
    rect(c, p.shirt, ox + 8, oy + 14 - swing, 2, 7);
    rect(c, p.shirt, ox + 22, oy + 14 + swing, 2, 7);
    rect(c, p.skin, ox + 8, oy + 20 - swing, 2, 2);
    rect(c, p.skin, ox + 22, oy + 20 + swing, 2, 2);
  }
  // особенности одежды
  if (p.kind === 'volunteer' || p.kind === 'hero') {
    if (p.kind === 'hero' && dir === 3) rect(c, '#f2b632', ox + 11, oy + 13, 10, 9); // рюкзак
    if (p.kind === 'hero' && dir === 0) {
      rect(c, '#f2b632', ox + 11, oy + 13, 2, 8);
      rect(c, '#f2b632', ox + 19, oy + 13, 2, 8);
    }
  }
  if (p.kind === 'seller' && !side) rect(c, '#f4f1e6', ox + 12, oy + 16, 8, 7);
  if (p.kind === 'police') {
    rect(c, '#f4d03f', ox + 19, oy + 15, 2, 2);
    rect(c, '#222a3c', ox + 10, oy + 20, 12, 2);
  }
  if (p.kind === 'teen' && dir === 3) rect(c, '#e0a030', ox + 11, oy + 13, 10, 9);
  if (p.kind === 'classmate' && dir === 3) rect(c, '#e0703a', ox + 11, oy + 13, 10, 9);
  if (p.kind === 'granny' && !side) rect(c, '#c8a0c8', ox + 10, oy + 13, 12, 3);
  if (p.kind === 'grandpa' && dir !== 1) {
    rect(c, '#a0703a', ox + 22, oy + 18, 7, 6);
    rect(c, '#7a5028', ox + 23, oy + 16, 5, 2);
  }
  // голова
  const hx = 11;
  rect(c, p.skin, ox + hx, oy + 3, 10, 10);
  // волосы
  if (dir === 3) {
    rect(c, p.hair, ox + hx, oy + 3, 10, 10);
  } else {
    rect(c, p.hair, ox + hx, oy + 3, 10, 4);
    if (side) rect(c, p.hair, ox + (dir === 1 ? hx + 5 : hx), oy + 3, 5, 8);
    else {
      rect(c, p.hair, ox + hx, oy + 3, 2, 6);
      rect(c, p.hair, ox + hx + 8, oy + 3, 2, 6);
    }
  }
  if (p.long) {
    rect(c, p.hair, ox + hx - 1, oy + 5, 2, 10);
    rect(c, p.hair, ox + hx + 9, oy + 5, 2, 10);
  }
  // лицо
  if (dir === 0) {
    rect(c, '#222', ox + 13, oy + 8, 2, 2);
    rect(c, '#222', ox + 17, oy + 8, 2, 2);
    rect(c, '#c4705a', ox + 15, oy + 11, 2, 1);
  } else if (dir === 1) rect(c, '#222', ox + 12, oy + 8, 2, 2);
  else if (dir === 2) rect(c, '#222', ox + 18, oy + 8, 2, 2);
  // головные уборы
  if (p.kind === 'police') {
    rect(c, '#222a3c', ox + 10, oy + 1, 12, 4);
    rect(c, '#222a3c', ox + 9, oy + 5, 14, 1);
    rect(c, '#f4d03f', ox + 15, oy + 2, 2, 2);
  }
  if (p.kind === 'teen') rect(c, '#d84a4a', ox + 10, oy + 2, 12, 3); // кепка
  if (p.kind === 'bully') rect(c, '#f2c632', ox + 10, oy + 2, 12, 3);
  if (p.kind === 'grandpa') {
    rect(c, '#e8d8a0', ox + 9, oy + 2, 14, 3);
    if (dir === 0) rect(c, p.hair, ox + 12, oy + 10, 8, 3);
  }
  if ((p.kind === 'classmate' || p.kind === 'teacher' || p.kind === 'granny') && dir === 0) rect(c, '#333', ox + 12, oy + 7, 8, 1);
  if (p.kind === 'hero') {
    rect(c, '#f2b632', ox + 10, oy + 2, 12, 3);
    if (dir === 0) rect(c, '#f2b632', ox + 10, oy + 5, 12, 1);
  }
  // малыш рядом с мамой
  if (p.kind === 'mum') {
    rect(c, '#f2c9a0', ox + 25, oy + 18, 5, 5);
    rect(c, '#7ad0e0', ox + 25, oy + 23, 5, 5);
    rect(c, '#222', ox + 26, oy + 20, 1, 1);
    rect(c, '#222', ox + 28, oy + 20, 1, 1);
    rect(c, '#e8d04a', ox + 25, oy + 17, 5, 2);
  }
}

function drawSheet(key: string): Drawer {
  return (c) => {
    const look = LOOKS[key];
    // Старая встроенная заглушка остаётся рабочей в новом формате листа.
    c.save();
    c.scale(SPRITE_FRAME_SIZE / 32, SPRITE_FRAME_SIZE / 32);
    for (let dir = 0; dir < 4; dir++) for (let f = 0; f < 3; f++) drawChar(c, f * 32, dir * 32, dir, f, look);
    c.restore();
  };
}

function drawPortrait(key: string): Drawer {
  return (c, w, h) => {
    const p = LOOKS[PORTRAIT_LOOK[key]];
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3a5a8a');
    g.addColorStop(1, '#223455');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    rect(c, p.shirt, 10, 46, 44, 18); // плечи
    rect(c, p.skin, 27, 38, 10, 9); // шея
    if (p.kind === 'volunteer') {
      rect(c, '#f28a1e', 10, 46, 12, 18);
      rect(c, '#f28a1e', 42, 46, 12, 18);
      rect(c, '#f4f1e6', 12, 54, 8, 2);
      rect(c, '#f4f1e6', 44, 54, 8, 2);
    }
    if (p.kind === 'seller') rect(c, '#f4f1e6', 22, 48, 20, 16);
    if (p.kind === 'police') rect(c, '#f4d03f', 40, 50, 4, 4);
    if (p.long) {
      rect(c, p.hair, 14, 14, 36, 34);
    }
    rect(c, p.skin, 18, 12, 28, 28); // лицо
    rect(c, p.hair, 18, 10, 28, 9); // чёлка
    rect(c, p.hair, 16, 12, 4, 14);
    rect(c, p.hair, 44, 12, 4, 14);
    rect(c, '#ffffff', 24, 24, 6, 5);
    rect(c, '#ffffff', 34, 24, 6, 5);
    rect(c, '#222222', 26, 25, 3, 4);
    rect(c, '#222222', 36, 25, 3, 4);
    rect(c, '#e89a8a', 21, 31, 4, 3);
    rect(c, '#e89a8a', 39, 31, 4, 3);
    rect(c, '#b4584a', 28, 34, 8, 2);
    if (p.kind === 'police') {
      rect(c, '#222a3c', 16, 4, 32, 10);
      rect(c, '#222a3c', 14, 12, 36, 3);
      rect(c, '#f4d03f', 29, 6, 6, 5);
    }
    if (p.kind === 'volunteer') {
      rect(c, '#f28a1e', 16, 6, 32, 9);
      rect(c, '#f28a1e', 14, 13, 36, 3);
    }
    if (p.kind === 'teen') {
      rect(c, '#d84a4a', 16, 6, 32, 9);
      rect(c, '#d84a4a', 14, 13, 36, 3);
    }
    if (p.kind === 'hero') {
      rect(c, '#f2b632', 16, 6, 32, 9);
      rect(c, '#f2b632', 14, 13, 36, 3);
    }
    if (p.kind === 'classmate' || p.kind === 'teacher' || p.kind === 'granny') {
      c.strokeStyle = '#333';
      c.lineWidth = 2;
      c.strokeRect(23, 23, 8, 7);
      c.strokeRect(33, 23, 8, 7);
    }
    if (p.kind === 'bully') {
      rect(c, '#f2c632', 16, 6, 32, 9);
      rect(c, '#f2c632', 14, 13, 36, 3);
    }
    if (p.kind === 'grandpa') {
      rect(c, '#e8d8a0', 12, 6, 40, 8);
      rect(c, '#e8d8a0', 8, 12, 48, 3);
      rect(c, p.hair, 22, 35, 20, 7);
    }
    if (p.kind === 'mum') {
      rect(c, '#f2c9a0', 50, 44, 10, 10);
      rect(c, '#e8d04a', 50, 42, 10, 4);
      rect(c, '#222', 52, 48, 2, 2);
      rect(c, '#222', 56, 48, 2, 2);
      rect(c, '#7ad0e0', 48, 54, 14, 10);
    }
  };
}

// ───────────────────────── Карта мира, иконки, интерфейс ─────────────────────────

function drawWorld(c: Ctx, w: number, h: number): void {
  const r = rng(77);
  rect(c, '#58a653', 0, 0, w, h);
  for (let i = 0; i < 900; i++) rect(c, r() > 0.5 ? '#4c9748' : '#66b45f', Math.floor((r() * w) / 4) * 4, Math.floor((r() * h) / 4) * 4, 8, 4);
  // река внизу
  for (let x = 0; x < w; x += 8) {
    const y = 500 + Math.round(Math.sin(x / 90) * 18);
    rect(c, '#3d8fd0', x, y, 8, 40);
    rect(c, '#6fb6ea', x, y + 6 + ((x / 8) % 3) * 6, 8, 2);
  }
  // озеро у леса
  for (let y = -3; y <= 3; y++) rect(c, '#3d8fd0', 880 - (4 - Math.abs(y)) * 12, 80 + y * 8, (4 - Math.abs(y)) * 24, 8);
  // тропинка между маркерами
  const pts = [[140, 392], [300, 325], [455, 392], [615, 325], [775, 388], [830, 200]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 6);
    for (let k = 0; k <= n; k++) {
      const x = Math.round((x1 + ((x2 - x1) * k) / n) / 4) * 4;
      const y = Math.round((y1 + ((y2 - y1) * k) / n) / 4) * 4;
      rect(c, '#d9bf86', x - 8, y - 8, 16, 16);
    }
  }
  // деревья-декор
  const tree = (x: number, y: number): void => {
    rect(c, '#6b4a2b', x + 5, y + 14, 6, 10);
    disc(c, '#2f7d3a', x + 8, y + 9, 9);
    disc(c, '#3f9a4a', x + 6, y + 6, 5);
  };
  for (let i = 0; i < 40; i++) tree(700 + Math.floor(r() * 250), 20 + Math.floor(r() * 170));
  for (let i = 0; i < 14; i++) tree(20 + Math.floor(r() * 900), 440 + Math.floor(r() * 24));
  // домики
  const house = (x: number, y: number, col: string): void => {
    rect(c, col, x, y + 10, 28, 20);
    poly(c, '#8a4b3a', [[-2, 12], [14, 0], [30, 12]], x - 0, y, 30, 12);
    rect(c, '#5d3b2a', x + 11, y + 18, 6, 12);
    rect(c, '#8fcbea', x + 3, y + 15, 5, 5);
  };
  house(30, 300, '#e6d6a8'); house(70, 330, '#d9b8a0'); house(220, 230, '#e6d6a8'); house(380, 300, '#c9d6e6'); house(540, 230, '#e6d6a8');
  house(690, 330, '#d9b8a0');
}

function drawMarkers(c: Ctx): void {
  const S = MARKER_SIZE;
  for (let i = 0; i < 6; i++) {
    const ox = i * S;
    disc(c, '#5d3b2a', ox + 32, 32, 30);
    disc(c, '#fff3cf', ox + 32, 32, 27);
    disc(c, '#f2dca0', ox + 32, 35, 22);
    const x = ox;
    if (i === 0) {
      rect(c, '#8a8f9a', x + 18, y0(16), 28, 30);
      rect(c, '#6a7080', x + 18, y0(16), 28, 5);
      for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) rect(c, '#9fd2ec', x + 21 + q * 8, y0(23) + r * 7, 5, 4);
    } else if (i === 1) {
      rect(c, '#e6d6a8', x + 17, y0(26), 30, 20);
      poly(c, '#b0523c', [[-2, 12], [17, 0], [36, 12]], x + 14, y0(16), 36, 12);
      rect(c, '#5d3b2a', x + 28, y0(34), 8, 12);
      rect(c, '#8fcbea', x + 20, y0(30), 6, 6);
    } else if (i === 2) {
      rect(c, '#555', x + 30, y0(18), 4, 30);
      rect(c, '#d84a4a', x + 20, y0(14), 24, 16);
      rect(c, '#fff', x + 24, y0(20), 16, 4);
    } else if (i === 3) {
      rect(c, '#333a45', x + 17, y0(18), 30, 22);
      rect(c, '#6fd0f0', x + 20, y0(21), 24, 16);
      rect(c, '#333a45', x + 28, y0(40), 8, 5);
      rect(c, '#fff', x + 25, y0(30), 14, 2);
      rect(c, '#fff', x + 28, y0(26), 8, 2);
    } else if (i === 4) {
      rect(c, '#c96a4a', x + 16, y0(24), 32, 22);
      poly(c, '#8a4b3a', [[-2, 10], [18, 0], [38, 10]], x + 14, y0(15), 36, 10);
      rect(c, '#5d3b2a', x + 28, y0(34), 8, 12);
      for (let q = 0; q < 2; q++) rect(c, '#9fd2ec', x + 20 + q * 20, y0(28), 5, 6);
      rect(c, '#555', x + 31, y0(8), 2, 10);
      rect(c, '#e85a7a', x + 33, y0(8), 7, 5);
    } else {
      poly(c, '#2f7d3a', [[16, 0], [30, 24], [2, 24]], x + 16, y0(14), 32, 24);
      poly(c, '#3f9a4a', [[14, 0], [26, 18], [2, 18]], x + 18, y0(10), 28, 18);
      rect(c, '#6b4a2b', x + 29, y0(36), 6, 10);
    }
  }
}
/** Сдвиг по вертикали внутри ячейки маркера (иконка немного выше центра). */
function y0(y: number): number {
  return y - 2;
}

function drawIcons(c: Ctx): void {
  const S = ICON_SIZE;
  // 0 замок
  rect(c, '#555a66', 8, 14, 16, 14);
  rect(c, '#7a8090', 8, 14, 16, 3);
  rect(c, '#555a66', 11, 6, 3, 9);
  rect(c, '#555a66', 18, 6, 3, 9);
  rect(c, '#555a66', 11, 4, 10, 3);
  rect(c, '#222', 15, 19, 2, 5);
  // 1 звезда, 2 пустая звезда
  const star: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    const rr = i % 2 === 0 ? 14 : 6;
    star.push([16 + Math.cos(a) * rr, 17 + Math.sin(a) * rr]);
  }
  poly(c, '#b8860b', star.map(([x, y]) => [x + 0, y + 1] as [number, number]), S, 0, S, S);
  poly(c, '#ffd23f', star, S, 0, S, S);
  poly(c, '#4a5060', star, S * 2, 0, S, S);
  const inner = star.map(([x, y]) => [16 + (x - 16) * 0.7, 17 + (y - 17) * 0.7] as [number, number]);
  poly(c, '#2a2f3a', inner, S * 2, 0, S, S);
  // 3 флажок
  rect(c, '#6b4a2b', S * 3 + 9, 4, 3, 26);
  poly(c, '#e8453b', [[0, 0], [14, 5], [0, 10]], S * 3 + 12, 5, 16, 12);
  // 4 телефон
  rect(c, '#222a3c', S * 4 + 9, 3, 14, 26);
  rect(c, '#6fd0f0', S * 4 + 11, 6, 10, 16);
  rect(c, '#9aa4b8', S * 4 + 14, 25, 4, 2);
  // 5 указатель
  poly(c, '#7a5a00', [[2, 2], [26, 2], [14, 28]], S * 5, 1, 30, 30);
  poly(c, '#ffd23f', [[3, 1], [25, 1], [14, 25]], S * 5, 1, 30, 30);
}

function drawFrame(c: Ctx, _w: number, _h: number): void {
  const n = FRAME_SIZE;
  rect(c, '#0b1020', 0, 0, n, n);
  rect(c, '#e9d9a0', 2, 2, n - 4, n - 4);
  rect(c, '#1c2a4a', 4, 4, n - 8, n - 8);
  rect(c, '#2f4478', 4, 4, n - 8, 2);
  rect(c, '#2f4478', 4, 4, 2, n - 8);
  // срезанные уголки
  for (const [x, y] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) c.clearRect(x, y, 1, 1);
}

function drawLogo(c: Ctx, w: number, h: number): void {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 64px ui-monospace, "DejaVu Sans Mono", Consolas, monospace';
  c.fillStyle = '#0b1020';
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [4, 4]]) c.fillText('SEC//QUEST', w / 2 + dx, h / 2 - 8 + dy);
  c.fillStyle = '#ffd23f';
  c.fillText('SEC//QUEST', w / 2, h / 2 - 8);
  c.font = 'bold 20px ui-monospace, "DejaVu Sans Mono", Consolas, monospace';
  c.fillStyle = '#0b1020';
  c.fillText('БЕЗОПАСНОСТЬ — ЭТО ПРОСТО', w / 2 + 2, h - 14 + 2);
  c.fillStyle = '#ffffff';
  c.fillText('БЕЗОПАСНОСТЬ — ЭТО ПРОСТО', w / 2, h - 14);
}

/** Аватарка «друга из интернета»: мультяшный лисёнок, а не лицо — мы не знаем, кто за ней. */
function drawOnlineAvatar(c: Ctx, w: number, h: number): void {
  rect(c, '#7a5ad0', 0, 0, w, h);
  poly(c, '#f28a1e', [[0, 16], [6, 0], [16, 12]], 10, 6, 16, 16);
  poly(c, '#f28a1e', [[0, 12], [10, 0], [16, 16]], 38, 6, 16, 16);
  disc(c, '#f28a1e', 32, 34, 22);
  disc(c, '#fff3e0', 32, 44, 13);
  disc(c, '#ffffff', 23, 31, 5);
  disc(c, '#ffffff', 41, 31, 5);
  disc(c, '#222222', 24, 32, 3);
  disc(c, '#222222', 42, 32, 3);
  rect(c, '#222', 30, 40, 4, 3);
  rect(c, '#e89a8a', 16, 38, 4, 3);
  rect(c, '#e89a8a', 44, 38, 4, 3);
  disc(c, '#3ad06a', 54, 54, 5);
}

const DRAWERS: Record<string, Drawer> = {
  tiles: (c) => drawTiles(c),
  map_world: drawWorld,
  markers: (c) => drawMarkers(c),
  icons: (c) => drawIcons(c),
  ui_frame: drawFrame,
  logo: drawLogo,
};
for (const k of ['hero', 'npc_mum', 'npc_police', 'npc_seller', 'npc_stranger', 'npc_teen', 'npc_parent', 'npc_mentor', 'npc_neighbor', 'npc_friend', 'npc_teacher', 'npc_bully', 'npc_classmate', 'npc_grandpa', 'npc_mentor2']) DRAWERS[k] = drawSheet(k);
for (const k of Object.keys(TILESET_DRAWERS)) DRAWERS[k] = (c) => drawTileset(k, c);
DRAWERS.portrait_online = drawOnlineAvatar;
/** Заглушка портрета диспетчера 112: красная форма, гарнитура, плашка «112». */
function drawRescuePortrait(c: Ctx, w: number, h: number): void {
  rect(c, '#2b3550', 0, 0, w, h);
  rect(c, '#c0392b', 12, 46, 40, 18);
  disc(c, '#e9bd96', 32, 30, 15);
  rect(c, '#2a2a33', 17, 14, 30, 6);
  rect(c, '#2a2a33', 16, 16, 4, 16);
  rect(c, '#2a2a33', 44, 16, 4, 16);
  rect(c, '#2a2a33', 36, 38, 8, 2);
  rect(c, '#222222', 25, 29, 3, 3);
  rect(c, '#222222', 37, 29, 3, 3);
  rect(c, '#222a33', 4, 4, 20, 11);
  c.fillStyle = '#ffffff';
  c.font = 'bold 9px monospace';
  c.fillText('112', 6, 13);
}
DRAWERS.portrait_rescue = drawRescuePortrait;
for (const k of Object.keys(PORTRAIT_LOOK)) DRAWERS[k] = drawPortrait(k);

export function hasPlaceholder(key: string): boolean {
  return key in DRAWERS;
}

export function makePlaceholder(spec: AssetSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = spec.width;
  canvas.height = spec.height;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  DRAWERS[spec.key]?.(c, spec.width, spec.height);
  return canvas;
}

export const PLACEHOLDER_KEYS = Object.keys(DRAWERS);
