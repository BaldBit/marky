import { EditorState, TransactionSpec } from '@codemirror/state';

import { isInCode } from './markdownEdit';

/** The line below the names of the columns. */
const DIVIDER = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

/** Splits a row at every "|" that is not written as text with a backslash. */
const readCells = (line: string) => {
  const cells = [''];
  (
    line
      .trim()
      .replace(/^\|/, '')
      .match(/\\.|[^\\|]+|[\\|]/g) ?? []
  ).forEach((part) => {
    if (part === '|') cells.push('');
    else cells[cells.length - 1] += part;
  });
  // There is no cell after the last sign.
  if (cells.length > 1 && !cells.at(-1)!.trim()) cells.pop();
  return cells.map((cell) => cell.trim());
};

const getWidth = (text: string) => Array.from(text).length;

const pad = (text: string, width: number, align: string) => {
  const room = width - getWidth(text);
  const before = align === 'right' ? room : align === 'center' ? Math.floor(room / 2) : 0;
  return ' '.repeat(before) + text + ' '.repeat(room - before);
};

const getAlign = (cell: string) => {
  if (!cell.endsWith(':')) return cell.startsWith(':') ? 'left' : '';
  return cell.startsWith(':') ? 'center' : 'right';
};

const toDivider = (width: number, align: string) =>
  `${['left', 'center'].includes(align) ? ':' : '-'}${'-'.repeat(width - 2)}${
    ['right', 'center'].includes(align) ? ':' : '-'
  }`;

/** Finds the table with the cursor. */
const findTable = (state: EditorState) => {
  const { doc, selection } = state;
  const current = doc.lineAt(selection.main.head);
  const isRow = (number: number) => number >= 1 && number <= doc.lines && doc.line(number).text.includes('|');
  if (!isRow(current.number) || isInCode(state, current.to)) return null;

  let [first, last] = [current.number, current.number];
  while (isRow(first - 1)) first--;
  while (isRow(last + 1)) last++;
  if (last === first || !DIVIDER.test(doc.line(first + 1).text)) return null;

  const lines = Array.from({ length: last - first + 1 }, (_, index) => doc.line(first + index));
  return { lines, row: current.number - first, before: state.sliceDoc(current.from, selection.main.head) };
};

/**
 * Goes to the next or previous cell of a table, and lines its columns up. After the last cell comes a new row. Returns
 * nothing when the cursor is not in a table, or when there is no cell to go to.
 */
export const moveInTable = (state: EditorState, direction: 1 | -1): TransactionSpec | null => {
  const table = findTable(state);
  if (!table) return null;

  const { lines } = table;
  const rows = lines.map(({ text }) => readCells(text));
  const columns = rows[0].length;
  // What is before the first "|" is not in a cell yet.
  const signs = (table.before.match(/\\.|\|/g) ?? []).filter((sign) => sign === '|').length;
  const startsWithSign = lines[table.row].text.trim().startsWith('|');
  let column = Math.min(Math.max(signs - (startsWithSign ? 1 : 0), 0), columns - 1) + direction;
  let { row } = table;
  if (row === 1) [row, column] = direction === 1 ? [2, 0] : [0, columns - 1];
  else if (column === columns) [row, column] = [row ? row + 1 : 2, 0];
  else if (column < 0) [row, column] = [row === 2 ? 0 : row - 1, columns - 1];
  if (row < 0) return null;
  if (row === rows.length) rows.push([]);

  const aligns = Array.from({ length: columns }, (_, index) => getAlign(rows[1][index] ?? ''));
  const widths = aligns.map((_, index) =>
    Math.max(3, ...rows.filter((__, number) => number !== 1).map((cells) => getWidth(cells[index] ?? '')))
  );
  const indent = /^[ \t]*/.exec(lines[0].text)![0];
  const written = rows.map((cells, number) => {
    const shown = widths.map((width, index) =>
      number === 1 ? toDivider(width, aligns[index]) : pad(cells[index] ?? '', width, aligns[index])
    );
    // Cells past the last column are not shown, but they are still someone's text.
    return `${indent}| ${[...shown, ...(number === 1 ? [] : cells.slice(columns))].join(' | ')} |`;
  });

  const cell = rows[row][column] ?? '';
  const padded = pad(cell, widths[column], aligns[column]);
  const anchor =
    lines[0].from +
    written.slice(0, row).reduce((sum, line) => sum + line.length + 1, 0) +
    indent.length +
    2 +
    // In the text, and not as it is wide: one sign can be two in there.
    widths.slice(0, column).reduce((sum, width, index) => {
      const text = pad(rows[row][index] ?? '', width, aligns[index]);
      return sum + text.length + 3;
    }, 0) +
    (cell ? padded.indexOf(cell) : 0);

  const insert = written.join('\n');
  const [from, to] = [lines[0].from, lines.at(-1)!.to];
  return {
    // Only going to another cell is nothing to undo.
    ...(insert !== state.sliceDoc(from, to) && { changes: { from, to, insert } }),
    selection: { anchor, head: anchor + cell.length },
    scrollIntoView: true,
    userEvent: 'input',
  };
};
