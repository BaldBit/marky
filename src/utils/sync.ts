import { commitSync, readImage, readSyncData, readSyncState } from '@db/index';
import { Change, Note, Page, Space, StoredImage } from '@type/workspace.types';

import { findImageIdsOf } from './links';
import { liveSpaces, sortByPosition } from './pageTree';
import {
  bringBack,
  formatSyncFile,
  isDeleted,
  KINDS,
  Kind,
  mergeRecords,
  noteChanges,
  parseSyncFile,
  RecordState,
  repairRows,
  Row,
  Rows,
  SyncRecord,
  toRecord,
  toRow,
  toState,
} from './syncMerge';
import { SyncProblem } from './syncProblem';
import { getImageName, Listing, SyncStorage } from './syncStorage';

/** What is remembered between syncs. */
export type SyncState = {
  /** Which connection it is from. After connecting again, what is gone here must not be taken for deleted. */
  device: string;
  records: Record<string, RecordState>;
  /** The latest change that it includes. */
  change?: string;
  /** Images that pages show, but that were not in the folder yet. */
  missingImages: string[];
  /** Whether a space could not be deleted, because something would be left without one. */
  isBlocked?: boolean;
};

export type SyncResult = {
  change?: Change;
  /** Texts that were changed in two places, and now exist twice. */
  copies: number;
  /** Records that wait for another one, or for a file that is not complete. */
  waiting: number;
  /** What stopped it halfway. The change was stored by then, and the rest follows the next time. */
  problem?: unknown;
};

const IMAGE_AGE = 7 * 24 * 60 * 60 * 1000;
const MAX_TRIES = 4;

export const forEachAtOnce = async <T>(atOnce: number, items: T[], run: (item: T) => Promise<void>) => {
  for (let i = 0; i < items.length; i += atOnce) await Promise.all(items.slice(i, i + atOnce).map(run));
};

/** One line about the image, and then the image. */
const formatImage = ({ data, ...about }: StoredImage) => new Blob([`${JSON.stringify(about)}\n`, data]);

const parseImage = (id: string, file: Uint8Array): StoredImage => {
  const end = file.indexOf(10);
  const { name, type, createdAt } = JSON.parse(new TextDecoder().decode(file.subarray(0, end)));
  if (typeof name !== 'string' || !/^image\//.test(type) || !Number.isFinite(createdAt) || end === file.length - 1) {
    throw new Error('Bad image');
  }
  return { id, name, type, createdAt, data: file.slice(end + 1) };
};

const isUpToDate = ({ records, missingImages }: SyncState, listing: Listing) => {
  const ids = Object.keys(records);
  return (
    ids.length === listing.records.size &&
    ids.every((id) => {
      const tags = listing.records.get(id);
      return tags?.length === 1 && tags[0].tag === records[id].tag;
    }) &&
    !missingImages.some((id) => listing.images.has(id))
  );
};

/**
 * Finds what cannot be shown yet: something whose space or parent has not arrived, and the deletion of a space while
 * there is no other one for what is still in it. Returns the ids, which are tried again the next time.
 */
const findWaiting = (
  before: Map<string, Row>,
  after: Map<string, { kind: Kind; row?: Row }>,
  states: Record<string, RecordState>
) => {
  const waiting = new Set<string>();
  const getRow = (id: string) => (after.has(id) && !waiting.has(id) ? after.get(id)!.row : before.get(id));
  const isGone = (id: string) => !getRow(id) && (isDeleted(states[id]) || (after.has(id) && !waiting.has(id)));

  for (let size = -1; size !== waiting.size; ) {
    size = waiting.size;
    after.forEach(({ row }, id) => {
      if (waiting.has(id) || !row || !('spaceId' in row)) return;
      const needed = [row.spaceId, ...('parentId' in row && row.parentId ? [row.parentId] : [])];
      if (needed.some((other) => !getRow(other) && !isGone(other))) waiting.add(id);
    });
    const ids = [...new Set([...before.keys(), ...after.keys()])];
    const rows = ids.flatMap((id) => getRow(id) ?? []);
    if (rows.length && rows.every((row) => 'spaceId' in row)) {
      // Everything would be without a space.
      after.forEach(({ row }, id) => 'spaceId' in (row ?? before.get(id) ?? { spaceId: '' }) || waiting.add(id));
      after.forEach(({ row }, id) => row && !before.has(id) && 'spaceId' in row && waiting.add(id));
    }
  }
  return waiting;
};

type Options = {
  storage: SyncStorage;
  /** Names this connection of this browser. */
  device: string;
  /**
   * For a place that a user picks as the home of the pages. It asks before it puts two collections of pages together, or
   * fills a place again that has lost everything.
   */
  isCareful?: boolean;
  /** Whether the user has agreed to put two collections together. */
  isJoining?: boolean;
  onProgress?: (done: number, total: number) => void;
};

const readState = async (device: string) => {
  const { state, latestChange } = await readSyncState();
  return { state: state?.device === device ? state : undefined, latestChange };
};

/** Brings this browser and the storage up to date with each other. */
export const sync = async (options: Options, listing: Listing): Promise<SyncResult> => {
  const { device, isCareful } = options;
  const { state, latestChange } = await readState(device);
  if (state && state.change === latestChange && isUpToDate(state, listing)) return { copies: 0, waiting: 0 };
  // Nothing is ever deleted here because a file is gone, but someone may have emptied it on purpose.
  if (isCareful && !listing.records.size && Object.keys(state?.records ?? {}).length) throw new SyncProblem('Empty');

  // Kept between the tries, because reading files is what takes long.
  const files = new Map<string, SyncRecord | null>();
  const fetched = new Map<string, StoredImage>();

  // Something can be saved here in the meantime. Then nothing is stored, and it starts again with that included.
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const result = await trySync(options, listing, files, fetched);
    if (result) return result;
  }
  return { copies: 0, waiting: 0 };
};

const trySync = async (
  { storage, device, isCareful, isJoining, onProgress }: Options,
  listing: Listing,
  files: Map<string, SyncRecord | null>,
  fetched: Map<string, StoredImage>
): Promise<SyncResult | null> => {
  const { rows, imageIds, latestChange, ...data } = await readSyncData();
  const state = data.state?.device === device ? data.state : undefined;
  const now = Date.now();
  const before = new Map<string, Row>(KINDS.flatMap((kind) => rows[kind].map((row) => [row.id, row] as const)));

  // A browser that was just opened has an empty space, which is of no use next to those that are in the folder.
  const unusedId =
    !state && listing.records.size && rows.spaces.length === 1 && before.size === 1 ? rows.spaces[0].id : undefined;
  if (unusedId) before.delete(unusedId);
  if (isCareful && !isJoining && !state && listing.records.size && before.size) throw new SyncProblem('Choose');
  const states = noteChanges(state?.records ?? {}, unusedId ? { ...rows, spaces: [] } : rows, device, now);

  const toRead = [...listing.records].flatMap(([id, found]) =>
    found.filter((file) => !file.tag || file.tag !== states[id]?.tag).map((file) => ({ id, name: file.name, file }))
  );
  const unreadFiles = toRead.filter(({ name }) => !files.get(name));
  storage.expectReads?.(unreadFiles.length);
  let done = 0;
  let problem: unknown;
  await forEachAtOnce(storage.atOnce, unreadFiles, async ({ id, name, file }) => {
    onProgress?.(done++, unreadFiles.length);
    // The others would fail too, after waiting for each.
    if (problem) return void files.set(name, null);
    try {
      const record = parseSyncFile(id, await (await storage.read(name)).text());
      files.set(name, record);
      file.tag = toState(record).tag;
      storage.noteTag?.(name, file.tag);
    } catch (error) {
      // It may still be on its way from another computer, or have been replaced just now.
      console.warn(`Not read: ${name}`, error);
      files.set(name, null);
      if (error instanceof SyncProblem) problem = error;
    }
  });

  const merged = new Map<string, SyncRecord>();
  const copyIds = new Set<string>();
  const unread = new Set<string>();
  const getRecord = (id: string) => merged.get(id) ?? (states[id] && toRecord(states[id], before.get(id)));
  toRead.forEach(({ id, name }) => {
    const theirs = files.get(name);
    const ours = getRecord(id);
    if (!theirs || (ours && ours.kind !== theirs.kind)) return void unread.add(name);
    if (!ours) return void merged.set(id, theirs);

    const { record, copy } = mergeRecords(id, ours, theirs);
    merged.set(id, record);
    if (copy && !getRecord(copy.id)) {
      merged.set(copy.id, copy.record);
      copyIds.add(copy.id);
    }
  });

  const after = new Map<string, { kind: Kind; row?: Row }>();
  merged.forEach((record, id) =>
    after.set(id, { kind: record.kind, row: isDeleted(record) ? undefined : toRow(id, record) })
  );
  let waiting = findWaiting(before, after, states);
  // Each of two devices can have deleted the space that the other one still has. Another space may be on its way, but if
  // there is none the next time either, one of them has to stay, or they would wait for each other forever.
  const blocked = rows.spaces.filter(({ id }) => waiting.has(id) && after.has(id) && !after.get(id)!.row);
  const isStuck = blocked.length > 0 && !!state?.isBlocked && !unread.size;
  if (isStuck) {
    const [kept]: Space[] = [...liveSpaces(blocked), ...sortByPosition(blocked)];
    const record = bringBack(toRecord(states[kept.id], kept), merged.get(kept.id)!.deleted!, device);
    merged.set(kept.id, record);
    after.set(kept.id, { kind: 'spaces', row: toRow(kept.id, record) });
    waiting = findWaiting(before, after, states);
  }
  waiting.forEach((id) => {
    merged.delete(id);
    after.delete(id);
    copyIds.delete(id);
  });

  const next = { ...states };
  merged.forEach((record, id) => (next[id] = toState(record)));
  const result = new Map(before);
  after.forEach(({ row }, id) => (row ? result.set(id, row) : result.delete(id)));
  const repaired = repairRows([...result.values()]);
  repaired.forEach(({ row }) => result.set(row.id, row));
  const change: Required<Change> = { spaces: [], pages: [], notes: [], noteGroups: [], removedIds: [] };
  const touched = new Map<string, Kind>([
    ...[...after].map(([id, { kind }]) => [id, kind] as const),
    ...repaired.map(({ kind, row }) => [row.id, kind] as const),
  ]);
  touched.forEach((kind, id) => {
    const row = result.get(id);
    const old = before.get(id);
    if (!row) {
      if (old) change.removedIds.push(id);
    } else if (kind === 'pages') {
      const page = row as Page;
      const stored = old as Page | undefined;
      const hasNewText =
        !stored || stored.title !== page.title || stored.content !== page.content || stored.lock?.iv !== page.lock?.iv;
      change.pages.push({
        ...page,
        // An editor with unsaved text notices by this that the text has changed.
        revision: (stored?.revision ?? 0) + (hasNewText ? 1 : 0),
        hasOriginal: !!stored?.hasOriginal && !page.lock,
      });
    } else (change[kind] as Row[]).push(row);
  });
  if (unusedId && [...result.values()].some((row) => 'name' in row && !('spaceId' in row) && !row.deletedAt)) {
    change.removedIds.push(unusedId);
  }

  const repairedRows: Rows = { spaces: [], pages: [], notes: [], noteGroups: [] };
  repaired.forEach(({ kind, row }) => repairedRows[kind].push(row));
  const records = noteChanges(next, repairedRows, device, null);

  const inUse = new Set(
    [...result.values()].flatMap((row) => ('content' in row ? findImageIdsOf(row as Page | Note) : []))
  );
  const stored = new Set(imageIds);
  await forEachAtOnce(
    storage.atOnce,
    [...inUse].filter((id) => !stored.has(id) && listing.images.has(id) && !fetched.has(id)),
    async (id) => {
      try {
        const file = await storage.read(getImageName(id));
        fetched.set(id, parseImage(id, new Uint8Array(await file.arrayBuffer())));
      } catch (error) {
        console.warn(`Not read: image ${id}`, error);
      }
    }
  );
  const images = [...fetched.values()].filter(({ id }) => inUse.has(id) && !stored.has(id));
  images.forEach(({ id }) => stored.add(id));
  const missingImages = [...inUse].filter((id) => !stored.has(id));

  const isCommitted = await commitSync(latestChange, change, images, {
    device,
    records,
    missingImages,
    ...(blocked.length > 0 && !isStuck && { isBlocked: true }),
  });
  if (!isCommitted) return null;

  const skipped = new Set(waiting);
  unread.forEach((name) => skipped.add(name.split('.')[0]));
  // Only now, so that the storage never has something that is not stored here. Images come before the pages with them.
  try {
    if (problem) throw problem;
    await writeImages(storage, listing, inUse, stored);
    const toWrite = Object.keys(records).filter((id) => {
      const found = listing.records.get(id) ?? [];
      return !waiting.has(id) && (found.length !== 1 || found[0].tag !== records[id].tag);
    });
    done = 0;
    await forEachAtOnce(storage.atOnce, toWrite, async (id) => {
      onProgress?.(done++, toWrite.length);
      const { tag } = records[id];
      const found = listing.records.get(id) ?? [];
      const name = storage.getName(id, tag);
      // What another device wrote there has to be read before it can be replaced.
      if (unread.has(name)) return;
      if (!found.some((file) => file.tag === tag)) {
        await storage.write(name, formatSyncFile(toRecord(records[id], result.get(id))), tag);
      }
      // All of these are part of the one that is there now.
      for (const old of found) if (old.name !== name && !unread.has(old.name)) await storage.remove(old.name);
    });
  } catch (error) {
    problem = error;
  }

  const hasChange = Object.values(change).some((items) => items.length);
  return {
    ...(hasChange && { change }),
    ...(problem !== undefined && { problem }),
    copies: copyIds.size,
    waiting: skipped.size,
  };
};

const writeImages = async (storage: SyncStorage, { images }: Listing, inUse: Set<string>, stored: Set<string>) => {
  await forEachAtOnce(
    storage.atOnce,
    [...inUse].filter((id) => stored.has(id) && !images.has(id)),
    async (id) => {
      const image = await readImage(id);
      if (image) await storage.write(getImageName(id), formatImage(image));
    }
  );
  // A page that shows one of these may not have arrived yet, so they stay for a while. A device that still needs one
  // puts it back.
  await forEachAtOnce(
    storage.atOnce,
    [...images].filter((id) => !inUse.has(id)),
    async (id) => {
      const name = getImageName(id);
      if (await storage.isOlder(name, IMAGE_AGE)) await storage.remove(name);
    }
  );
};
