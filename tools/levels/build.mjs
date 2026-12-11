// Сборка JSON уровней 2–6: node tools/levels/build.mjs
// Карты и диалоги удобнее править здесь (помощники для прямоугольников), результат — src/data/level2..6.json.
import { writeFileSync } from 'node:fs';
import level2 from './l2.mjs';
import level3 from './l3.mjs';
import level4 from './l4.mjs';
import level5 from './l5.mjs';
import level6 from './l6.mjs';

const levels = [level2(), level3(), level4(), level5(), level6()];
levels.forEach((l, i) => {
  const file = new URL('../../src/data/level' + (i + 2) + '.json', import.meta.url);
  writeFileSync(file, JSON.stringify(l, null, 2) + '\n');
  console.log('level' + (i + 2) + '.json', l.id, Object.keys(l.dialogs).length + ' реплик');
});
