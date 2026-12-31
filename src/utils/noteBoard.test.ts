import { expect, test } from 'vitest';

import { NoteGroup } from '@type/workspace.types';

import {
  findFreeSpot,
  findGroupAt,
  getNoteTitle,
  moveToGroup,
  newNote,
  toBox,
  toNoteContent,
  toPage,
} from './noteBoard';
import { toPlainText } from './search';

const group: NoteGroup = { id: 'g', spaceId: 's', name: 'G', x: 1000, y: 0, width: 300, height: 200 };
const covers = (a: ReturnType<typeof toBox>, b: ReturnType<typeof toBox>) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('keeps typed text as it was typed', () => {
  expect(toNoteContent(' a\nb <i> {c}\r\n\r\nd ')).toBe('a\n\nb \\<i> \\{c}\n\nd');
  expect(toPlainText(toNoteContent('b <i> {c}'))).toBe('b <i> {c}');
  expect(toNoteContent('* [ ] one\n* [ ] two')).toBe('* [ ] one\n* [ ] two');
  expect(toNoteContent('```js\nif (a < b) {}\n```')).toBe('```js\nif (a < b) {}\n```');
});

test('names a note and makes a page of it', () => {
  const page = (content: string) => toPage([newNote('s', { content })]);
  expect(getNoteTitle({ content: '\n## **Hello** you\n\nx' })).toBe('Hello you');
  expect(getNoteTitle({ content: '![](#/image/a)' })).toBe('Image');
  expect(page('# Trip\n\nPack')).toEqual({ title: 'Trip', content: 'Pack' });
  expect(page('* [ ] milk')).toEqual({ title: '', content: '* [ ] milk' });
  expect(page('one\ntwo')).toEqual({ title: '', content: 'one\ntwo' });
  expect(toPage([newNote('s', { content: 'a' }), newNote('s', { content: 'b' })], 'Both')).toEqual({
    title: 'Both',
    content: 'a\n\n***\n\nb',
  });
});

test('puts notes where nothing is covered', () => {
  const notes = [newNote('s')];
  for (let i = 0; i < 12; i++) {
    const note = newNote('s', { content: 'word '.repeat(i * 5) });
    notes.push({ ...note, ...findFreeSpot(toBox(note), notes, [group]) });
  }
  const boxes = [...notes.map(toBox), group];
  boxes.forEach((box, index) => boxes.slice(index + 1).forEach((other) => expect(covers(box, other)).toBe(false)));
});

test('a group grows with the notes that are put in it', () => {
  let current = group;
  let notes = Array.from({ length: 4 }, () => newNote('s'));
  notes.forEach(({ id }) => {
    const moved = moveToGroup(notes.find((note) => note.id === id)!, current, notes, [current]);
    notes = notes.map((note) => (note.id === id ? { ...note, ...moved.note } : note));
    current = { ...current, ...moved.groups[0] };
  });
  expect(current.height).toBeGreaterThan(group.height);
  notes.map(toBox).forEach((box, index) => {
    expect(findGroupAt({ x: box.x + box.width / 2, y: box.y + box.height }, [current])).toBe(current);
    notes.slice(index + 1).forEach((other) => expect(covers(box, toBox(other))).toBe(false));
  });
  expect(moveToGroup(notes[0], undefined, notes, [current]).note.groupId).toBeNull();
});
