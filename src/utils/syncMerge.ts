import { Note, NoteGroup, Page, Space } from '@type/workspace.types';

import { readRecord } from './backup';
import { liveSpaces, sortByPosition } from './pageTree';

/*
 * How computers that share a folder come to have the same pages, without a server.
 *
 * Every space, page, note and group is a set of fields, and every field knows when and where it last changed. Merging
 * two versions of a record takes the later one of each field, so the order in which changes arrive does not matter. Only
 * the text is different: when it was changed in two places at once, the earlier one becomes a page or note of its own.
 */

export type Kind = 'spaces' | 'pages' | 'notes' | 'noteGroups';
export type Row = Space | Page | Note | NoteGroup;
export type Rows = Record<Kind, Row[]>;

/** When something changed, and on which computer. */
type Stamp = { t: number; d: string };
/** `h` stands for the value. `seen` is, for text, the last change of every computer that it builds on. */
type FieldStamp = Stamp & { h: string; seen?: Record<string, number> };
export type Field = FieldStamp & { v?: unknown };

/** What is remembered of a record between syncs, to see what has changed here. The values are in the record itself. */
export type RecordState = { kind: Kind; fields: Record<string, FieldStamp>; deleted?: Stamp; tag: string };

/** A record with its values, as it is in a file. One that is deleted has no fields. */
export type SyncRecord = { kind: Kind; fields: Record<string, Field>; deleted?: Stamp };

export const KINDS: Kind[] = ['spaces', 'pages', 'notes', 'noteGroups'];
const TEXT = 'text';
const COMMENT = 'comment:';
/** These are different on every computer. */
const LOCAL_KEYS = ['id', 'revision', 'hasOriginal'];
const TOGETHER: Record<Kind, Record<string, string[]>> = {
  spaces: {},
  // A page that moves has to keep its parent and space together, and a lock belongs to the text it encrypts.
  pages: { [TEXT]: ['title', 'content', 'lock'], place: ['spaceId', 'parentId', 'position'] },
  notes: { [TEXT]: ['content'], place: ['x', 'y', 'width', 'height'] },
  noteGroups: { place: ['x', 'y', 'width', 'height'] },
};

const isNothing = (value: unknown) => value === undefined || value === null || value === false;

/** The same text for the same value, whatever the order of its keys, and whether something is left out or empty. */
export const toText = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(toText).join()}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? '';
  return `{${Object.entries(value)
    .filter(([, item]) => !isNothing(item))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, item]) => `${JSON.stringify(key)}:${toText(item)}`)
    .join()}}`;
};

/** A short text that is different for every other value. It is not for security. */
export const hash = (text: string) =>
  [0, 1]
    .map((seed) => {
      let a = 0xdeadbeef ^ seed;
      let b = 0x41c6ce57 ^ seed;
      for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        a = Math.imul(a ^ code, 2654435761);
        b = Math.imul(b ^ code, 1597334677);
      }
      a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
      b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
      return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
    })
    .join('');

const hashValue = (value: unknown) => (isNothing(value) ? '' : hash(toText(value)));

const pick = (row: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.map((key) => [key, row[key]]));

const toValues = (kind: Kind, row: Row): Record<string, unknown> => {
  const { comments, ...values } = row as Record<string, unknown>;
  const groups = TOGETHER[kind];
  const grouped = new Set([...LOCAL_KEYS, ...Object.values(groups).flat()]);
  return Object.fromEntries(
    [
      ...Object.entries(values).filter(([key]) => !grouped.has(key)),
      ...Object.entries(groups).map(([name, keys]) => [name, pick(values, keys)] as const),
      // Each comment for itself, so that those from two computers come together.
      ...((comments ?? []) as { id: string }[]).map((comment) => [COMMENT + comment.id, comment] as const),
    ].filter(([, value]) => !isNothing(value))
  );
};

/** The record as it is stored. Throws when something is missing or wrong, as in a damaged file. */
export const toRow = (id: string, { kind, fields }: SyncRecord): Row => {
  const values: Record<string, unknown> = {};
  const comments: { createdAt: number }[] = [];
  Object.entries(fields).forEach(([key, { v }]) => {
    if (isNothing(v)) return;
    if (key.startsWith(COMMENT)) comments.push(v as { createdAt: number });
    else if (key in TOGETHER[kind]) Object.assign(values, pick(v as Record<string, unknown>, TOGETHER[kind][key]));
    else values[key] = v;
  });
  if (comments.length) values.comments = comments.sort((a, b) => a.createdAt - b.createdAt);
  return readRecord(kind, { ...values, id, revision: 1 });
};

export const isDeleted = (record: { fields: object } | undefined) => !!record && !Object.keys(record.fields).length;

/** Names a version of a record. Computers that have merged the same changes get the same one. */
const toTag = ({ kind, fields, deleted }: SyncRecord) =>
  hash(
    toText([
      kind,
      deleted,
      Object.entries(fields)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, { t, d, h, seen }]) => [key, t, d, h, seen]),
    ])
  );

export const toState = (record: SyncRecord): RecordState => ({
  kind: record.kind,
  ...(record.deleted && { deleted: record.deleted }),
  fields: Object.fromEntries(Object.entries(record.fields).map(([key, { v: _v, ...stamp }]) => [key, stamp])),
  tag: toTag(record),
});

/** The remembered state together with the values. */
export const toRecord = ({ kind, fields, deleted }: RecordState, row: Row | undefined): SyncRecord => {
  const values = row ? toValues(kind, row) : {};
  return {
    kind,
    ...(deleted && { deleted }),
    fields: Object.fromEntries(Object.entries(fields).map(([key, stamp]) => [key, { ...stamp, v: values[key] }])),
  };
};

const latest = ({ fields, deleted }: { fields: Record<string, Stamp>; deleted?: Stamp }) =>
  Math.max(0, deleted?.t ?? 0, ...Object.values(fields).map(({ t }) => t));

/**
 * Finds what has changed here since the last time, and notes when. A change is always later than what it changes, even
 * when the clock of this computer is behind. Without a time it is a repair, which comes right after what it mends: a
 * page that is repaired while the news of its deletion is on its way has to be deleted after all.
 */
export const noteChanges = (
  states: Record<string, RecordState>,
  rows: Rows,
  device: string,
  now: number | null
): Record<string, RecordState> => {
  const next = { ...states };
  const present = new Set<string>();

  KINDS.forEach((kind) =>
    rows[kind].forEach((row) => {
      present.add(row.id);
      const known = states[row.id];
      const values = toValues(kind, row);
      const fields: Record<string, FieldStamp> = { ...known?.fields };
      let hasChanged = !known;

      new Set([...Object.keys(fields), ...Object.keys(values)]).forEach((key) => {
        const h = hashValue(values[key]);
        const before = fields[key];
        if (before?.h === h) return;
        hasChanged = true;
        const time = known
          ? Math.max((before?.t ?? 0) + 1, now ?? 0, now === null ? 0 : (known.deleted?.t ?? 0) + 1)
          : // What was here before the first sync counts from when it was last changed.
          'updatedAt' in row
          ? row.updatedAt
          : 0;
        fields[key] = { t: time, d: device, h, ...(key === TEXT && { seen: { ...before?.seen, [device]: time } }) };
      });
      if (hasChanged) {
        next[row.id] = toState({ kind, fields, ...(known?.deleted && { deleted: known.deleted }) });
      }
    })
  );

  if (now === null) return next;
  Object.entries(states).forEach(([id, state]) => {
    if (present.has(id) || isDeleted(state)) return;
    next[id] = toState({ kind: state.kind, fields: {}, deleted: { t: Math.max(now, latest(state) + 1), d: device } });
  });
  return next;
};

/** Which of two came last. Every computer has to agree, also about changes of the same moment. */
const isLater = (a: Stamp & { h?: string }, b: Stamp & { h?: string }) =>
  a.t !== b.t ? a.t > b.t : a.d !== b.d ? a.d > b.d : (a.h ?? '') > (b.h ?? '');

const buildsOn = (a: Field, b: Field) =>
  Object.entries(b.seen ?? {}).every(([device, time]) => (a.seen?.[device] ?? -1) >= time);

const joinSeen = (a: Field, b: Field) => {
  const seen = { ...a.seen };
  Object.entries(b.seen ?? {}).forEach(([device, time]) => (seen[device] = Math.max(seen[device] ?? 0, time)));
  return seen;
};

const isBlank = ({ v }: Field) => {
  const { title, content, lock } = (v ?? {}) as Partial<Page>;
  return !title?.trim() && !content?.trim() && !lock;
};

export type Merged = { record: SyncRecord; copy?: { id: string; record: SyncRecord } };

/** The text that lost becomes a record of its own. Its id follows from the text, so every computer makes the same one. */
const toCopy = (id: string, { kind, fields }: SyncRecord, text: Field): Merged['copy'] => {
  const kept = Object.entries(fields).filter(
    ([key]) => !key.startsWith(COMMENT) && !['isFavourite', 'isTemplate', 'deletedAt'].includes(key)
  );
  const copied: Record<string, Field> = { ...Object.fromEntries(kept), [TEXT]: text };
  const change = (key: string, v: object) => (copied[key] = { ...copied[key], v, h: hashValue(v) });

  if (kind === 'pages') {
    const value = text.v as Page;
    change(TEXT, { ...value, title: `${value.title || 'Untitled'} (conflicting copy)` });
  } else {
    const place = fields.place?.v as Note;
    change('place', { ...place, x: place.x + 24, y: place.y + 24 });
  }
  return { id: hash(toText([id, text.h, text.seen])), record: { kind, fields: copied } };
};

export const mergeRecords = (id: string, a: SyncRecord, b: SyncRecord): Merged => {
  const deleted =
    a.deleted && b.deleted ? (isLater(a.deleted, b.deleted) ? a.deleted : b.deleted) : a.deleted ?? b.deleted;
  const fields: Record<string, Field> = { ...a.fields };
  let lost: Field | undefined;

  Object.entries(b.fields).forEach(([key, theirs]) => {
    const ours = fields[key];
    if (!ours) fields[key] = theirs;
    else if (key !== TEXT) fields[key] = isLater(theirs, ours) ? theirs : ours;
    else {
      const [winner, loser] = isLater(theirs, ours) ? [theirs, ours] : [ours, theirs];
      const isNewer = buildsOn(ours, theirs);
      const isOlder = buildsOn(theirs, ours);
      if (ours.h === theirs.h || isNewer === isOlder) {
        fields[key] = { ...winner, seen: joinSeen(ours, theirs) };
        if (ours.h !== theirs.h && !isBlank(loser)) lost = loser;
      } else fields[key] = isNewer ? ours : theirs;
    }
  });

  // Something that was changed after it was deleted elsewhere stays.
  const isGone = deleted && latest({ fields }) <= deleted.t;
  const record: SyncRecord = { kind: a.kind, fields: isGone ? {} : fields, ...(deleted && { deleted }) };
  return { record, copy: lost && !isGone ? toCopy(id, record, lost) : undefined };
};

/** Our version of something that was deleted elsewhere, as if it was changed right after that, so that it stays. */
export const bringBack = (ours: SyncRecord, deleted: Stamp, device: string): SyncRecord => ({
  ...ours,
  deleted,
  fields: Object.fromEntries(
    Object.entries(ours.fields).map(([key, field]) => [
      key,
      { ...field, t: Math.max(field.t, deleted.t + 1), d: field.t > deleted.t ? field.d : device },
    ])
  ),
});

/**
 * Mends what can only go wrong when two computers change things at once: something in a space that was deleted, a page
 * whose parent was deleted or is in another space, and pages that are inside each other. Returns what has to change.
 */
export const repairRows = (rows: Row[]): { kind: Kind; row: Row }[] => {
  const spaces = rows.filter((row): row is Space => !('spaceId' in row));
  const ids = new Set(spaces.map(({ id }) => id));
  const home = (spaces.some(({ deletedAt }) => !deletedAt) ? liveSpaces(spaces) : sortByPosition(spaces))[0];
  const inSpaces = rows
    .filter((row): row is Exclude<Row, Space> => 'spaceId' in row)
    .map((row) => (ids.has(row.spaceId) || !home ? row : { ...row, spaceId: home.id }));
  const before = new Set(rows);
  const isPage = (row: Row): row is Page => 'parentId' in row;
  const others = inSpaces.filter((row) => !isPage(row) && !before.has(row));
  return [
    ...repairPages(inSpaces.filter(isPage))
      .filter((row) => !before.has(row))
      .map((row) => ({ kind: 'pages' as const, row })),
    ...others.map((row) => ({ kind: 'content' in row ? ('notes' as const) : ('noteGroups' as const), row })),
  ];
};

/** All pages, with those replaced that have to change. */
const repairPages = (pages: Page[]): Page[] => {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const change = (page: Page, changes: Partial<Page>) => byId.set(page.id, { ...page, ...changes });
  const done = new Set<string>();

  [...byId.keys()].sort().forEach((id) => {
    // The page and those above it, up to one that is known to be fine.
    const path: string[] = [];
    for (let next: string | null = id; next && byId.has(next) && !done.has(next); next = byId.get(next)!.parentId) {
      if (path.includes(next)) {
        const [first] = path.slice(path.indexOf(next)).sort();
        change(byId.get(first)!, { parentId: null });
        break;
      }
      path.push(next);
    }
    // From the top down, as the pages inside follow the one above them. A circle is cut somewhere in the path.
    const top = path.findIndex((item) => byId.get(item)!.parentId === null);
    const order = top === -1 ? [...path].reverse() : [...path.slice(top + 1), ...path.slice(0, top + 1)].reverse();
    order.forEach((item) => {
      const page = byId.get(item)!;
      const parent = page.parentId ? byId.get(page.parentId) : undefined;
      if (page.parentId && !parent) change(page, { parentId: null });
      else if (parent && parent.spaceId !== page.spaceId) change(page, { spaceId: parent.spaceId });
      done.add(item);
    });
  });
  return [...byId.values()];
};

/** Reads a file of the folder. Anything that is not as expected makes it throw. */
export const parseSyncFile = (id: string, text: string): SyncRecord => {
  const { kind, fields, deleted } = JSON.parse(text) as SyncRecord;
  const isStamp = (value?: Stamp) => Number.isFinite(value?.t) && typeof value?.d === 'string';
  const isSeen = (seen?: Field['seen']) => !!seen && Object.values(seen).every(Number.isFinite);
  if (!KINDS.includes(kind) || typeof fields !== 'object' || (deleted && !isStamp(deleted)))
    throw new Error('Bad file');

  const record: SyncRecord = {
    kind,
    ...(deleted && { deleted: { t: deleted.t, d: deleted.d } }),
    fields: Object.fromEntries(
      Object.entries(fields).map(([key, { v, t, d, seen }]) => {
        if (!isStamp({ t, d }) || (key === TEXT && !isSeen(seen))) throw new Error('Bad field');
        return [key, { v, t, d, h: hashValue(v), ...(key === TEXT && { seen }) }];
      })
    ),
  };
  if (isDeleted(record) ? !deleted : !toRow(id, record)) throw new Error('Bad file');
  return record;
};

export const formatSyncFile = ({ kind, fields, deleted }: SyncRecord) =>
  JSON.stringify({
    kind,
    deleted,
    fields: Object.fromEntries(Object.entries(fields).map(([key, { h: _h, ...field }]) => [key, field])),
  });
