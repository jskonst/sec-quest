// Помощники для сборки JSON уровней 2–6 (node tools/levels/build.mjs → src/data/level*.json).
export const W = 30, H = 20;
export const grid = (ch) => Array.from({ length: H }, () => Array(W).fill(ch));
export const fill = (g, x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (j >= 0 && j < H && i >= 0 && i < W) g[j][i] = ch; };
export const put = (g, pts, ch) => pts.forEach(([x, y]) => (g[y][x] = ch));
export const str = (g) => g.map((r) => r.join(''));
export const say = (speaker, text, next, actions) => ({ speaker, text, ...(next ? { next } : {}), ...(actions ? { actions } : {}) });
export const ask = (speaker, text, choices) => ({ speaker, text, choices });
export const ok = (text, feedback, next, actions, feedbackSpeaker) => ({ text, feedback, ...(feedbackSpeaker ? { feedbackSpeaker } : {}), ...(next ? { next } : {}), ...(actions ? { actions } : {}) });
export const bad = (text, feedback, feedbackSpeaker) => ({ text, wrong: true, feedback, ...(feedbackSpeaker ? { feedbackSpeaker } : {}) });
export const st = (s) => ({ type: 'setStep', step: s });
export const ev = (n) => ({ type: 'event', name: n });
/** Легенда: символ → номер тайла; [n, true] — непроходимый; [n, false, true] — объект делает клетку проходимой (мостик). */
export const leg = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? { tile: v[0], ...(v[1] ? { blocked: true } : {}), ...(v[2] ? { pass: true } : {}) } : { tile: v }]));
export const npc = (id, name, key, x, y, face, talk, hidden = false) => ({ id, name, portrait: key === 'mentor' ? 'portrait_mentor' : 'portrait_' + key, sprite: 'npc_' + key, x, y, face, ...(hidden ? { hidden: true } : {}), talk });
export const baseSpeakers = { hero: { name: 'Ты', portrait: 'portrait_hero' }, mentor: { name: 'Волонтёр поискового отряда', portrait: 'portrait_mentor' }, parent: { name: 'Мама', portrait: 'portrait_parent' } };
export const FIN = 'Ты справился! Главные правила собраны на твоей «Карточке безопасности». Запомни их.';
export const TRY = ' Попробуй ещё раз!';
/** Детерминированный генератор для расстановки деревьев. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
