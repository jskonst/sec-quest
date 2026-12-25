import { createHash, type Hash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Stable, relative-path-scoped digest; neither timestamps nor checkout path influence URLs. */
export function assetVersion(root: string): string {
  const hash = createHash('sha256');
  const visit = (dir: string, prefix: string, out: Hash): void => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      const file = join(dir, entry.name);
      const relative = prefix + entry.name;
      if (entry.isDirectory()) visit(file, relative + '/', out);
      else if (entry.isFile()) {
        const bytes = readFileSync(file);
        out.update(relative + '\0' + bytes.length + '\0').update(bytes);
      }
    }
  };
  visit(root, '', hash);
  return hash.digest('hex').slice(0, 16);
}
