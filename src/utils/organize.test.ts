import { expect, test } from 'vitest';

import { Page, Space } from '@type/workspace.types';

import { addDays, addMonths, getMonthDays } from './calendar';
import { findCommands, isCommandName } from './commands';
import { toCopies } from './copyPages';
import { listPages, parseRule, writeOutLists, writeRule } from './pageLists';
import { findMatches, replaceMatches } from './replace';

const page = (id: string, rest: Partial<Page> = {}): Page => ({
  id,
  spaceId: 's',
  parentId: null,
  position: 0,
  title: id.toUpperCase(),
  content: '',
  createdAt: 0,
  updatedAt: 0,
  revision: 1,
  ...rest,
});
const spaces: Space[] = [
  { id: 's', name: 'S', position: 0 },
  { id: 't', name: 'T', position: 1 },
];
const pages = [
  page('a', { content: '[b](#/page/b) [d](#/page/d)' }),
  page('b', { parentId: 'a', position: 1, tags: ['x'], updatedAt: 5 }),
  page('c', { parentId: 'b', status: 'Done', tags: ['x', 'y'], updatedAt: 9 }),
  page('d', { position: 2, tags: ['x'], updatedAt: 7 }),
  page('e', { spaceId: 't', tags: ['x'], icon: '🚀' }),
  page('f', { parentId: 'a', deletedAt: 1, tags: ['x'] }),
  page('g', { tags: ['x'], isTemplate: true }),
];
const list = (code: string, now?: number) =>
  listPages(parseRule(code), pages[0], { spaces, pages }, now).map(({ page: { id }, depth }) => id + depth);

test('copies a page with those inside it', () => {
  const [a, b, c, ...rest] = toCopies(pages, pages[0], true);
  expect(rest).toEqual([]);
  expect([a.title, b.title, c.title]).toEqual(['A (copy)', 'B', 'C']);
  expect([a.parentId, b.parentId, c.parentId]).toEqual([undefined, a.id, b.id]);
  expect(a.content).toBe(`[b](#/page/${b.id}) [d](#/page/d)`);
  expect(toCopies(pages, pages[0], false).map(({ content }) => content)).toEqual([pages[0].content]);

  const lock = { salt: '', iterations: 1, iv: '', data: 'secret', imageIds: [] };
  expect(toCopies([], page('l', { content: 'readable', lock }), false)[0]).toMatchObject({ content: '', lock });
});

test('lists pages by a rule', () => {
  expect(list('inside: this page')).toEqual(['b0', 'c1']);
  expect(list('inside: this page\nstatus: Done')).toEqual(['c0']);
  expect(list('tags: X')).toEqual(['b0', 'c0', 'd0']);
  expect(list('tags: x, y')).toEqual(['c0']);
  expect(list('inside: all spaces\ntags: x\norder: changed')).toEqual(['c0', 'd0', 'b0', 'e0']);
  expect(list('changed in days: 1', 24 * 60 * 60 * 1000 + 6)).toEqual(['c0', 'd0']);
  expect(list('nonsense')).toEqual(['b0', 'c0', 'd0']);

  const rule = { inside: 'all spaces', tags: ['x', 'y z'], status: 'To do', days: 7, order: 'title' } as const;
  expect(parseRule(writeRule({ ...rule, tags: [...rule.tags] }))).toEqual(rule);
});

test('writes page lists out as links', () => {
  const write = (markdown: string) => writeOutLists(markdown, pages[0], { spaces, pages });
  expect(write('Hi\n\n```pages\ninside: this page\n```\n\nBye')).toBe(
    'Hi\n\n* [B](#/page/b)\n  * [C](#/page/c)\n\nBye'
  );
  expect(write('```pages\ninside: all spaces\nstatus: none\n```')).toBe('*No pages*');
  expect(write('```js\npages\n```')).toBe('```js\npages\n```');
});

test('lays out months', () => {
  const january = getMonthDays('2027-01', 1);
  expect([january.length, january[0], january.at(-1)]).toEqual([35, '2026-12-28', '2027-01-31']);
  expect(getMonthDays('2027-02', 1)).toHaveLength(28);
  expect(getMonthDays('2026-08', 0)[0]).toBe('2026-07-26');
  // Has the change to summer time in most places.
  expect(new Set(getMonthDays('2027-03', 1)).size).toBe(35);
  expect([addMonths('2026-12', 1), addMonths('2026-01', -1), addDays('2026-12-31', 1)]).toEqual([
    '2027-01',
    '2025-12',
    '2027-01-01',
  ]);
});

const replace = (markdown: string, text: string, replacement: string, options = {}) =>
  replaceMatches(markdown, { text, isCaseSensitive: false, isWholeWord: false, ...options }, replacement);

test('replaces text', () => {
  expect(replace('Cat cat con-cat', 'cat', 'dog')).toBe('dog dog con-dog');
  expect(replace('Cat cat con-cat', 'cat', 'dog', { isCaseSensitive: true })).toBe('Cat dog con-dog');
  expect(replace('Cat cat concat École', 'cat', 'dog', { isWholeWord: true })).toBe('dog dog concat École');
  expect(replace('éa a', 'a', 'x', { isWholeWord: true })).toBe('éa x');
  expect(replace('a\\_b and 1\\. (x)', 'a_b', 'c*d')).toBe('c\\*d and 1\\. (x)');
  expect(replace('costs $5', '$5', '$& $1')).toBe('costs $& $1');
  expect(replace('spring\nrelease', 'spring release', 'launch')).toBe('launch');
  expect(replace('same', '', 'x')).toBe('same');
});

test('leaves what holds a page together alone when replacing', () => {
  expect(replace('[page](#/page/page1) ![page](page.png "page")', 'page', 'x')).toBe(
    '[x](#/page/page1) ![x](page.png "page")'
  );
  expect(replace('<u>u</u> <details open>open</details>', 'u', 'v')).toBe('<u>v</u> <details open>open</details>');
  expect(replace('> [!TIP]\n> A tip', 'tip', 'hint')).toBe('> [!TIP]\n> A hint');
  expect(replace('```js\nlet js = `js`;\n```\njs `js`', 'js', 't_s')).toBe('```js\nlet t_s = `t_s`;\n```\nt\\_s `t_s`');
});

test('shows what is around a match', () => {
  expect(findMatches('First\nthe cat sat\nlast', { text: 'CAT', isCaseSensitive: false, isWholeWord: true })).toEqual([
    { before: 'the ', found: 'cat', after: ' sat' },
  ]);
  expect(findMatches('[a](a) a', { text: 'a', isCaseSensitive: false, isWholeWord: false })).toHaveLength(2);
});

test('finds commands', () => {
  const commands = [
    { title: 'Set status to Done', group: 'This page' },
    { title: 'Save', group: 'This page', words: 'store' },
    { title: 'Bold', group: 'Format' },
    { title: 'Page list', group: 'Insert' },
  ];
  const find = (query: string) => findCommands(commands, query).map(({ title }) => title);
  expect(find('sa')).toEqual(['Save']);
  expect(find('done sta')).toEqual(['Set status to Done']);
  expect(find('page')).toEqual(['Page list', 'Set status to Done', 'Save']);
  expect(find('old')).toEqual([]);
  expect(isCommandName(commands[2], 'bo')).toBe(true);
  expect(isCommandName(commands[2], 'b')).toBe(false);
  expect(isCommandName({ title: 'Go to Tasks' }, 'tasks')).toBe(true);
  expect(isCommandName(commands[0], 'done')).toBe(false);
});
