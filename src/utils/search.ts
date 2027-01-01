import { Note, Page } from '@type/workspace.types';

import { getTitle } from './index';

const BEFORE_MATCH = 50;
const SNIPPET_LENGTH = 180;

/** Pages and notes are replaced when they change, so a text belongs to its object for as long as that exists. */
const texts = new WeakMap<Pick<Page, 'content'>, { text: string; lower: string; words?: Set<string> }>();

/** Lower case and without accents, so that "cafe" finds "Café". Every letter keeps its place. */
const simplify = (text: string) =>
  text.replace(/[\u00c0-\u024f\u1e00-\u1eff]/g, (letter) => letter.normalize('NFD')[0]).toLowerCase();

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
    known = { text, lower: simplify(text) };
    texts.set(page, known);
  }
  return known;
};

/** A word, or words in quotes, with everything that counts as finding it. */
export type Term = string[];

/** The words of a query, all of which have to be found. Words in quotes have to be next to each other. */
export const getTerms = (query: string): Term[] =>
  Array.from(simplify(query).matchAll(/"([^"]+)"|[^\s"]+/g), ([word, quoted]) => [(quoted ?? word).trim()]).filter(
    ([word]) => word
  );

const has = (text: string, term: Term) => term.some((word) => text.includes(word));

/** How many typing mistakes a word can have: none when it is short, as it would be like too many others. */
const getMaxMistakes = ({ length }: string) => (length < 4 ? 0 : length < 8 ? 1 : 2);

/**
 * Counts the letters that are wrong, missing, too many or swapped in a word, up to a limit. What the other word has after
 * the same number of letters does not count, because the typed one may not be finished.
 */
const countMistakes = (typed: string, word: string, limit: number) => {
  let previous: number[] = [];
  let current = Array.from({ length: typed.length + 1 }, (_, index) => index);
  let best = Infinity;

  for (let i = 1; i <= Math.min(word.length, typed.length + limit); i++) {
    const next = [i];
    for (let j = 1; j <= typed.length; j++) {
      const isSame = typed[j - 1] === word[i - 1];
      next[j] = Math.min(current[j] + 1, next[j - 1] + 1, current[j - 1] + (isSame ? 0 : 1));
      if (i > 1 && j > 1 && typed[j - 1] === word[i - 2] && typed[j - 2] === word[i - 1]) {
        next[j] = Math.min(next[j], previous[j - 2] + 1);
      }
    }
    if (i === word.length || typed.length > 4) best = Math.min(best, next[typed.length]);
    if (Math.min(...next) > limit) break;
    previous = current;
    current = next;
  }
  return best;
};

const toWords = (text: string) => text.match(/[\p{L}\p{N}]+/gu) ?? [];

const getWords = (page: Pick<Page, 'content'>) => {
  const known = getText(page);
  known.words ??= new Set(toWords(known.lower));
  return known.words;
};

/**
 * Adds to each term the words in the pages and notes that are almost the same, for when nothing was found. They have to
 * start with the same letter, which is rarely mistyped.
 */
export const addSimilar = (terms: Term[], items: (Pick<Page, 'content'> & Partial<Page>)[]): Term[] => {
  const words = new Set<string>();
  items.forEach((item) => {
    getWords(item).forEach((word) => words.add(word));
    toWords(simplify([item.title ?? '', ...(item.tags ?? [])].join(' '))).forEach((word) => words.add(word));
  });

  return terms.map((term) => {
    const [typed] = term;
    const limit = getMaxMistakes(typed);
    if (!limit || typed.includes(' ')) return term;
    const byMistakes: string[][] = [];
    words.forEach((word) => {
      if (word[0] !== typed[0] || word.length < typed.length - limit) return;
      const mistakes = countMistakes(typed, word, limit);
      if (mistakes <= limit) (byMistakes[mistakes] ??= []).push(word);
    });
    return [typed, ...(byMistakes.find(Boolean) ?? [])];
  });
};

const getRank = (page: Page, terms: Term[]) => {
  const title = simplify(getTitle(page));
  const phrase = terms.map(([word]) => word).join(' ');

  if (title === phrase) return 5;
  if (title.startsWith(phrase)) return 4;
  if (terms.every((term) => has(title, term))) return 3;
  if (terms.some((term) => has(title, term) || page.tags?.some((tag) => term.includes(tag)))) return 2;
  return getText(page).lower.includes(phrase) ? 1 : 0;
};

const getSnippet = (page: Pick<Page, 'content'>, terms: Term[]) => {
  const { text, lower } = getText(page);
  const found = terms
    .flat()
    .map((word) => lower.indexOf(word))
    .filter((index) => index !== -1);
  if (!found.length) return '';

  const start = Math.max(0, Math.min(...found) - BEFORE_MATCH);
  const end = start + SNIPPET_LENGTH;
  return `${start ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
};

export type SearchFilter = {
  tags?: string[];
  spaceId?: string;
  /** Only what changed after this time. */
  since?: number;
  isTitleOnly?: boolean;
};

const fits = ({ spaceId, updatedAt }: Page | Note, filter: SearchFilter) =>
  (!filter.spaceId || spaceId === filter.spaceId) && updatedAt >= (filter.since ?? 0);

export type SearchResult<T extends Page> = { page: T; snippet: string };

/**
 * Finds the pages that have all the tags, and all the terms in their title, content or tags.
 * Matching titles come first, and then the pages that changed last.
 */
export const searchPages = <T extends Page>(
  pages: T[],
  terms: Term[],
  filter: SearchFilter = {}
): SearchResult<T>[] => {
  const matches = (page: T, term: Term) =>
    has(simplify(getTitle(page)), term) ||
    (!filter.isTitleOnly && (has(getText(page).lower, term) || page.tags?.some((tag) => has(simplify(tag), term))));

  return pages
    .filter(
      (page) =>
        fits(page, filter) &&
        (filter.tags ?? []).every((tag) => page.tags?.includes(tag)) &&
        terms.every((term) => matches(page, term))
    )
    .map((page) => ({ page, rank: terms.length ? getRank(page, terms) : 0 }))
    .sort((a, b) => b.rank - a.rank || b.page.updatedAt - a.page.updatedAt)
    .map(({ page }) => ({ page, snippet: filter.isTitleOnly ? '' : getSnippet(page, terms) }));
};

export type NoteResult = { note: Note; snippet: string };

/** Finds the notes that have all the terms. Those that changed last come first. Notes have no title and no tags. */
export const searchNotes = (notes: Note[], terms: Term[], filter: SearchFilter = {}): NoteResult[] =>
  filter.isTitleOnly || filter.tags?.length
    ? []
    : notes
        .filter((note) => fits(note, filter) && terms.every((term) => has(getText(note).lower, term)))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((note) => ({ note, snippet: getSnippet(note, terms) }));

/** Splits a text at the words that were found. These are at the odd places. */
export const splitAtTerms = (text: string, terms: Term[]): string[] => {
  // The longest come first, so that a word is not cut short by another one that it starts with.
  const words = terms
    .flat()
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return [text];

  const parts: string[] = [];
  let end = 0;
  for (const match of simplify(text).matchAll(new RegExp(words.join('|'), 'g'))) {
    parts.push(text.slice(end, match.index), text.slice(match.index, match.index! + match[0].length));
    end = match.index! + match[0].length;
  }
  return [...parts, text.slice(end)];
};
