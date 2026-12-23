// Loads the archived Substack posts written by scripts/migrate-ww.

export const WW_PATH = '/blog/whimsical-wednesdays';
export const WW_TITLE = 'whimsical wednesdays: the archive';
export const WW_DESCRIPTION = '2 years of weekly substack writing';
export const WW_OG_IMAGE = 'opengraph/whimsical-wednesdays.png';

export interface WWMeta {
  title: string;
  subtitle: string;
  date: string;
  source: string;
  cover: string | null;
  thumbnail: string | null;
  author: { name: string; profile: string; avatar: string };
  likes: number;
  comments: number;
  restacks: number;
}

export interface WWComment {
  id: number;
  name: string | null;
  profile: string | null;
  avatar: string | null;
  isAuthor: boolean;
  date: string;
  edited: boolean;
  deleted: boolean;
  likes: number;
  likedByAuthor: boolean;
  restacks: number;
  html: string;
  replies: WWComment[];
}

export interface WWPost extends WWMeta {
  slug: string;
  body: string;
  thread: WWComment[];
}

const metas = import.meta.glob<WWMeta>('../data/whimsical-wednesdays/*/meta.json', { eager: true, import: 'default' });
const threads = import.meta.glob<WWComment[]>('../data/whimsical-wednesdays/*/comments.json', {
  eager: true,
  import: 'default',
});
const bodies = import.meta.glob<string>('../data/whimsical-wednesdays/*/body.html', {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** Every archived post, newest first. */
export const wwPosts: WWPost[] = Object.entries(metas)
  .map(([path, meta]) => {
    const dir = path.replace(/\/meta\.json$/, '');
    return {
      ...meta,
      slug: dir.split('/').pop()!,
      body: bodies[`${dir}/body.html`],
      thread: threads[`${dir}/comments.json`],
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

// Substack shows dates in the reader's timezone. Use the author's, so that builds agree wherever they run.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', ...options }).format(new Date(date));

export const wwDate = (date: string) => format(date, { month: 'short', day: 'numeric', year: 'numeric' });
export const wwMonth = (date: string) => format(date, { month: 'long', year: 'numeric' });
