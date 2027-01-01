import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import { EditorSelection, EditorState, Line, TransactionSpec } from '@codemirror/state';

import { Heading } from './outline';
import { toPlainText } from './search';

/** What is at the start of a line: room and quote signs, and then the mark of a heading, list or task. */
const LINE = /^([ \t]*(?:>[ \t]?)*[ \t]*)(#{1,6}[ \t]+|(?:[*+-]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)?/;
const LIST_ITEM = /^([ \t]*)((?:[*+-]|\d+[.)])[ \t]+)/;
const ADDRESS = /^(?:https?:\/\/|mailto:)\S+$/i;
const PARSE_TIME = 200;

const readLine = ({ text }: Line) => {
  const [, lead, mark = ''] = LINE.exec(text)!;
  return { lead, mark };
};

/** Whether a place is in code, where Markdown means nothing. */
export const isInCode = (state: EditorState, position: number) => {
  for (let node: { name: string; parent: unknown } | null = syntaxTree(state).resolveInner(position, -1); node; ) {
    if (['FencedCode', 'CodeBlock', 'InlineCode'].includes(node.name)) return true;
    node = node.parent as typeof node;
  }
  return false;
};

/** The lines with the selection. One that it only touches the start of is not meant. */
const getSelectedLines = ({ doc, selection }: EditorState) => {
  const lines = new Map<number, Line>();
  selection.ranges.forEach(({ from, to, empty }) => {
    for (let { number } = doc.lineAt(from); number <= doc.lineAt(to).number; number++) {
      const line = doc.line(number);
      if (empty || line.from < to || line.from === from) lines.set(number, line);
    }
  });
  return [...lines.values()].sort((a, b) => a.number - b.number);
};

const countAt = (text: string, char: string) => {
  let count = 0;
  while (text[count] === char) count++;
  return count;
};
const countAtEnd = (text: string, char: string) => countAt(Array.from(text).reverse().join(''), char);

/** Two stars are bold and one is italic, so three are both. */
const isMarked = (count: number, marker: string) => (marker === '*' ? count % 2 === 1 : count >= marker.length);

export type FormatMarker = '**' | '*' | '~~' | '`';

/** Puts a marker around the selected text or the word with the cursor, or takes it away. */
export const toggleFormat = (state: EditorState, marker: FormatMarker): TransactionSpec => {
  const { doc } = state;
  const [char, size] = [marker[0], marker.length];

  return {
    ...state.changeByRange((range) => {
      const target = range.empty ? state.wordAt(range.head) ?? range : range;
      if (target.empty) {
        const { from, to } = doc.lineAt(range.head);
        const around = Math.min(
          countAtEnd(doc.sliceString(from, range.head), char),
          countAt(doc.sliceString(range.head, to), char)
        );
        return isMarked(around, marker)
          ? {
              changes: { from: range.head - size, to: range.head + size },
              range: EditorSelection.cursor(range.head - size),
            }
          : {
              changes: { from: range.head, insert: marker + marker },
              range: EditorSelection.cursor(range.head + size),
            };
      }

      // A marker does not reach over the end of a paragraph, so every line gets its own.
      const parts: { from: number; to: number; inside: boolean; outside: boolean }[] = [];
      for (let { number } = doc.lineAt(target.from); number <= doc.lineAt(target.to).number; number++) {
        const line = doc.line(number);
        const { lead, mark } = readLine(line);
        const start = Math.max(target.from, line.from + lead.length + mark.length);
        const written = doc.sliceString(start, Math.max(start, Math.min(target.to, line.to)));
        const text = written.trim();
        if (!text) continue;

        const from = start + written.indexOf(text);
        const to = from + text.length;
        parts.push({
          from,
          to,
          inside: text.length > 2 * size && isMarked(Math.min(countAt(text, char), countAtEnd(text, char)), marker),
          outside: isMarked(
            Math.min(
              countAtEnd(doc.sliceString(line.from + lead.length + mark.length, from), char),
              countAt(doc.sliceString(to, line.to), char)
            ),
            marker
          ),
        });
      }

      const isOn = parts.every(({ inside, outside }) => inside || outside);
      const changes = state.changes(
        parts.flatMap(({ from, to, inside, outside }): { from: number; to?: number; insert?: string }[] => {
          if (!isOn) {
            return inside || outside
              ? []
              : [
                  { from, insert: marker },
                  { from: to, insert: marker },
                ];
          }
          return inside
            ? [
                { from, to: from + size },
                { from: to - size, to },
              ]
            : [
                { from: from - size, to: from },
                { from: to, to: to + size },
              ];
        })
      );
      if (range.empty) {
        return {
          changes,
          range: EditorSelection.cursor(changes.mapPos(range.head, range.head === target.to ? -1 : 1)),
        };
      }
      // Without the spaces and marks at the edges, so that doing it again takes the format off.
      const start = changes.mapPos(parts[0]?.from ?? range.from, 1);
      const end = changes.mapPos(parts.at(-1)?.to ?? range.to, -1);
      return {
        changes,
        range: range.anchor > range.head ? EditorSelection.range(end, start) : EditorSelection.range(start, end),
      };
    }),
    scrollIntoView: true,
    userEvent: 'input',
  };
};

export type BlockKind = 'text' | 'heading1' | 'heading2' | 'heading3' | 'bullet' | 'number' | 'task' | 'quote';

const getKind = (mark: string) => {
  if (mark.startsWith('#')) return `heading${countAt(mark, '#')}`;
  if (mark.includes('[')) return 'task';
  if (/^\d/.test(mark)) return 'number';
  return mark ? 'bullet' : 'text';
};

const toMark = (kind: BlockKind, index: number) => {
  if (kind.startsWith('heading')) return `${'#'.repeat(Number(kind.at(-1)))} `;
  return { bullet: '- ', number: `${index + 1}. `, task: '- [ ] ' }[kind as string] ?? '';
};

/** Makes the selected lines a heading, list or quote, or plain text again when they are that already. */
export const toggleBlock = (state: EditorState, kind: BlockKind): TransactionSpec => {
  const lines = getSelectedLines(state);
  const written = lines.filter(({ text }) => text.trim());
  // An empty line between others stays empty, but one alone is where something is about to be written.
  const targets = written.length && kind !== 'quote' ? written : lines;
  const isOn =
    kind === 'quote'
      ? targets.every(({ text }) => /^\s*>/.test(text))
      : targets.every((line) => getKind(readLine(line).mark) === kind);

  const changes = state.changes(
    targets.map((line, index) => {
      if (kind === 'quote') {
        const [sign = ''] = isOn ? /^\s*>[ \t]?/.exec(line.text) ?? [] : [];
        return { from: line.from, to: line.from + sign.length, insert: isOn ? '' : '> ' };
      }
      const { lead, mark } = readLine(line);
      const from = line.from + lead.length;
      return { from, to: from + mark.length, insert: isOn ? '' : toMark(kind, index) };
    })
  );
  return { changes, selection: state.selection.map(changes, 1), scrollIntoView: true, userEvent: 'input' };
};

export type Block = {
  text: string;
  /** The part that is selected, to be typed over. Without it the cursor goes after the text. */
  select?: string;
};

/** Puts a block on lines of its own: on the line with the cursor when that is empty, and below it otherwise. */
export const insertBlock = ({ doc, selection }: EditorState, { text, select }: Block): TransactionSpec => {
  const line = doc.lineAt(selection.main.to);
  const isWritten = (number: number) => number >= 1 && number <= doc.lines && !!doc.line(number).text.trim();

  // Without an empty line between them, most blocks would become a part of the text before or after them.
  const before = line.text.trim() ? '\n\n' : isWritten(line.number - 1) ? '\n' : '';
  const after = isWritten(line.number + 1) ? '\n' : '';
  const from = line.text.trim() ? line.to : line.from;
  const anchor = from + before.length + (select ? text.indexOf(select) : text.length);

  return {
    changes: { from, to: line.to, insert: before + text + after },
    selection: { anchor, head: anchor + (select?.length ?? 0) },
    scrollIntoView: true,
    userEvent: 'input',
  };
};

export const isAddress = (text: string) => ADDRESS.test(text.trim());

/** Makes the selected text a link. The cursor goes to what is still missing: the text or the address. */
export const insertLink = (state: EditorState, address = ''): TransactionSpec => ({
  ...state.changeByRange(({ from, to }) => {
    const selected = state.sliceDoc(from, to);
    const isSelectedAddress = !address && isAddress(selected);
    const text = isSelectedAddress ? '' : selected;
    const target = isSelectedAddress ? selected.trim() : address;
    const insert = `[${text}](${target})`;
    const cursor = !text ? 1 : target ? insert.length : text.length + 3;
    return { changes: { from, to, insert }, range: EditorSelection.cursor(from + cursor) };
  }),
  scrollIntoView: true,
  userEvent: 'input',
});

const getIndent = (text: string) => /^[ \t]*/.exec(text)![0].length;

/**
 * Moves the selected list items one level deeper or back, with what is inside them. Returns nothing when the cursor is
 * not in a list, and no change when there is no level to move to.
 */
export const indentList = (state: EditorState, isDeeper: boolean): TransactionSpec | null => {
  const { doc } = state;
  const lines = getSelectedLines(state);
  const item = LIST_ITEM.exec(lines[0].text);
  if (!item || isInCode(state, lines[0].to)) return null;

  const indent = item[1].length;
  let target = isDeeper ? indent : 0;
  for (let number = lines[0].number - 1; number >= 1; number--) {
    const { text } = doc.line(number);
    const above = LIST_ITEM.exec(text);
    // Something else at the edge of the page ends the list.
    if (!above && text.trim() && !getIndent(text)) break;
    if (!above || above[1].length > indent || (!isDeeper && above[1].length === indent)) continue;
    // To be inside an item, the text has to start where the text of that item does.
    if (!isDeeper) target = above[1].length;
    else if (above[1].length === indent) target = indent + above[2].length;
    break;
  }
  const move = target - indent;
  if (!move) return isDeeper || indent ? {} : null;

  const moved = [...lines];
  for (let number = lines.at(-1)!.number + 1; number <= doc.lines; number++) {
    const line = doc.line(number);
    if (line.text.trim() && getIndent(line.text) <= indent) break;
    moved.push(line);
  }
  const changes = state.changes(
    moved
      .filter(({ text }) => text.trim())
      .map(({ from, text }) =>
        move > 0 ? { from, insert: ' '.repeat(move) } : { from, to: from + Math.min(-move, getIndent(text)) }
      )
  );
  return { changes, selection: state.selection.map(changes, 1), userEvent: 'input.indent' };
};

export type SourceHeading = Heading & { from: number };

/** The headings in Markdown, and where each one starts. */
export const findSourceHeadings = (state: EditorState): SourceHeading[] => {
  const headings: SourceHeading[] = [];
  (ensureSyntaxTree(state, state.doc.length, PARSE_TIME) ?? syntaxTree(state)).iterate({
    enter: ({ name, from, to }) => {
      const level = Number(/^(?:ATX|Setext)Heading(\d)$/.exec(name)?.[1]);
      if (!level) return name !== 'FencedCode';
      const written = state.sliceDoc(from, to);
      const text = toPlainText(
        name.startsWith('ATX') ? written.replace(/[ \t]+#+[ \t]*$/, '') : written.replace(/\n.*$/, '')
      );
      headings.push({ text, level, from });
      return false;
    },
  });
  return headings;
};
