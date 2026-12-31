import TurndownService from 'turndown';

import { cleanHtml } from './cleanHtml';
import { NOTE_LABELS, NoteType, toNoteMarker } from './notes';

const turndownService = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', emDelimiter: '*' });

// "<" starts an HTML tag in markdown. Escaping it keeps text such as "<div>" as text.
const escapeMarkdown = turndownService.escape.bind(turndownService);
turndownService.escape = (text) => escapeMarkdown(text).replace(/</g, '\\<');

turndownService.addRule('lineBreakInCell', {
  filter: (node) => node.nodeName === 'BR' && !!node.closest('td, th'),
  replacement: () => ' ',
});

turndownService.addRule('codeBlock', {
  filter: 'pre',
  replacement: (_, node) => {
    const pre = node.cloneNode(true) as HTMLElement;
    pre.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));

    const code = (pre.textContent ?? '').replace(/\n$/, '');
    const classNames = [node, node.firstElementChild, node.parentElement].map(
      (el) => (el as Element | null)?.getAttribute('class') ?? ''
    );
    const language =
      /(?:^|\s)(?:lang(?:uage)?|highlight-source)-([\w+#-]+)/.exec(classNames.join(' '))?.[1] ??
      // Confluence
      /brush:\s*([\w+#-]+)/.exec((node as Element).getAttribute('data-syntaxhighlighter-params') ?? '')?.[1] ??
      '';
    // The fence has to be longer than any run of backticks inside the code.
    const longestRun = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
    const fence = '`'.repeat(longestRun + 1);

    return `\n\n${fence}${language}\n${code}\n${fence}\n\n`;
  },
});

turndownService.addRule('note', {
  filter: (node) => node.nodeName === 'BLOCKQUOTE' && (node.dataset.note ?? '') in NOTE_LABELS,
  replacement: (content, node) => {
    const text = `${toNoteMarker((node as HTMLElement).dataset.note as NoteType)}\n${content.trim()}`;
    return `\n\n${text.replace(/^/gm, '> ')}\n\n`;
  },
});

turndownService.addRule('link', {
  filter: 'a',
  replacement: (content, node) => {
    const text = content.trim().replace(/\s*\n\s*/g, ' ');
    const href = (node as Element).getAttribute('href');

    if (!href || !text) return content;

    return `[${text}](${href.replace(/[()]/g, '\\$&').replace(/\s/g, '%20')})`;
  },
});

// The same spacing as the editor writes. Otherwise the first edit of a page would seem to change its lists.
turndownService.addRule('listItem', {
  filter: 'li',
  replacement: (content, node) => {
    const list = node.parentElement;
    const start = Number(list?.getAttribute('start') ?? 1);
    const prefix = list?.nodeName === 'OL' ? `${start + Array.from(list.children).indexOf(node as Element)}. ` : '* ';

    return (
      prefix + content.trim().replace(/\n(?!\n)/g, `\n${' '.repeat(prefix.length)}`) + (node.nextSibling ? '\n' : '')
    );
  },
});

const columnCount = (row: HTMLTableRowElement) =>
  Array.from(row.cells).reduce((count, cell) => count + cell.colSpan, 0);

const dividers: Record<string, string> = { left: ':--', right: '--:', center: ':-:' };

turndownService.addRule('tableCell', {
  filter: ['th', 'td'],
  replacement: (content, node) => {
    const text = content
      .trim()
      .replace(/\s*\n\s*/g, ' ')
      .replace(/\|/g, '\\|');

    return ` ${text} |` + '  |'.repeat((node as HTMLTableCellElement).colSpan - 1);
  },
});

turndownService.addRule('tableRow', {
  filter: 'tr',
  replacement: (content, node) => {
    const row = node as HTMLTableRowElement;
    const table = row.closest('table');

    // Markdown tables need a header, so the first row becomes one even when it is not marked up as such.
    if (!table || table.rows[0] !== row) return `\n|${content}`;

    const columns = Math.max(...Array.from(table.rows, columnCount));
    const alignments = Array.from(row.cells).flatMap((cell) =>
      Array<string>(cell.colSpan).fill(cell.style.textAlign || (cell.getAttribute('align') ?? '').toLowerCase())
    );
    const divider = Array.from({ length: columns }, (_, i) => ` ${dividers[alignments[i]] ?? '---'} |`).join('');

    return `\n|${content}${'  |'.repeat(columns - columnCount(row))}\n|${divider}`;
  },
});

turndownService.addRule('tableSection', {
  filter: ['thead', 'tbody', 'tfoot'],
  replacement: (content) => content,
});

turndownService.addRule('checkbox', {
  filter: (node) => node.nodeName === 'INPUT' && node.getAttribute('type') === 'checkbox' && !!node.closest('li'),
  replacement: (_, node) => ((node as Element).hasAttribute('checked') ? '[x] ' : '[ ] '),
});

export const parseHtml = (html: string) => new DOMParser().parseFromString(html, 'text/html');

/** Converts a parsed document or part of one, which is changed in the process. */
export const elementToMarkdown = (element: HTMLElement) => {
  cleanHtml(element);
  return turndownService.turndown(element);
};

export const htmlToMarkdown = (html: string) => elementToMarkdown(parseHtml(html).body);
