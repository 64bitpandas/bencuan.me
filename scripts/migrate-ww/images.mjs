import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import sharp from 'sharp';
import { IMG_DIR, IMG_URL, LOGO, MAX_IMAGE_WIDTH, OG_IMAGE } from './config.mjs';
import { pool, request } from './util.mjs';

/** Unwraps a substackcdn.com/image/fetch/<options>/<encoded url> link to the original upload. */
export function originalUrl(url) {
  const match = url.match(/^https:\/\/substackcdn\.com\/image\/fetch\/[^/]+(?:,[^/]+)*\/(https?(?::|%3A).+)$/i);
  if (!match) return url;
  return /^https?%3A/i.test(match[1]) ? decodeURIComponent(match[1]) : match[1];
}

/** Collects the images a migration needs, hands out local URLs, then downloads them all at once. */
export class ImageStore {
  /** local path (relative to IMG_DIR) -> { source, resize } */
  wanted = new Map();

  /**
   * resize takes Substack's own image options. Without it, images keep their shape, and animated GIFs are saved
   * untouched.
   */
  add(url, folder, resize) {
    const source = originalUrl(url);
    const name = decodeURIComponent(new URL(source).pathname.split('/').pop());
    const [, stem, ext] = name.match(/^(.*?)(?:\.([a-z0-9]+))?$/i);
    const path = `${folder}/${stem}.${ext?.toLowerCase() === 'gif' && !resize ? 'gif' : 'webp'}`;
    const known = this.wanted.get(path);
    if (known && known.source !== source) throw new Error(`Two images want the name ${path}`);
    this.wanted.set(path, { source, resize: resize ?? `w_${MAX_IMAGE_WIDTH},c_limit` });
    return `${IMG_URL}/${path}`;
  }

  async download() {
    const missing = [...this.wanted].filter(([path]) => !existsSync(join(IMG_DIR, path)));
    const failed = [];
    await pool(missing, 12, async ([path, { source, resize }]) => {
      const isGif = path.endsWith('.gif');
      const url = isGif
        ? source
        : `https://substackcdn.com/image/fetch/${resize},f_webp,q_auto:good/${encodeURIComponent(source)}`;
      try {
        const res = await request(url);
        const type = res.headers.get('content-type') ?? '';
        if (!type.startsWith('image/')) throw new Error(`Expected an image but got ${type} for ${url}`);
        const file = join(IMG_DIR, path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      } catch (e) {
        failed.push(e.message);
      }
    });
    if (failed.length) throw new Error(`${failed.length} images failed:\n${failed.join('\n')}`);
    return { total: this.wanted.size, downloaded: missing.length };
  }
}

/** The newsletter's logo, with its background extended to a 1200x630 social card. */
export async function makeOgImage() {
  if (existsSync(OG_IMAGE)) return;
  const logo = Buffer.from(await (await request(LOGO)).arrayBuffer());
  await sharp(logo)
    .resize(1200, 630, { fit: 'contain', background: '#7287fd', kernel: 'lanczos3' })
    .flatten({ background: '#7287fd' })
    .png({ compressionLevel: 9 })
    .toFile(OG_IMAGE);
}
