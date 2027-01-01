import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { EditorSelection, EditorState, TransactionSpec } from '@codemirror/state';
import { expect, test } from 'vitest';

import {
  findSourceHeadings,
  indentList,
  insertBlock,
  insertLink,
  isInCode,
  toggleBlock,
  toggleFormat,
} from './markdownEdit';
import { moveInTable } from './markdownTable';

/** Makes a state from text in which "‹" and "›" are around the selection, or "¦" is the cursor. */
const read = (text: string) => {
  const cursor = text.indexOf('¦');
  const [start, end] = [text.indexOf('‹'), text.indexOf('›') - 1];
  return EditorState.create({
    doc: text.replace(/[¦‹›]/g, ''),
    selection: cursor === -1 ? EditorSelection.single(start, end) : EditorSelection.single(cursor),
    extensions: markdown({ base: markdownLanguage }),
  });
};

const write = ({ doc, selection: { main } }: EditorState) => {
  const text = doc.toString();
  return main.empty
    ? `${text.slice(0, main.head)}¦${text.slice(main.head)}`
    : `${text.slice(0, main.from)}‹${text.slice(main.from, main.to)}›${text.slice(main.to)}`;
};

const run = (text: string, change: (state: EditorState) => TransactionSpec | null) => {
  const state = read(text);
  const spec = change(state);
  return spec && write(state.update(spec).state);
};

test('puts formats on and takes them off', () => {
  const bold = (text: string) => run(text, (state) => toggleFormat(state, '**'));
  const italic = (text: string) => run(text, (state) => toggleFormat(state, '*'));

  expect(bold('a ‹word› b')).toBe('a **‹word›** b');
  expect(bold('a **‹word›** b')).toBe('a ‹word› b');
  expect(bold('a ‹**word**› b')).toBe('a ‹word› b');
  expect(bold('a ‹word › b')).toBe('a **‹word›**  b');
  expect(bold('a wo¦rd b')).toBe('a **wo¦rd** b');
  expect(bold('a **wo¦rd** b')).toBe('a wo¦rd b');
  expect(bold('a ¦ b')).toBe('a **¦** b');
  expect(bold('a **¦** b')).toBe('a ¦ b');
  // Bold and italic have the same sign.
  expect(italic('**‹word›**')).toBe('***‹word›***');
  expect(italic('***‹word›***')).toBe('**‹word›**');
  expect(bold('*‹word›*')).toBe('***‹word›***');
  expect(run('‹a b›', (state) => toggleFormat(state, '`'))).toBe('`‹a b›`');
});

test('formats every line on its own, without its mark', () => {
  const bold = (text: string) => run(text, (state) => toggleFormat(state, '**'));
  expect(bold('‹- one\n\n- [ ] two›')).toBe('- **‹one**\n\n- [ ] **two›**');
  expect(bold('‹- **one**\n- **two**›')).toBe('- ‹one\n- two›');
  expect(bold('* ‹one›')).toBe('* **‹one›**');
});

test('changes what lines are', () => {
  const to = (text: string, kind: Parameters<typeof toggleBlock>[1]) => run(text, (state) => toggleBlock(state, kind));

  expect(to('ti¦tle', 'heading2')).toBe('## ti¦tle');
  expect(to('## ti¦tle', 'heading2')).toBe('ti¦tle');
  expect(to('## ti¦tle', 'heading1')).toBe('# ti¦tle');
  expect(to('¦', 'task')).toBe('- [ ] ¦');
  expect(to('‹a\n\nb›', 'number')).toBe('1. ‹a\n\n2. b›');
  expect(to('‹1. a\n2. b›', 'task')).toBe('‹- [ ] a\n- [ ] b›');
  expect(to('- [x] a¦', 'bullet')).toBe('- a¦');
  expect(to('‹a\n\nb›', 'quote')).toBe('> ‹a\n> \n> b›');
  expect(to('‹> a\n>\n> b›', 'quote')).toBe('‹a\n\nb›');
  expect(to('> a¦', 'bullet')).toBe('> - a¦');
  // The selection ends where the next line starts.
  expect(to('‹a\n›b', 'bullet')).toBe('- ‹a\n›b');
});

test('puts blocks on lines of their own', () => {
  const insert = (text: string, select?: string) => run(text, (state) => insertBlock(state, { text: '<new>', select }));
  expect(insert('¦')).toBe('<new>¦');
  expect(insert('a¦')).toBe('a\n\n<new>¦');
  expect(insert('a\n¦\nb')).toBe('a\n\n<new>¦\n\nb');
  expect(insert('a\n\n¦\n\nb', 'new')).toBe('a\n\n<‹new›>\n\nb');
  expect(insert('a ¦b\nc')).toBe('a b\n\n<new>¦\n\nc');
});

test('makes links', () => {
  expect(run('see ¦', insertLink)).toBe('see [¦]()');
  expect(run('see ‹this›', (state) => insertLink(state))).toBe('see [this](¦)');
  expect(run('see ‹https://a.b›', (state) => insertLink(state))).toBe('see [¦](https://a.b)');
  expect(run('see ‹this›', (state) => insertLink(state, 'https://a.b'))).toBe('see [this](https://a.b)¦');
});

test('moves list items in and out', () => {
  const into = (text: string) => run(text, (state) => indentList(state, true));
  const out = (text: string) => run(text, (state) => indentList(state, false));

  expect(into('- a\n- b¦\n  - c\n- d')).toBe('- a\n  - b¦\n    - c\n- d');
  // What is inside a numbered item starts further on.
  expect(into('1. a\n2. b¦')).toBe('1. a\n   2. b¦');
  expect(into('- a\n  - b\n- c¦')).toBe('- a\n  - b\n  - c¦');
  expect(into('- a\n  - b¦')).toBe('- a\n  - b¦');
  expect(into('- a¦')).toBe('- a¦');
  expect(into('text¦')).toBeNull();
  expect(out('1. a\n   - b¦\n     - c')).toBe('1. a\n- b¦\n  - c');
  expect(out('- a\n  - b\n    - c¦')).toBe('- a\n  - b\n  - c¦');
  expect(out('- a¦')).toBeNull();
  expect(into('```\n- a\n- b¦\n```')).toBeNull();
});

test('moves through a table and lines it up', () => {
  const next = (text: string) => run(text, (state) => moveInTable(state, 1));
  const previous = (text: string) => run(text, (state) => moveInTable(state, -1));

  expect(next('|Na¦me|Age|\n|-|-:|\n|Jo|7|')).toBe('| Name | ‹Age› |\n| ---- | --: |\n| Jo   |   7 |');
  expect(next('| a | b¦ |\n| --- | --- |\n| c | d |')).toBe('| a   | b   |\n| --- | --- |\n| ‹c›   | d   |');
  expect(next('| a   | b   |\n| --- | --- |\n| c   | d¦   |')).toBe(
    '| a   | b   |\n| --- | --- |\n| c   | d   |\n| ¦    |     |'
  );
  expect(previous('| a   | b   |\n| --- | --- |\n| c¦   |     |')).toBe(
    '| a   | ‹b›   |\n| --- | --- |\n| c   |     |'
  );
  expect(previous('| a¦ | b |\n| --- | --- |')).toBeNull();
  // Signs in a cell, a row that is too short, and one that is too long.
  expect(next('a¦ | b\n--- | :-:\nx \\| y\n1 | 2 | 3')).toBe(
    '| a      | ‹b›  |\n| ------ | :-: |\n| x \\| y |     |\n| 1      |  2  | 3 |'.replace('‹b›  ', ' ‹b›  ')
  );
  expect(next('a | b¦\ntext')).toBeNull();
  expect(next('```\n| a¦ | b |\n| - | - |\n```')).toBeNull();
});

test('finds headings and code', () => {
  const state = read('# One **two** #\n\n```\n# no\n```\n\nThree\n---\n\n> ### [Four](#/page/1)\n\n`a`¦');
  expect(findSourceHeadings(state)).toEqual([
    { text: 'One two', level: 1, from: 0 },
    { text: 'Three', level: 2, from: 31 },
    { text: 'Four', level: 3, from: 44 },
  ]);
  expect(isInCode(state, 22)).toBe(true);
  expect(isInCode(state, 34)).toBe(false);
});
