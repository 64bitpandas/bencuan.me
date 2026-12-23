import * as cheerio from 'cheerio';
import katex from 'katex';
import { AVATAR, BASE_PATH, SUBSTACK } from './config.mjs';

const attrs = el => JSON.parse(el.attr('data-attrs') || '{}');

/** Points links between Substack posts at their migrated copies. Returns null for any other link. */
export function localPostLink(href, slugs) {
  const match = href.match(
    /^https?:\/\/(?:bencuan\.substack\.com|open\.substack\.com\/pub\/bencuan)\/p\/([\w-]+)(\/comments)?/,
  );
  if (!match || !slugs.has(match[1])) return null;
  const anchor = match[2] ? '#comments' : (href.match(/#.+$/)?.[0] ?? '');
  return `${BASE_PATH}/${match[1]}${anchor}`;
}

/** Substack fills gallery rows with three images, using rows of two so that no image is left alone. */
export function galleryRows(count) {
  if (count <= 3) return [count];
  const twos = [0, 2, 1][count % 3];
  return [...Array((count - twos * 2) / 3).fill(3), ...Array(twos).fill(2)];
}

/** Turns the body_html of a post into self-contained HTML. */
export function transformBody(post, { images, slugs }) {
  const $ = cheerio.load(post.body_html, null, false);
  const zoomable = src => $('<a class="image-link" data-zoom></a>').attr('href', src);

  // Subscription boxes and buttons
  $('.subscription-widget-wrap-editor, .subscription-widget-wrap, .embedded-publication-subscribe').remove();
  $('.button-wrapper').each((_, el) => {
    const href = $(el).find('a').attr('href') ?? '';
    if (href.startsWith(`${SUBSTACK}/subscribe`) || href.endsWith('/comments')) $(el).remove();
  });

  // Images
  $('.captioned-image-container').each((_, el) => {
    const box = $(el);
    const img = box.find('img').first();
    const data = attrs(img);
    const src = images.add(data.src, post.slug);
    const clean = $('<img class="sizing-normal" loading="lazy" decoding="async">').attr({
      src,
      width: img.attr('width'),
      height: img.attr('height'),
      alt: data.alt ?? '',
    });
    if (data.title) clean.attr('title', data.title);

    // Images that the author linked somewhere keep that link; the others open full size.
    const link = data.href
      ? $('<a class="image-link" target="_blank" rel="noopener"></a>').attr('href', data.href)
      : zoomable(src);
    const caption = box.find('figcaption').first();
    box.empty().append($('<figure></figure>').append(link.append(clean), caption));
  });

  // Galleries arrive as an empty element with everything in its data
  $('.image-gallery-embed').each((_, el) => {
    const { gallery } = attrs($(el));
    const queue = [...gallery.images];
    const figure = $('<figure class="image-gallery"></figure>');
    for (const length of galleryRows(queue.length)) {
      const row = $(`<div class="image-row length-${length}"></div>`);
      for (const { src } of queue.splice(0, length)) {
        const local = images.add(src, post.slug);
        const img = $('<img loading="lazy" decoding="async">').attr({ src: local, alt: gallery.alt ?? '' });
        row.append(zoomable(local).append(img));
      }
      figure.append(row);
    }
    if (gallery.caption) figure.append($('<figcaption class="image-caption"></figcaption>').text(gallery.caption));
    $(el).replaceWith(figure);
  });

  // Maths becomes MathML, which browsers render without a script
  $('.latex-rendered').each((_, el) => {
    const math = katex.renderToString(attrs($(el)).persistentExpression, { displayMode: true, output: 'mathml' });
    $(el).html(math);
  });

  // Logos inside embedded posts and publications
  $('.embedded-post-publication-logo, .embedded-publication-logo').each((_, el) => {
    $(el).attr({ src: images.add($(el).attr('src'), 'embeds', 'w_112,c_limit'), alt: '' });
  });

  // Links
  $('a[href]').each((_, el) => {
    const link = $(el);
    const local = localPostLink(link.attr('href'), slugs);
    if (local) link.attr('href', local).removeAttr('target').removeAttr('rel');
    link.removeAttr('native');
  });

  // Editor leftovers
  $('[data-attrs]').removeAttr('data-attrs');
  $('[data-component-name]').removeAttr('data-component-name');
  $('[contenteditable]').removeAttr('contenteditable');

  return $.html().trim() + '\n';
}

const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function renderText(node, slugs) {
  if (node.type === 'hardBreak' || node.type === 'hard_break') return '<br>';
  if (node.type !== 'text') throw new Error(`Unhandled comment node: ${node.type}`);
  return (node.marks ?? []).reduce((html, mark) => {
    if (mark.type === 'link') {
      const href = localPostLink(mark.attrs.href, slugs) ?? mark.attrs.href;
      if (!/^(https?:|mailto:|\/)/i.test(href)) return html;
      return `<a href="${escapeHtml(href)}" rel="noopener nofollow">${html}</a>`;
    }
    const tag = { bold: 'strong', strong: 'strong', italic: 'em', em: 'em', code: 'code', strike: 's' }[mark.type];
    if (!tag) throw new Error(`Unhandled comment mark: ${mark.type}`);
    return `<${tag}>${html}</${tag}>`;
  }, escapeHtml(node.text));
}

/** Keeps only what the site shows of a comment, and of its replies. */
export function transformComment(comment, { images, slugs }) {
  const paragraphs = comment.body_json
    ? comment.body_json.content.map(p => {
        if (p.type !== 'paragraph') throw new Error(`Unhandled comment block: ${p.type}`);
        return (p.content ?? []).map(n => renderText(n, slugs)).join('');
      })
    : (comment.body ?? '').split(/\n+/).map(escapeHtml);
  return {
    id: comment.id,
    name: comment.name ?? null,
    profile: comment.handle
      ? `https://substack.com/@${comment.handle}`
      : comment.user_id
        ? `https://substack.com/profile/${comment.user_id}`
        : null,
    avatar: comment.photo_url ? images.add(comment.photo_url, 'avatars', AVATAR) : null,
    isAuthor: Boolean(comment.metadata?.is_author),
    date: comment.date,
    edited: Boolean(comment.edited_at),
    deleted: Boolean(comment.deleted),
    likes: comment.reaction_count,
    likedByAuthor: (comment.reactor_names ?? []).includes('Ben Cuan'),
    restacks: comment.restacks,
    html: comment.deleted
      ? ''
      : paragraphs
          .filter(Boolean)
          .map(p => `<p>${p}</p>`)
          .join(''),
    replies: (comment.children ?? []).map(c => transformComment(c, { images, slugs })),
  };
}
