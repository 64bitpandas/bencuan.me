#!/usr/bin/env node

/**
 * Migrates https://bencuan.substack.com to /blog/whimsical-wednesdays.
 * See README.md for what it writes and how to run it.
 */
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { AVATAR, DATA_DIR } from './config.mjs';
import { fetchComments, fetchPosts } from './fetch.mjs';
import { downloadFonts } from './fonts.mjs';
import { ImageStore, makeOgImage } from './images.mjs';
import { transformBody, transformComment } from './transform.mjs';

const refresh = process.argv.includes('--refresh');
const writeJson = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');

const posts = await fetchPosts(refresh);
const comments = await fetchComments(posts, refresh);
console.log(`Fetched ${posts.length} posts`);

const images = new ImageStore();
const context = { images, slugs: new Set(posts.map(p => p.slug)) };

for (const post of posts) {
  if (post.audience !== 'everyone') throw new Error(`${post.slug} is not public`);
  const dir = join(DATA_DIR, post.slug);
  mkdirSync(dir, { recursive: true });

  const author = post.publishedBylines[0];
  writeJson(join(dir, 'meta.json'), {
    title: post.title,
    subtitle: post.subtitle?.trim() ?? '',
    date: post.post_date,
    source: post.canonical_url,
    cover: post.cover_image ? images.add(post.cover_image, post.slug) : null,
    thumbnail: post.cover_image ? images.add(post.cover_image, 'thumbnails', 'w_480,h_321,c_fill,g_auto') : null,
    author: {
      name: author.name,
      profile: `https://substack.com/@${author.handle}`,
      avatar: images.add(author.photo_url, 'avatars', AVATAR),
    },
    likes: post.reaction_count,
    comments: post.comment_count,
    restacks: post.restacks,
  });
  writeFileSync(join(dir, 'body.html'), transformBody(post, context));
  writeJson(
    join(dir, 'comments.json'),
    comments[post.id].map(c => transformComment(c, context)),
  );
}

const [{ total, downloaded }] = await Promise.all([images.download(), downloadFonts(), makeOgImage()]);
console.log(`Saved ${total} images (${downloaded} new)`);
