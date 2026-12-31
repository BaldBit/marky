import { Page } from '@type/workspace.types';

import { getTitle } from './index';
import { toPlainText } from './search';

/**
 * Finds the pages that have every word, those with the words in their title first. It runs in the exported website,
 * so it has to stay plain JavaScript. The page only allows a script with exactly this text: `SEARCH_SCRIPT_HASH` has to
 * change with it, which a test checks.
 */
export const SEARCH_SCRIPT = `
const pages = JSON.parse(document.getElementById('index').textContent);
const input = document.querySelector('input');
const results = document.getElementById('results');
const status = document.getElementById('status');
const add = (parent, name, text) => {
  const element = document.createElement(name);
  element.textContent = text;
  parent.append(element);
  return element;
};
const search = () => {
  const words = input.value.toLowerCase().split(/\\s+/).filter(Boolean);
  const has = (text, word) => text.toLowerCase().includes(word);
  const found = !words.length ? [] : pages
    .filter((page) => words.every((word) => has(page.title + ' ' + page.tags, word) || has(page.text, word)))
    .map((page) => ({ page, rank: words.filter((word) => has(page.title, word)).length }))
    .sort((a, b) => b.rank - a.rank);
  results.replaceChildren();
  found.slice(0, 50).forEach(({ page }) => {
    const item = add(results, 'li', '');
    add(item, 'a', page.title).href = page.url;
    const at = Math.min(...words.map((word) => page.text.toLowerCase().indexOf(word)).filter((index) => index >= 0));
    if (Number.isFinite(at)) {
      const start = Math.max(0, at - 50);
      const end = start + 180;
      add(item, 'p', (start ? '…' : '') + page.text.slice(start, end) + (end < page.text.length ? '…' : ''));
    }
  });
  status.textContent = !words.length ? '' : found.length ? found.length + (found.length === 1 ? ' page' : ' pages') : 'Nothing found';
};
input.addEventListener('input', search);
search();
`;

export const SEARCH_SCRIPT_HASH = 'sha256-Zn0UM76JiLQd5b+L/AXT4GQUSfsZBsU9WZ3MlIRxsk0=';

/** What the search looks through. "<" is written as an escape, so that no text can end the element it is in. */
export const toSearchIndex = (paths: Map<Page, string>, toUrl: (path: string) => string) =>
  JSON.stringify(
    Array.from(paths, ([page, path]) => ({
      title: getTitle(page),
      tags: (page.tags ?? []).join(' '),
      text: toPlainText(page.content),
      url: toUrl(path),
    }))
  ).replace(/</g, '\\u003c');
