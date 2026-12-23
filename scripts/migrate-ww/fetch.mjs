import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { CACHE_DIR, SUBSTACK } from './config.mjs';
import { pool, request } from './util.mjs';

async function cachedJson(name, refresh, load) {
  const file = join(CACHE_DIR, name);
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const data = await load();
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2));
  return data;
}

/** Every published post, newest first, with its full body. */
export const fetchPosts = refresh =>
  cachedJson('posts.json', refresh, async () => {
    const posts = [];
    let cursor = null;
    do {
      const query = new URLSearchParams({ limit: '50', ...(cursor && { cursor }) });
      const page = await (await request(`${SUBSTACK}/api/v1/posts?${query}`)).json();
      posts.push(...page.posts);
      cursor = page.nextCursor;
    } while (cursor);
    return posts;
  });

/** Comment trees keyed by post id. */
export async function fetchComments(posts, refresh) {
  const byPost = {};
  await pool(posts, 6, async post => {
    byPost[post.id] = await cachedJson(`comments-${post.id}.json`, refresh, async () => {
      const url = `${SUBSTACK}/api/v1/post/${post.id}/comments?token=&all_comments=true&sort=best_first`;
      return (await (await request(url)).json()).comments;
    });
  });
  return byPost;
}
