#!/usr/bin/env node

/**
 * Checks the migrated posts against the cached Substack responses, and the built pages in dist/ if there are any.
 * Exits with an error if anything was lost or still depends on Substack's CDN.
 */
import * as cheerio from 'cheerio';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { BASE_PATH, DATA_DIR, IMG_URL, ROOT } from './config.mjs';
import { fetchComments, fetchPosts } from './fetch.mjs';

const posts = await fetchPosts(false);
const comments = await fetchComments(posts, false);
const problems = [];
const totals = { posts: 0, images: 0, galleries: 0, footnotes: 0, embeds: 0, comments: 0, pages: 0 };

const words = $ => $.root().text().replace(/\s+/g, '');
const flatten = (list, key) => list.flatMap(c => [c, ...flatten(c[key] ?? [], key)]);
const served = url => existsSync(join(ROOT, 'public', url));

function checkHtml(where, $, postSlugs) {
  $('img').each((_, el) => {
    const src = $(el).attr('src') ?? '';
    if (!src) return; // the lightbox starts out empty
    if (!src.startsWith('/')) problems.push(`${where}: remote image ${src}`);
    else if (!served(src)) problems.push(`${where}: missing image ${src}`);
  });
  $('a[href^="#"]').each((_, el) => {
    const id = $(el).attr('href').slice(1);
    if (!$(`[id="${id}"]`).length) problems.push(`${where}: broken anchor #${id}`);
  });
  $(`a[href^="${BASE_PATH}/"]`).each((_, el) => {
    const slug = $(el)
      .attr('href')
      .slice(BASE_PATH.length + 1)
      .split(/[#?/]/)[0];
    if (!postSlugs.has(slug)) problems.push(`${where}: broken post link ${slug}`);
  });
  if (/substackcdn|substack-post-media|bucketeer/.test($.html())) problems.push(`${where}: refers to the Substack CDN`);
  if ($('form, .subscription-widget, [data-attrs]').length) problems.push(`${where}: Substack UI left over`);
  if (/href="https:\/\/bencuan\.substack\.com\/(subscribe|p\/)/.test($.html()))
    problems.push(`${where}: links to old post`);
}

const slugs = new Set(posts.map(p => p.slug));
for (const post of posts) {
  const dir = join(DATA_DIR, post.slug);
  const body = readFileSync(join(dir, 'body.html'), 'utf8');
  const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
  const thread = JSON.parse(readFileSync(join(dir, 'comments.json'), 'utf8'));

  const before = cheerio.load(post.body_html, null, false);
  const after = cheerio.load(body, null, false);
  const same = (what, a, b) => a === b || problems.push(`${post.slug}: ${what} was ${a}, now ${b}`);

  // Text: identical apart from what was removed on purpose, and what Substack fills in with a script
  const gallery = before('.image-gallery-embed')
    .toArray()
    .map(el => JSON.parse(before(el).attr('data-attrs')).gallery);
  const removed = before('.subscription-widget-wrap-editor, .button-wrapper');
  removed.remove();
  after('.image-gallery figcaption, .latex-rendered math').remove();
  same('text', words(before), words(after));

  const count = sel => [before(sel).length, after(sel).length];
  same('images', ...count('.captioned-image-container img'));
  same('gallery images', gallery.flatMap(g => g.images).length, after('.image-gallery img').length);
  same('footnotes', ...count('.footnote'));
  same('footnote anchors', ...count('.footnote-anchor'));
  same('embeds', ...count('iframe, .embedded-post, .embedded-publication'));
  same('maths', ...count('.latex-rendered'));
  same('likes', post.reaction_count, meta.likes);
  same('restacks', post.restacks, meta.restacks);
  if (meta.cover && !served(meta.cover)) problems.push(`${post.slug}: missing cover`);

  const oldThread = flatten(comments[post.id], 'children');
  const newThread = flatten(thread, 'replies');
  same('comment count', post.comment_count, newThread.length);
  same('comment ids', oldThread.map(c => c.id).join(), newThread.map(c => c.id).join());
  same('comment likes', oldThread.map(c => c.reaction_count).join(), newThread.map(c => c.likes).join());
  newThread.forEach((c, i) => {
    const text = cheerio.load(c.html, null, false);
    same(`comment ${c.id}`, (oldThread[i].body ?? '').replace(/\s+/g, ''), words(text));
    if (!c.profile) problems.push(`${post.slug}: comment ${c.id} has no profile link`);
    if (c.avatar && !served(c.avatar)) problems.push(`${post.slug}: missing avatar ${c.avatar}`);
  });
  checkHtml(post.slug, cheerio.load(body, null, false), slugs);

  totals.posts++;
  totals.images += after('.captioned-image-container img, .image-gallery img').length;
  totals.galleries += gallery.length;
  totals.footnotes += after('.footnote').length;
  totals.embeds += after('iframe, .embedded-post, .embedded-publication').length;
  totals.comments += newThread.length;
}

for (const path of ['', ...[...slugs].map(s => `/${s}`)]) {
  const file = join(ROOT, 'dist', BASE_PATH, path, 'index.html');
  if (!existsSync(file)) continue;
  checkHtml(`dist${path || '/'}`, cheerio.load(readFileSync(file, 'utf8')), slugs);
  totals.pages++;
}

console.log(totals);
if (problems.length) {
  console.error(`${problems.length} problems:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`No problems found (images served from ${IMG_URL})`);
