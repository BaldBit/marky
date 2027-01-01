// cspell:ignore calandar calndar calednar meetting architectre archetec plna releese dolro
import { expect, test } from 'vitest';

import { Page } from '@type/workspace.types';

import { getLivePages } from './pageTree';
import { addSimilar, getTerms, searchPages, splitAtTerms } from './search';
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
  searchPages(pages, getTerms(query), { tags }).map((result) => result.page.id);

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
  expect(searchPages(pages, getTerms('snake_case'))[0].snippet).toMatch(/^….*see the guide for snake_case & C:\\dir$/);
});

test('finds words in quotes only next to each other, and letters without their accents', () => {
  const pages = [page('a', 'the release plan'), page('b', 'plan the release'), page('Café Zoë')];

  expect(find(pages, '"release plan"')).toEqual(['a']);
  expect(find(pages, 'cafe zoe')).toEqual(['Café Zoë']);
  expect(splitAtTerms('My Café', getTerms('cafe'))).toEqual(['My ', 'Café', '']);
});

test('filters by space, time and title', () => {
  const pages = [
    page('plan', '', { updatedAt: 5 }),
    page('b', 'plan', { updatedAt: 9 }),
    page('plan c', '', { spaceId: 't' }),
  ];
  const ids = (filter: object) => searchPages(pages, getTerms('plan'), filter).map((result) => result.page.id);

  expect(ids({ isTitleOnly: true })).toEqual(['plan', 'plan c']);
  expect(ids({ spaceId: 's' })).toEqual(['plan', 'b']);
  expect(ids({ since: 6 })).toEqual(['b']);
});

test.each([
  ['calandar', 'calendar'],
  ['calndar', 'calendar'],
  ['calednar', 'calendar'],
  ['meetting', 'meeting'],
  ['architectre', 'architecture'],
  ['archetec', 'architecture'],
  ['plna', 'plan'],
])('forgives %s for %s', (typed, word) => {
  const pages = [page('a', `about the ${word} of today`), page('b', 'plenty of other words, and a cat')];
  expect(find(pages, typed)).toEqual([]);

  const terms = addSimilar(getTerms(typed), pages);
  expect(terms).toEqual([[typed, word]]);
  expect(searchPages(pages, terms).map((result) => result.page.id)).toEqual(['a']);
});

test('does not guess for short words, other words or quotes', () => {
  const pages = [page('a', 'a cat on the release plan of today')];
  ['cut', 'plant pot', 'house', '"releese plan"'].forEach((query) =>
    expect(searchPages(pages, addSimilar(getTerms(query), pages))).toEqual([])
  );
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
  const similarStart = performance.now();
  expect(addSimilar(getTerms('dolro'), pages)).toEqual([['dolro', 'dolor']]);
  expect(performance.now() - similarStart).toBeLessThan(1000);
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
