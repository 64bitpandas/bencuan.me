import { jQueryFactory } from 'jquery/factory';
import { JSDOM } from 'jsdom';

function query(dom, root, html) {
  const $ = jQueryFactory(dom.window);
  return Object.assign($, { root: () => $(root), html });
}

/** Loads a piece of HTML, such as the body of a post, to query and edit with jQuery. */
export function loadFragment(html) {
  const dom = new JSDOM('');
  const { body } = dom.window.document;
  body.innerHTML = html;
  return query(dom, body, () => body.innerHTML);
}

/** Loads a whole page. */
export function loadPage(html) {
  const dom = new JSDOM(html);
  return query(dom, dom.window.document.documentElement, () => dom.serialize());
}
