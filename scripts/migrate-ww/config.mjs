import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));

export const ROOT = join(here, '..', '..');
export const SUBSTACK = 'https://bencuan.substack.com';

/** Raw API responses, kept so that re-runs work offline. Ignored by git. */
export const CACHE_DIR = join(here, '.cache');
/** One folder per post: meta.json, body.html, comments.json */
export const DATA_DIR = join(ROOT, 'src/data/whimsical-wednesdays');
export const FONT_DIR = join(ROOT, 'src/assets/fonts/spectral');

/** Where images are written, and the URL they are served from. */
export const IMG_DIR = join(ROOT, 'public/img/whimsical-wednesdays');
export const IMG_URL = '/img/whimsical-wednesdays';

/** Where the archive lives on bencuan.me. */
export const BASE_PATH = '/blog/whimsical-wednesdays';

/** Images are saved as WebP, no wider than this. Animated GIFs are kept as they are. */
export const MAX_IMAGE_WIDTH = 2400;

/** Avatars are shown at 32 to 36px. */
export const AVATAR = 'w_96,h_96,c_fill';

/** The newsletter's logo: a hand-drawn panda on a flat purple background. */
export const LOGO =
  'https://substack-post-media.s3.amazonaws.com/public/images/ef09d503-eeb6-417a-99cf-9d8ad98f10a6_460x460.png';
export const OG_IMAGE = join(ROOT, 'public/img/opengraph/whimsical-wednesdays.png');
