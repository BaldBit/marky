import { expect, test } from 'vitest';

import { Page } from '@type/workspace.types';

import { getStatuses } from './board';
import { findEditedQuote, findQuote } from './comments';
import { createMentionFinder, linkMentions } from './mentions';
import { buildOutline } from './outline';
import { toPlainText } from './search';
import { prepareSections, toSummary } from './sections';
import { toSlides } from './slides';
import { findTasks, getDay, getDueGroup, setTaskDone, setTaskDue } from './tasks';

const link = (text: string, title = 'Road Map') => linkMentions(text, { id: 'p1', title });

test('links the mentions of a page', () => {
  expect(link('See the road map, or Road\nMap.')).toBe('See the [road map](#/page/p1), or [Road\nMap](#/page/p1).');
  expect(link('Roadmap, road maps, my_road map')).toBe('Roadmap, road maps, my_road map');
  expect(link('École', 'école')).toBe('[École](#/page/p1)');
  expect(link('C++ (new) is C++ (new)', 'C++ (new)')).toBe('[C++ (new)](#/page/p1) is [C++ (new)](#/page/p1)');
  expect(link('Go to it', 'to')).toBe('Go to it');
  // Every sign that a keyboard has, as a title must never make this fail.
  const signs = 'a!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~b';
  expect(() => createMentionFinder(signs)).not.toThrow();
  expect(link('The follow-up notes', 'Follow-up')).toBe('The [follow-up](#/page/p1) notes');
});

test('does not link mentions in code, links, images, addresses and tags', () => {
  for (const text of [
    '`road map`',
    '``a ` road map``',
    '```\nroad map\n```',
    '~~~js\nroad map\n~~~',
    '[the road map](https://a.b)',
    '[a](road map.md)',
    '![road map](#/image/1)',
    '<img alt="road map">',
    '<https://a.b/road map>',
  ]) {
    expect(link(text)).toBe(text);
  }
  expect(link('https://a.b/map', 'map')).toBe('https://a.b/map');
  expect(link('`x` road map `y`')).toBe('`x` [road map](#/page/p1) `y`');
});

test('finds pages that mention another page without a link', () => {
  const has = createMentionFinder('Road map');
  expect(has({ content: 'the road map' } as Page)).toBe(true);
  expect(has({ content: '[road map](#/page/p1)' } as Page)).toBe(false);
  expect(createMentionFinder('')({ content: 'any' } as Page)).toBe(false);
});

test('splits a page into slides', () => {
  expect(toSlides('Intro\n\n# One\na\n\n***\n\nb\n\n## Two\n### Part')).toEqual([
    'Intro',
    '# One\na',
    'b',
    '## Two\n### Part',
  ]);
  expect(toSlides('```\n# no\n---\n```')).toHaveLength(1);
  expect(toSlides('Title\n---\ntext')).toHaveLength(1);
  expect(toSlides('<details>\n<summary>S</summary>\n\n# in\n\n</details>\n\n# out')).toHaveLength(2);
  expect(toSlides('')).toEqual([]);
});

test('reads and changes the due date of a task', () => {
  const text = '- [ ] Call 📅 2026-02-03 **Ann**\n- [ ] Later 📅 2026-13-99';
  const [call, wrong] = findTasks(text);
  expect(call).toMatchObject({ text: 'Call Ann', due: '2026-02-03' });
  expect(wrong.due).toBeUndefined();
  expect(findTasks('- [ ] a&#x20;')[0].text).toBe('a');
  expect(setTaskDue(text, call, '2026-03-04')).toContain('- [ ] Call **Ann** 📅 2026-03-04\n');
  expect(setTaskDue(text, call, '')).toContain('- [ ] Call **Ann**\n');
  expect(setTaskDone(text, call, true)).toContain('- [x] Call 📅 2026-02-03 **Ann**');
  expect(setTaskDone(`new line\n${text}`, call, true)).toBeUndefined();
});

test('groups due dates by the local day', () => {
  const now = new Date(2026, 1, 27, 23, 59);
  const group = (due?: string) => getDueGroup({ due }, now);
  expect(getDay(2, now)).toBe('2026-03-01');
  expect(['2026-02-26', '2026-02-27', '2026-03-06', '2026-03-07', undefined].map(group)).toEqual([
    'Overdue',
    'Today',
    'Next 7 days',
    'Later',
    'No date',
  ]);
});

test('prepares collapsible sections for the editor, but not in code', () => {
  expect(prepareSections('<details open><summary>A</summary>')).toBe('<details open>\n<summary>A</summary>');
  expect(prepareSections('```\n<details><summary>A</summary>\n```')).toBe('```\n<details><summary>A</summary>\n```');
  expect(toPlainText(`<details>\n<summary>${toSummary('A *b* <c>')}</summary>\n\ntext\n\n</details>`)).toBe(
    'A *b* <c> text'
  );
});

test('finds the words of a comment by what is before them', () => {
  expect(findQuote('aXbX', { quote: 'X', before: 'b' })).toEqual({ start: 3, end: 4 });
  expect(findQuote('12aXbX', { quote: 'X', before: 'a' })).toEqual({ start: 3, end: 4 });
  expect(findQuote('abc', { quote: 'X', before: '' })).toBeNull();
});

test('keeps statuses that only pages know as columns', () => {
  const pages = [
    { spaceId: 's', status: 'Blocked' },
    { spaceId: 's', status: 'Done' },
    { spaceId: 'other', status: 'Else' },
  ] as Page[];
  expect(getStatuses({ id: 's' }, pages)).toEqual(['To do', 'In progress', 'Done', 'Blocked']);
  expect(getStatuses({ id: 's', statuses: [] }, [])).toEqual([]);
});

test('nests headings by rank, also when one is skipped', () => {
  const headings = [2, 3, 4, 3, 1, 4, 2].map((level, index) => ({ level, text: String(index) }));
  const show = (nodes: ReturnType<typeof buildOutline>): string =>
    nodes.map(({ heading, children }) => heading.text + (children.length ? `(${show(children)})` : '')).join(' ');
  expect(show(buildOutline(headings))).toBe('0(1(2) 3) 4(5 6)');
});

test('finds the words of a comment after an edit, but not once they are removed', () => {
  const join = (text: string) => text.replace(/ /g, '');
  const find = (text: string, quote = 'Welcome to Marky', before = 'Do this first. Close it') => {
    const joined = join(text);
    const found = findEditedQuote(joined, { quote: join(quote), before: join(before) });
    return found && joined.slice(found.start, found.end);
  };
  expect(find('Do this first. Close it Welcome to Mary! Next')).toBe(join('Welcome to Mary'));
  expect(find('Do this first. Close it Hello to Marky Next')).toBe(join('Hello to Marky'));
  expect(find('Do this first. Close it Welcome Next')).toBe('Welcome');
  expect(find('Do this first. Close it Next part')).toBeNull();
  expect(find('')).toBeNull();
  // The last letter is there again further on.
  expect(find('Welcoming people here', 'Welcome', '')).toHaveLength(6);
  expect(find('Something', 'Welcome', '')).toBeNull();
});
