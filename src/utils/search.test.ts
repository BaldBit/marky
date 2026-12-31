import { expect, test } from 'vitest';

import { Page } from '@type/workspace.types';

import { getLivePages } from './pageTree';
import { searchPages } from './search';
import { findTasks, setTaskDone } from './tasks';

const page = (id: string, content = '', changes: Partial<Page> = {}): Page => ({
  id,
  spaceId: 's',
  parentId: null,
  position: 0,
  title: id,
  content,
  createdAt: 1,
  updatedAt: 1,
  revision: 1,
  ...changes,
});

const find = (pages: Page[], query: string, tags: string[] = []) =>
  searchPages(pages, query, tags).map((result) => result.page.id);

test('needs every word, in any order and place, and puts titles first', () => {
  const pages = [
    page('other', 'nothing'),
    page('content', 'Plan the Release'),
    page('Release plan'),
    page('plan', '', { tags: ['release'] }),
  ];

  expect(find(pages, 'plan release')).toEqual(['Release plan', 'plan', 'content']);
});

test('filters by all the tags', () => {
  const pages = [page('a', '', { tags: ['x'] }), page('b', '', { tags: ['x', 'y'], updatedAt: 2 }), page('c', 'x y')];

  expect(find(pages, '', ['x'])).toEqual(['b', 'a']);
  expect(find(pages, 'a', ['x'])).toEqual(['a']);
  expect(find(pages, '', ['x', 'y'])).toEqual(['b']);
});

test('searches the text as it is read, not its markup', () => {
  const pages = [
    page('a', `${'word '.repeat(40)}\n\n* see [the **guide**](#/page/hidden) for snake\\_case & C:\\\\dir`),
  ];

  expect(find(pages, 'hidden')).toEqual([]);
  expect(searchPages(pages, 'snake_case', [])[0].snippet).toMatch(/^….*see the guide for snake_case & C:\\dir$/);
});

test('leaves out what is in the trash, with its subpages', () => {
  const pages = [
    page('a'),
    page('b', '', { deletedAt: 1 }),
    page('c', '', { parentId: 'b' }),
    page('d', '', { spaceId: 'gone' }),
  ];
  const spaces = [
    { id: 's', name: 'S', position: 0 },
    { id: 'gone', name: 'G', position: 1, deletedAt: 1 },
  ];

  expect(getLivePages({ spaces, pages }).map(({ id }) => id)).toEqual(['a']);
});

test('searches thousands of long pages quickly', () => {
  const pages = Array.from({ length: 3000 }, (_, i) =>
    page(`p${i}`, `${'lorem ipsum [dolor](https://a.b) '.repeat(150)}${i}`)
  );
  find(pages, 'x');
  const start = performance.now();

  expect(find(pages, 'lorem 2999')).toEqual(['p2999']);
  expect(performance.now() - start).toBeLessThan(500);
});

test('finds the tasks of a page, and ticks the right one', () => {
  const markdown = '* [ ] **one**\n  * [x] two\n\n```\n* [ ] code\n```\n\n1. [ ] [three](https://a.b)\n* [ ] one';
  const tasks = findTasks(markdown);

  expect(tasks.map(({ text, isDone }) => [text, isDone])).toEqual([
    ['one', false],
    ['two', true],
    ['three', false],
    ['one', false],
  ]);
  expect(setTaskDone(markdown, tasks[3], true)).toBe(
    markdown.replace(/one$/, 'one').replace(/\* \[ \] one$/, '* [x] one')
  );
  expect(setTaskDone(markdown, tasks[1], false)).toBe(markdown.replace('[x]', '[ ]'));
  expect(setTaskDone('moved\n' + markdown, tasks[0], true)).toBeUndefined();
});
