import { Comment } from '@type/workspace.types';

const BEFORE_LENGTH = 40;
/** How much of the text before some words has to be the same, to find what is left of them. */
const CONTEXT_LENGTH = 12;
/** What is shown in a page besides its text. */
const NO_TEXT = '.cm-editor, button, select, input, svg, style';

type Anchor = Pick<Comment, 'quote' | 'before'>;

const withoutSpaces = (text: string) => text.replace(/\s+/g, '');

/**
 * Finds where the words of a comment are in a text, both without spaces. The same words can be there more than once, so
 * the place with the most of the same text before it is the one.
 */
export const findQuote = (text: string, { quote, before }: Anchor): { start: number; end: number } | null => {
  if (!quote) return null;

  let best = -1;
  let bestScore = -1;
  for (let start = text.indexOf(quote); start !== -1; start = text.indexOf(quote, start + 1)) {
    let score = 0;
    while (score < before.length && before.at(-1 - score) === text[start - 1 - score]) score++;
    if (score > bestScore) [best, bestScore] = [start, score];
  }
  return best === -1 ? null : { start: best, end: best + quote.length };
};

/**
 * Finds what is left of words that were edited, as when a typo was corrected: they start and end the same, in the same
 * place. Without at least half of them they count as removed.
 */
export const findEditedQuote = (text: string, { quote, before }: Anchor): { start: number; end: number } | null => {
  const context = before.slice(-CONTEXT_LENGTH);
  const needed = Math.max(3, quote.length / 2);
  let best: { start: number; end: number } | null = null;
  let bestKept = 0;

  for (let at = text.indexOf(context); at !== -1; at = context ? text.indexOf(context, at + 1) : -1) {
    const start = at + context.length;
    let first = 0;
    while (first < quote.length && quote[first] === text[start + first]) first++;

    // Further on, the same letters would be there by chance.
    const nearby = text.slice(start + first, start + Math.floor(1.5 * quote.length));
    let last = quote.length - first;
    while (last && !nearby.includes(quote.slice(-last))) last--;

    const kept = first + last;
    if (kept < needed || kept <= bestKept) continue;
    const end = start + first + (last && nearby.indexOf(quote.slice(-last)) + last);
    [best, bestKept] = [{ start, end }, kept];
  }
  return best;
};

/** The text of an element without spaces, and the place in the document of each of its characters. */
const readText = (root: Element) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const places: { node: Text; offset: number }[] = [];
  let text = '';

  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement?.closest(NO_TEXT)) continue;
    Array.from({ length: node.data.length }, (_, offset) => {
      if (/\s/.test(node.data[offset])) return;
      text += node.data[offset];
      places.push({ node, offset });
    });
  }
  return { text, places };
};

/** Finds the words of comments in a page. One is left out when its words were removed. */
export const findRanges = (root: Element, comments: Comment[]): Map<string, Range> => {
  const { text, places } = readText(root);
  const ranges = new Map<string, Range>();

  comments.forEach((comment) => {
    const quote = withoutSpaces(comment.quote);
    const anchor = { quote, before: comment.before };
    const found = findQuote(text, anchor) ?? (quote ? findEditedQuote(text, anchor) : null);
    if (!found) return;
    const range = document.createRange();
    const [start, end] = [places[found.start], places[found.end - 1]];
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset + 1);
    ranges.set(comment.id, range);
  });
  return ranges;
};

/** Describes the selected words, so that they can be found again. */
export const toAnchor = (root: Element, range: Range): Anchor | null => {
  const { text, places } = readText(root);
  const start = places.findIndex(({ node, offset }) => range.comparePoint(node, offset) === 0);
  // Without the code and buttons between the words, which are not looked at to find them again either.
  const quote = Array.from(new Set(places.map(({ node }) => node)))
    .filter((node) => range.intersectsNode(node))
    .map((node) =>
      node.data.slice(
        node === range.startContainer ? range.startOffset : 0,
        node === range.endContainer ? range.endOffset : undefined
      )
    )
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return start === -1 || !quote ? null : { quote, before: text.slice(Math.max(0, start - BEFORE_LENGTH), start) };
};
