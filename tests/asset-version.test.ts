import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assetVersion } from '../tools/asset-version.ts';

test('графика: стабильный хеш не зависит от времени или папки, но меняется при изменении файла', () => {
  const a = mkdtempSync(join(tmpdir(), 'assets-a-'));
  const b = mkdtempSync(join(tmpdir(), 'assets-b-'));
  try {
    for (const dir of [a,b]) {
      mkdirSync(join(dir,'nested'));
      writeFileSync(join(dir,'portrait.png'),'same image');
      writeFileSync(join(dir,'nested','title.webp'),'same cover');
    }
    const original = assetVersion(a);
    assert.match(original, /^[0-9a-f]{16}$/);
    utimesSync(join(b,'portrait.png'), 2, 2);
    assert.equal(assetVersion(b), original);
    writeFileSync(join(b,'portrait.png'),'new image');
    assert.notEqual(assetVersion(b), original);
  } finally {
    rmSync(a,{recursive:true,force:true});
    rmSync(b,{recursive:true,force:true});
  }
});
