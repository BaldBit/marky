import { Note, Page } from '@type/workspace.types';

import { getTitle } from './index';

const BEFORE_MATCH = 50;
const SNIPPET_LENGTH = 180;

/** Pages and notes are replaced when they change, so a text belongs to its object for as long as that exists. */
const texts = new WeakMap<Pick<Page, 'content'>, { text: string; lower: string }>();

/** The words of markdown as they are read, without link targets and most of the markup. */
export const toPlainText = (markdown: string) =>
  markdown
    // A page list only has its rule.
    .replace(/^```pages[ \t]*\n[^`]*```/gm, ' ')
    .replace(/<\/?(?:details|summary)\b[^>]*>/gi, ' ')
    .replace(/&#(x[\da-f]{2}|\d{2,3});/gi, (_, code: string) => String.fromCharCode(Number(code.replace(/^x/i, '0x'))))
    .replace(/^([ \t]*>[ \t]*)\[!\w+\][ \t]*$/gm, '$1')
    .replace(/!?\[([^\]]*)\]\((?:\\.|[^\s()\\]|\([^\s()]*\))*\)/g, '$1')
    .replace(
      /^[ \t]*(?:#{1,6}|>|[*_-]{3,}[ \t]*$|(?:[*+-]|\d+[.)])(?=\s)(?: \[[ xX]\])?|\|?(?:[ \t]*:?-+:?[ \t]*\|)+)[ \t]*/gm,
      ''
    )
    .replace(/\*\*|`|\|/g, '')
    .replace(/\\([!-/:-@[-`{-~])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

const getText = (page: Pick<Page, 'content'>) => {
  let known = texts.get(page);
  if (!known) {
    const text = toPlainText(page.content);
    known = { text, lower: text.toLowerCase() };
    texts.set(page, known);
  }
  return known;
};

export const getTerms = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

const getRank = (page: Page, terms: string[]) => {
  const title = getTitle(page).toLowerCase();
  const phrase = terms.join(' ');

  if (title === phrase) return 5;
  if (title.startsWith(phrase)) return 4;
  if (terms.every((term) => title.includes(term))) return 3;
  if (terms.some((term) => title.includes(term) || page.tags?.includes(term))) return 2;
  return getText(page).lower.includes(phrase) ? 1 : 0;
};

const getSnippet = (page: Pick<Page, 'content'>, terms: string[]) => {
  const { text, lower } = getText(page);
  const found = terms.map((term) => lower.indexOf(term)).filter((index) => index !== -1);
  if (!found.length) return '';

  const start = Math.max(0, Math.min(...found) - BEFORE_MATCH);
  const end = start + SNIPPET_LENGTH;
  return `${start ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
};

export type SearchResult<T extends Page> = { page: T; snippet: string };

/**
 * Finds the pages that have all the tags, and all the words of the query in their title, content or tags.
 * Matching titles come first, and then the pages that changed last.
 */
export const searchPages = <T extends Page>(pages: T[], query: string, tags: string[]): SearchResult<T>[] => {
  const terms = getTerms(query);
  const matches = (page: T, term: string) =>
    getTitle(page).toLowerCase().includes(term) ||
    getText(page).lower.includes(term) ||
    page.tags?.some((tag) => tag.includes(term));

  return pages
    .filter((page) => tags.every((tag) => page.tags?.includes(tag)) && terms.every((term) => matches(page, term)))
    .map((page) => ({ page, rank: terms.length ? getRank(page, terms) : 0 }))
    .sort((a, b) => b.rank - a.rank || b.page.updatedAt - a.page.updatedAt)
    .map(({ page }) => ({ page, snippet: getSnippet(page, terms) }));
};

export type NoteResult = { note: Note; snippet: string };

/** Finds the notes that have all the words of the query. Those that changed last come first. */
export const searchNotes = (notes: Note[], query: string): NoteResult[] => {
  const terms = getTerms(query);
  return notes
    .filter((note) => terms.every((term) => getText(note).lower.includes(term)))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((note) => ({ note, snippet: getSnippet(note, terms) }));
};
