import { strFromU8, unzipSync } from 'fflate';
import uuid from 'short-uuid';

import {
  BackupData,
  Comment,
  Note,
  NoteGroup,
  Original,
  Page,
  PageLock,
  PageVersion,
  Space,
  StoredImage,
} from '@type/workspace.types';

import { toWorkspaceFiles, zipFiles } from './exportFiles';
import { pageLink, replaceLinks } from './links';
import { getAncestors } from './pageTree';

const DATA_FILE = 'backup.json';
const FORMAT = 'marky-backup';
/**
 * Version 1 had no images, version 2 had no page versions, version 3 had no locked pages, and version 4 had no notes. An
 * app from before those would lose them, so it has to refuse the file.
 */
const VERSION = 5;
const IMAGE_FOLDER = 'data/images/';

/** The zip holds the data to restore, and the pages as markdown files that can be read without the app. */
export const createBackup = ({ spaces, pages, notes, noteGroups, originals, images, versions }: BackupData) =>
  zipFiles({
    [DATA_FILE]: JSON.stringify({
      format: FORMAT,
      version: VERSION,
      spaces,
      pages,
      notes,
      noteGroups,
      originals,
      versions,
      images: images.map(({ id, name, type, createdAt }) => ({ id, name, type, createdAt })),
    }),
    ...Object.fromEntries(images.map(({ id, data }) => [IMAGE_FOLDER + id, data])),
    ...toWorkspaceFiles(spaces, pages, images, 'pages/'),
  });

/** Tells a backup apart from other zips, given the paths inside it. */
export const isBackup = (paths: string[]) => paths.includes(DATA_FILE);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Reads one field after another, so that a damaged backup is refused as a whole before anything is written. */
const reader = (value: unknown) => {
  if (!isObject(value)) throw new Error('Not an object');

  const read = <T extends string | number>(key: string, type: 'string' | 'number'): T => {
    if (typeof value[key] !== type) throw new Error(`Bad ${key}`);
    return value[key] as T;
  };

  return {
    text: (key: string) => read<string>(key, 'string'),
    number: (key: string) => read<number>(key, 'number'),
    flag: (key: string) => value[key] === true,
    has: (key: string) => value[key] != null,
    raw: (key: string) => value[key],
    optionalTexts: (key: string) => {
      const texts = value[key];
      if (texts == null) return undefined;
      if (!Array.isArray(texts) || texts.some((text) => typeof text !== 'string')) throw new Error(`Bad ${key}`);
      return texts as string[];
    },
    optionalText: (key: string) => (value[key] == null ? null : read<string>(key, 'string')),
    optionalNumber: (key: string) => (value[key] == null ? undefined : read<number>(key, 'number')),
  };
};

const readList = <T>(value: unknown, readItem: (item: ReturnType<typeof reader>) => T): T[] => {
  if (!Array.isArray(value)) throw new Error('Not a list');
  return value.map((item) => readItem(reader(item)));
};

type Item = ReturnType<typeof reader>;

const readComment = (item: Item): Comment => ({
  id: item.text('id'),
  text: item.text('text'),
  quote: item.text('quote'),
  before: item.text('before'),
  createdAt: item.number('createdAt'),
  isResolved: item.flag('isResolved'),
});

const readLock = (item: Item): PageLock => ({
  salt: item.text('salt'),
  iterations: item.number('iterations'),
  iv: item.text('iv'),
  data: item.text('data'),
  imageIds: item.optionalTexts('imageIds') ?? [],
});

const readSpace = (item: Item): Space => ({
  id: item.text('id'),
  name: item.text('name'),
  position: item.number('position'),
  deletedAt: item.optionalNumber('deletedAt'),
  statuses: item.optionalTexts('statuses'),
});

const readPage = (item: Item): Page => ({
  id: item.text('id'),
  spaceId: item.text('spaceId'),
  parentId: item.optionalText('parentId'),
  position: item.number('position'),
  title: item.text('title'),
  content: item.text('content'),
  createdAt: item.number('createdAt'),
  updatedAt: item.number('updatedAt'),
  deletedAt: item.optionalNumber('deletedAt'),
  revision: item.number('revision'),
  tags: item.optionalTexts('tags'),
  source: item.optionalText('source') ?? undefined,
  isFavourite: item.flag('isFavourite'),
  isTemplate: item.flag('isTemplate'),
  icon: item.optionalText('icon') ?? undefined,
  cover: item.optionalText('cover') ?? undefined,
  status: item.optionalText('status') ?? undefined,
  comments: item.has('comments') ? readList(item.raw('comments'), readComment) : undefined,
  lock: item.has('lock') ? readLock(reader(item.raw('lock'))) : undefined,
});

const readNote = (item: Item): Note => ({
  id: item.text('id'),
  spaceId: item.text('spaceId'),
  groupId: item.optionalText('groupId'),
  content: item.text('content'),
  color: item.optionalText('color') ?? undefined,
  isPinned: item.flag('isPinned'),
  x: item.number('x'),
  y: item.number('y'),
  width: item.number('width'),
  height: item.optionalNumber('height'),
  raisedAt: item.number('raisedAt'),
  createdAt: item.number('createdAt'),
  updatedAt: item.number('updatedAt'),
  deletedAt: item.optionalNumber('deletedAt'),
});

const readGroup = (item: Item): NoteGroup => ({
  id: item.text('id'),
  spaceId: item.text('spaceId'),
  name: item.text('name'),
  color: item.optionalText('color') ?? undefined,
  x: item.number('x'),
  y: item.number('y'),
  width: item.number('width'),
  height: item.number('height'),
});

const RECORD_READERS = { spaces: readSpace, pages: readPage, notes: readNote, noteGroups: readGroup };

/** Checks a record that comes from a file, and leaves out what does not belong in it. */
export const readRecord = <K extends keyof typeof RECORD_READERS>(kind: K, value: unknown) =>
  RECORD_READERS[kind](reader(value)) as ReturnType<typeof RECORD_READERS[K]>;

const checkUnique = (ids: string[]) => {
  if (new Set(ids).size !== ids.length) throw new Error('Repeated id');
};

export const parseBackup = (file: Uint8Array): BackupData => {
  let json: unknown;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(file, { filter: ({ name }) => name === DATA_FILE || name.startsWith(IMAGE_FOLDER) });
    json = JSON.parse(strFromU8(files[DATA_FILE]));
  } catch {
    throw new Error('This file is not a Marky backup');
  }

  if (!isObject(json) || json.format !== FORMAT) throw new Error('This file is not a Marky backup');
  if (![1, 2, 3, 4, VERSION].includes(json.version as number))
    throw new Error('This backup was made by a newer version of the app');

  try {
    const spaces = readList(json.spaces, readSpace);
    const originals = readList<Original>(json.originals, (item) => ({
      pageId: item.text('pageId'),
      content: item.text('content'),
    }));
    const images = readList<StoredImage>(json.version === 1 ? [] : json.images, (item) => {
      const data = files[IMAGE_FOLDER + item.text('id')];
      if (!data) throw new Error('Missing image');

      return {
        id: item.text('id'),
        name: item.text('name'),
        type: item.text('type'),
        data,
        createdAt: item.number('createdAt'),
      };
    });
    const versions = readList<PageVersion>(Number(json.version) >= 3 ? json.versions : [], (item) => ({
      pageId: item.text('pageId'),
      createdAt: item.number('createdAt'),
      takenAt: item.number('takenAt'),
      title: item.text('title'),
      content: item.text('content'),
    }));
    const withOriginal = new Set(originals.map((original) => original.pageId));
    const pages = readList(json.pages, (item) => ({
      ...readPage(item),
      hasOriginal: withOriginal.has(item.text('id')),
    }));
    const hasNotes = Number(json.version) >= 5;
    const notes = readList(hasNotes ? json.notes : [], readNote);
    const noteGroups = readList(hasNotes ? json.noteGroups : [], readGroup);

    checkUnique([...spaces, ...pages, ...notes, ...noteGroups].map((item) => item.id));
    checkUnique(originals.map((original) => original.pageId));
    checkUnique(images.map((image) => image.id));
    const spaceIds = new Set(spaces.map((space) => space.id));
    const byId = new Map(pages.map((page) => [page.id, page]));
    if ([...pages, ...notes, ...noteGroups].some((item) => !spaceIds.has(item.spaceId))) {
      throw new Error('Unknown space');
    }
    pages.forEach((page) => {
      if (!page.parentId) return;
      if (byId.get(page.parentId)?.spaceId !== page.spaceId) throw new Error('Unknown parent');
      if (!getRoot(pages, page)) throw new Error('Circular parents');
    });

    return {
      spaces,
      pages,
      notes,
      noteGroups,
      originals: originals.filter((original) => byId.has(original.pageId)),
      images,
      versions: versions.filter((version) => byId.has(version.pageId)),
    };
  } catch (error) {
    console.error(error);
    throw new Error('This backup is damaged, so nothing was restored');
  }
};

/** The top level page above the given one, or undefined when its parents form a circle. */
const getRoot = (pages: Page[], page: Page) => {
  const [root] = getAncestors(pages, page);
  return root?.parentId === null ? root : undefined;
};

/**
 * Gives every record a new id, so that a backup can be added next to the pages it was made from.
 * Images keep theirs: they never change, so the same id is the same image.
 */
export const withNewIds = ({
  spaces,
  pages,
  notes,
  noteGroups,
  originals,
  images,
  versions,
}: BackupData): BackupData => {
  const ids = new Map(
    [...spaces, ...pages, ...notes, ...noteGroups].map((item) => [item.id, uuid.generate() as string])
  );
  const newId = (id: string) => ids.get(id) as string;
  const withNewLinks = (content: string) =>
    replaceLinks(content, { page: (id) => (ids.has(id) ? pageLink(newId(id)) : undefined) });

  return {
    spaces: spaces.map((space) => ({ ...space, id: newId(space.id) })),
    pages: pages.map((page) => ({
      ...page,
      id: newId(page.id),
      spaceId: newId(page.spaceId),
      parentId: page.parentId && newId(page.parentId),
      content: withNewLinks(page.content),
    })),
    notes: notes.map((note) => ({
      ...note,
      id: newId(note.id),
      spaceId: newId(note.spaceId),
      groupId: ids.get(note.groupId ?? '') ?? null,
      content: withNewLinks(note.content),
    })),
    noteGroups: noteGroups.map((group) => ({ ...group, id: newId(group.id), spaceId: newId(group.spaceId) })),
    originals: originals.map((original) => ({ ...original, pageId: newId(original.pageId) })),
    images,
    versions: versions.map((version) => ({
      ...version,
      pageId: newId(version.pageId),
      content: withNewLinks(version.content),
    })),
  };
};
