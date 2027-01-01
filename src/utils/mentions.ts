import { Page } from '@type/workspace.types';

import { pageLink } from './links';

/** What a name can be in without being a mention: code, links, images, addresses and HTML tags. */
const SKIPPED = [
  '(?:^|\\n)[ >]*(`{3,}|~{3,})[^\\n]*\\n[\\s\\S]*?(?:\\n[ >]*\\1|$)',
  '(`+)(?!`)[^\\n]*?[^`\\n]\\2(?!`)',
  '!?\\[(?:\\\\.|[^\\[\\]\\\\]|\\[[^\\[\\]]*\\])*\\](?:\\([^()\\n]*(?:\\([^()\\n]*\\)[^()\\n]*)*\\)|\\[[^\\]]*\\])',
  '<[^>\\n]*>',
  'https?:\\/\\/\\S+',
].join('|');

/** Short names, such as "To", would be found everywhere. */
const MIN_LENGTH = 3;

const createPattern = (title: string) => {
  const name = title.trim();
  if (name.length < MIN_LENGTH) return null;

  // A hyphen stays as it is: with the flag for letters of all languages, escaping it is an error.
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\s+/g, '\\s+');
  // A name is a whole word. The part before it is matched too, as looking back does not work in every browser.
  return new RegExp(`${SKIPPED}|(^|[^\\p{L}\\p{N}_])(${escaped})(?![\\p{L}\\p{N}_])`, 'giu');
};

/** Returns a function that tells whether a text names a page without linking to it. */
export const createMentionFinder = (title: string) => {
  const pattern = createPattern(title);
  const known = new WeakMap<Page, boolean>();
  const search = title.trim().toLowerCase().split(/\s+/)[0];

  return (page: Page) => {
    if (!pattern) return false;
    let found = known.get(page);
    if (found === undefined) {
      // Most texts do not have the first word at all, which is quick to find out.
      found =
        page.content.toLowerCase().includes(search) &&
        Array.from(page.content.matchAll(pattern)).some(([, , , , name]) => name !== undefined);
      known.set(page, found);
    }
    return found;
  };
};

/** Turns every mention of a page into a link to it. */
export const linkMentions = (markdown: string, { id, title }: Pick<Page, 'id' | 'title'>) => {
  const pattern = createPattern(title);
  if (!pattern) return markdown;

  return markdown.replace(pattern, (match, _fence, _code, before, name) =>
    name === undefined ? match : `${before}[${name}](${pageLink(id)})`
  );
};
