import uuid from 'short-uuid';

import { Note, NoteGroup, Patch } from '@type/workspace.types';

import { toPlainText } from './search';

/** The colors of notes and groups. Each is mixed with the page behind it, so it suits light and dark. */
export const NOTE_PAPERS: Record<string, { label: string; color: string }> = {
  yellow: { label: 'Yellow', color: '#fdc500' },
  orange: { label: 'Orange', color: '#ef6c00' },
  pink: { label: 'Pink', color: '#d81b60' },
  purple: { label: 'Purple', color: '#7e57c2' },
  blue: { label: 'Blue', color: '#1e88e5' },
  green: { label: 'Green', color: '#00897b' },
};

export const getPaper = (color: string | undefined, percent: number) => {
  const paper = NOTE_PAPERS[color ?? '']?.color;
  return paper && `color-mix(in srgb, ${paper} ${percent}%, var(--note-base))`;
};

export const NOTE_WIDTH = 240;
export const MIN_NOTE_WIDTH = 160;
export const MIN_NOTE_HEIGHT = 64;
export const MIN_GROUP = { width: 200, height: 140 };
export const GROUP_SIZE = { width: 552, height: 360 };
const GAP = 24;
/** Room for the name of a group above its notes. */
const GROUP_HEADER = 56;
const SLOT_HEIGHT = 40;

export type Box = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };

/** Notes have the height of their text, which is only known where they are shown. This is close enough to plan with. */
export const toBox = ({ x, y, width, height, content }: Note): Box => {
  const lines = content.split('\n').reduce((sum, line) => sum + Math.ceil((line.length * 8 + 1) / (width - 32)), 0);
  const image = content.includes('#/image/') ? 160 : 0;
  return { x, y, width, height: Math.max(height ?? 0, MIN_NOTE_HEIGHT, 40 + lines * 24 + image) };
};

const overlaps = (a: Box, b: Box, gap: number) =>
  a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

export const contains = (box: Box, { x, y }: Point) =>
  x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

/** The box around all others. */
export const getBounds = (boxes: Box[]): Box | null => {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
};

/** Finds the first place, from the top left of the area and row by row, where a box covers none of the others. */
const findSpot = (
  { width, height }: Pick<Box, 'width' | 'height'>,
  taken: Box[],
  start: Point,
  areaWidth: number
): Point => {
  for (let y = start.y; ; y += SLOT_HEIGHT) {
    for (let x = start.x; x === start.x || x + width <= start.x + areaWidth; x += GAP) {
      if (!taken.some((box) => overlaps({ x, y, width, height }, box, GAP / 2))) return { x, y };
    }
  }
};

/** A free place on the canvas, for a note or group that was not made there. */
export const findFreeSpot = (size: Pick<Box, 'width' | 'height'>, notes: Note[], groups: NoteGroup[]): Point => {
  const taken = [...notes.map(toBox), ...groups];
  const bounds = getBounds(taken);
  return findSpot(size, taken, { x: bounds?.x ?? 0, y: bounds?.y ?? 0 }, Math.max(1100, bounds?.width ?? 0));
};

/** Puts a note in a group, which grows when it is full, or takes it out of its group. */
export const moveToGroup = (
  note: Note,
  group: NoteGroup | undefined,
  notes: Note[],
  groups: NoteGroup[]
): { note: Patch<Note>; groups: Patch<NoteGroup>[] } => {
  const others = notes.filter(({ id }) => id !== note.id);
  const size = toBox(note);
  const raisedAt = Date.now();
  if (!group) {
    return { note: { id: note.id, groupId: null, raisedAt, ...findFreeSpot(size, others, groups) }, groups: [] };
  }

  const inGroup = others.filter(({ groupId }) => groupId === group.id).map(toBox);
  const start = { x: group.x + GAP, y: group.y + GROUP_HEADER };
  const spot = findSpot(size, inGroup, start, group.width - 2 * GAP);
  const width = Math.max(group.width, size.width + 2 * GAP);
  const height = Math.max(group.height, spot.y + size.height + GAP - group.y);
  return {
    note: { id: note.id, groupId: group.id, raisedAt, ...spot },
    groups: width > group.width || height > group.height ? [{ id: group.id, width, height }] : [],
  };
};

/** The group that a place is in. Of two that overlap, the one that is drawn last. */
export const findGroupAt = (point: Point, groups: NoteGroup[]) =>
  groups.filter((group) => contains(group, point)).at(-1);

export const newNote = (spaceId: string, values: Partial<Note> = {}): Note => {
  const now = Date.now();
  return {
    id: uuid.generate(),
    spaceId,
    groupId: null,
    content: '',
    x: 0,
    y: 0,
    width: NOTE_WIDTH,
    raisedAt: now,
    createdAt: now,
    updatedAt: now,
    ...values,
  };
};

const BLOCK = /^\s*(?:[*+-]|\d+[.)]|#{1,6}|>|\||```|~~~)(?:\s|$|[`~])/m;

/**
 * Turns typed or copied text into markdown. Lines stay apart, and what looks like HTML stays text. Text that is
 * markdown already, such as a list, is kept.
 */
export const toNoteContent = (text: string) => {
  const trimmed = text.replace(/\r\n?/g, '\n').trim();
  if (/^\s*(?:```|~~~)/m.test(trimmed)) return trimmed;
  const escaped = trimmed.replace(/<(?!https?:)|\{/g, '\\$&');
  return BLOCK.test(escaped) ? escaped : escaped.replace(/\s*\n\s*/g, '\n\n');
};

const MAX_TITLE = 80;

/** What to call a note: the start of its text. */
export const getNoteTitle = ({ content }: Pick<Note, 'content'>) => {
  const first = content
    .split('\n')
    .map(toPlainText)
    .find((line) => line);
  if (!first) return content.includes('#/image/') ? 'Image' : 'Empty note';
  return first.length > MAX_TITLE ? `${first.slice(0, MAX_TITLE).trimEnd()}…` : first;
};

/** Makes a page of notes. The first line of a single one becomes the title when it can be one. */
export const toPage = (notes: Note[], name?: string) => {
  if (name !== undefined || notes.length !== 1) {
    return { title: name ?? '', content: notes.map(({ content }) => content.trim()).join('\n\n***\n\n') };
  }
  const content = notes[0].content.trim();
  const [first, ...rest] = content.split('\n');
  const title = getNoteTitle(notes[0]);
  const isTitle = !/^\s*(?:[*+-]|\d+[.)]|>|\||```|~~~|!\[)/.test(first) && toPlainText(first) === title;
  // Only when it stands alone, as the rest of a paragraph would lose its start.
  return isTitle && !rest[0]?.trim() ? { title, content: rest.join('\n').trim() } : { title: '', content };
};

/** Pinned notes come first, and then those that changed last. */
export const sortNotes = (notes: Note[]) =>
  [...notes].sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned) || b.updatedAt - a.updatedAt);

/** The notes that are not in the trash, and not in a space that is. */
export const getLiveNotes = (notes: Note[], spaces: { id: string; deletedAt?: number }[]) => {
  const live = new Set(spaces.filter(({ deletedAt }) => !deletedAt).map(({ id }) => id));
  return notes.filter((note) => !note.deletedAt && live.has(note.spaceId));
};
