// Загрузка графики по манифесту: PNG из public/assets/ или встроенная заглушка.
import { ASSETS, FONT_FAMILY, FONT_FILE, type AssetSpec } from '../assets/manifest';
import { makePlaceholder } from '../assets/placeholders';

/** Для этих файлов допускается любой размер (рисуются с масштабированием). */
declare const __ASSET_VERSION__: string;

/** Cache key changes whenever the actual bundled asset set changes. */
export function assetUrl(base: string, file: string): string {
  return base + 'assets/' + file + '?v=' + __ASSET_VERSION__;
}

const FLEXIBLE = new Set(['map_world', 'logo']);

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export class Assets {
  private images = new Map<string, CanvasImageSource>();
  private grays = new Map<string, HTMLCanvasElement>();
  readonly fromFiles: string[] = [];
  readonly placeholders: string[] = [];

  static async load(base: string): Promise<Assets> {
    const a = new Assets();
    await Promise.all([a.loadFont(base), ...ASSETS.map((spec) => a.loadOne(base, spec))]);
    console.info(
      '[assets] из файлов: ' + (a.fromFiles.join(', ') || 'нет') + '\n[assets] заглушки: ' + (a.placeholders.join(', ') || 'нет'),
    );
    return a;
  }

  private async loadFont(base: string): Promise<void> {
    try {
      const face = new FontFace(FONT_FAMILY, 'url(' + assetUrl(base, FONT_FILE) + ')');
      await face.load();
      (document.fonts as unknown as { add(f: FontFace): void }).add(face);
    } catch {
      /* шрифта нет — используем системный моноширинный */
    }
  }

  private async loadOne(base: string, spec: AssetSpec): Promise<void> {
    const img = await loadImage(assetUrl(base, spec.file));
    if (img && (FLEXIBLE.has(spec.key) || (img.naturalWidth === spec.width && img.naturalHeight === spec.height))) {
      this.images.set(spec.key, img);
      this.fromFiles.push(spec.file);
      return;
    }
    if (img) {
      console.warn(
        '[assets] ' + spec.file + ': размер ' + img.naturalWidth + '×' + img.naturalHeight + ', ожидается ' + spec.width + '×' + spec.height + '. Использована заглушка.',
      );
    }
    this.images.set(spec.key, makePlaceholder(spec));
    this.placeholders.push(spec.file);
  }

  get(key: string): CanvasImageSource {
    const img = this.images.get(key);
    if (!img) throw new Error('Нет графики: ' + key);
    return img;
  }

  /** Серая версия картинки (для закрытых локаций); кэшируется. */
  gray(key: string): HTMLCanvasElement {
    const cached = this.grays.get(key);
    if (cached) return cached;
    const src = this.get(key) as HTMLImageElement | HTMLCanvasElement;
    const w = 'naturalWidth' in src ? src.naturalWidth : src.width;
    const h = 'naturalHeight' in src ? src.naturalHeight : src.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(src, 0, 0);
    const d = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      const g = Math.round(d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) * 0.7 + 30;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = g;
    }
    ctx.putImageData(d, 0, 0);
    this.grays.set(key, c);
    return c;
  }
}
