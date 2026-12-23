import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { FONT_DIR } from './config.mjs';
import { pool, request } from './util.mjs';

const CSS_URL = 'https://fonts.googleapis.com/css2?family=Spectral:ital,wght@0,400;0,600;1,400&display=swap';
// Google serves woff2 only to browsers it recognises.
const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

/** Saves Spectral, the (OFL licensed) typeface Substack sets post bodies in. Its bold text is really weight 600. */
export async function downloadFonts() {
  mkdirSync(FONT_DIR, { recursive: true });
  const css = await (await request(CSS_URL, { headers: { 'User-Agent': BROWSER } })).text();
  const faces = [...css.matchAll(/\/\* (latin(?:-ext)?) \*\/\s*@font-face \{(.*?)\}/gs)].map(([, subset, rule]) => ({
    subset,
    style: rule.match(/font-style: (\w+)/)[1],
    weight: rule.match(/font-weight: (\d+)/)[1],
    url: rule.match(/url\((.*?)\)/)[1],
  }));
  if (faces.length !== 6) throw new Error(`Expected 6 Spectral files but found ${faces.length}`);
  await pool(faces, 4, async ({ subset, style, weight, url }) => {
    const file = join(FONT_DIR, `spectral-${subset}-${weight}-${style}.woff2`);
    if (!existsSync(file)) writeFileSync(file, Buffer.from(await (await request(url)).arrayBuffer()));
  });
}
