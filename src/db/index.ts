import uuid from 'short-uuid';

import {
  BackupData,
  Change,
  NewPage,
  Original,
  Page,
  PageDetails,
  PageLocation,
  Space,
  StoredImage,
  WorkspaceData,
} from '@type/workspace.types';
import { findImageIds, findImageIdsOf } from '@utils/links';
import { getDescendants, isLive, sortByPosition } from '@utils/pageTree';
import { findExcessVersions, isVersionDue } from '@utils/versions';

import { transact, Transaction } from './connection';

type Write = Transaction<'readwrite'>;

const nextPosition = (items: { position: number }[]) => Math.max(-1, ...items.map((item) => item.position)) + 1;

const newSpace = (name: string, position: number): Space => ({ id: uuid.generate(), name, position });

const newPage = (page: Omit<Page, 'id' | 'createdAt' | 'updatedAt' | 'revision'>): Page => {
  const now = Date.now();

  return { id: uuid.generate(), createdAt: now, updatedAt: now, revision: 1, ...page };
};

const readWorkspace = async (tx: Transaction<'readonly'> | Write): Promise<WorkspaceData> => {
  const [spaces, pages] = await Promise.all([
    (tx as Transaction<'readonly'>).objectStore('spaces').getAll(),
    (tx as Transaction<'readonly'>).objectStore('pages').getAll(),
  ]);

  return { spaces, pages };
};

/** The keys of all versions of a page. A list sorts after every number. */
const versionsOf = (pageId: string) => IDBKeyRange.bound([pageId], [pageId, []]);

const write = async (tx: Write, change: Change): Promise<Change> => {
  await Promise.all([
    ...(change.spaces ?? []).map((space) => tx.objectStore('spaces').put(space)),
    ...(change.pages ?? []).map((page) => tx.objectStore('pages').put(page)),
    ...(change.removedIds ?? []).flatMap((id) => [
      tx.objectStore('spaces').delete(id),
      tx.objectStore('pages').delete(id),
      tx.objectStore('originals').delete(id),
      tx.objectStore('versions').delete(versionsOf(id)),
    ]),
  ]);

  return change;
};

const requireSpace = ({ spaces }: WorkspaceData, id: string) => {
  const space = spaces.find((item) => item.id === id);
  if (!space) throw new Error('This space no longer exists');
  return space;
};

const requirePage = ({ pages }: WorkspaceData, id: string) => {
  const page = pages.find((item) => item.id === id);
  if (!page) throw new Error('This page no longer exists');
  return page;
};

const siblingsAt = ({ pages }: WorkspaceData, { spaceId, parentId }: PageLocation) =>
  sortByPosition(pages.filter((page) => page.spaceId === spaceId && page.parentId === parentId));

const addPages = async (tx: Write, location: PageLocation, inputs: NewPage[]): Promise<Page[]> => {
  const start = nextPosition(siblingsAt(await readWorkspace(tx), location));
  const pages = inputs.map(({ id, parentId, createdAt, originalContent, ...input }, index) => ({
    ...newPage({ ...location, ...input, position: start + index }),
    ...(id && { id }),
    ...(parentId && { parentId }),
    ...(createdAt && { createdAt }),
    hasOriginal: !!originalContent,
  }));

  await write(tx, { pages });
  await Promise.all(
    inputs.map(
      ({ originalContent }, index) =>
        originalContent && tx.objectStore('originals').put({ pageId: pages[index].id, content: originalContent })
    )
  );

  return pages;
};

export const loadWorkspace = () => transact('readonly', readWorkspace);

/** Creates the first space, with the files from before spaces existed. Only the first call does anything. */
export const initWorkspace = (legacyFiles: NewPage[]) =>
  transact('readwrite', async (tx) => {
    if (await tx.objectStore('meta').get('initialized')) return;

    const space = newSpace(legacyFiles.length ? 'My files' : 'My space', 0);
    await write(tx, { spaces: [space] });
    await addPages(tx, { spaceId: space.id, parentId: null }, legacyFiles);
    await tx.objectStore('meta').put(true, 'initialized');
  });

export const readOriginal = (pageId: string) =>
  transact('readonly', async (tx) => (await tx.objectStore('originals').get(pageId))?.content);

export const createSpace = (name: string) =>
  transact('readwrite', async (tx) => {
    const { spaces } = await readWorkspace(tx);
    return write(tx, { spaces: [newSpace(name, nextPosition(spaces))] });
  });

export const updateSpace = (id: string, changes: Pick<Space, 'name'> | Pick<Space, 'deletedAt'>) =>
  transact('readwrite', async (tx) =>
    write(tx, { spaces: [{ ...requireSpace(await readWorkspace(tx), id), ...changes }] })
  );

const putImages = (tx: Write, images: StoredImage[]) =>
  Promise.all(images.map((image) => tx.objectStore('images').put(image)));

export const createPages = (location: PageLocation, inputs: NewPage[], images: StoredImage[] = []) =>
  transact('readwrite', async (tx): Promise<Change> => {
    const data = await readWorkspace(tx);
    if (requireSpace(data, location.spaceId).deletedAt) throw new Error('This space is in the trash');
    if (location.parentId && !isLive(data, requirePage(data, location.parentId))) {
      throw new Error('The parent page is in the trash');
    }

    await putImages(tx, images);
    return { pages: await addPages(tx, location, inputs) };
  });

/** Keeps the text of a stored page that is about to change, and thins out its older versions. */
const addVersion = async (tx: Write, { id, title, content, updatedAt }: Page) => {
  const now = Date.now();
  const store = tx.objectStore('versions');
  await store.put({ pageId: id, createdAt: updatedAt, takenAt: now, title, content });

  const times = (await store.getAllKeys(versionsOf(id))).map(([, time]) => time);
  await Promise.all(findExcessVersions(times, now).map((time) => store.delete([id, time])));
};

/** Reads the versions of a page, the latest first. */
export const readVersions = (pageId: string) =>
  transact('readonly', async (tx) => (await tx.objectStore('versions').getAll(versionsOf(pageId))).reverse());

/** Puts the text of a version back. What the page had until then becomes a version itself. */
export const restoreVersion = (pageId: string, createdAt: number) =>
  transact('readwrite', async (tx) => {
    const page = requirePage(await readWorkspace(tx), pageId);
    const version = await tx.objectStore('versions').get([pageId, createdAt]);
    if (!version) throw new Error('This version no longer exists');

    if (page.content.trim()) await addVersion(tx, page);
    const { title, content } = version;
    return write(tx, { pages: [{ ...page, title, content, updatedAt: Date.now(), revision: page.revision + 1 }] });
  });

/**
 * Stores the title and content of a page that was read at `page.revision`.
 * If the stored page has changed since, both versions are kept: the given one becomes a new page, returned as `copy`.
 * The content of a locked page is in its lock, which is different every time it is encrypted.
 */
export const savePage = (page: Page) =>
  transact('readwrite', async (tx): Promise<{ change: Change; copy?: Page }> => {
    const { title, content, revision, lock } = page;
    const data = await readWorkspace(tx);
    const stored = data.pages.find((item) => item.id === page.id);

    if (
      stored &&
      (stored.revision === revision || (!stored.lock && !lock && stored.title === title && stored.content === content))
    ) {
      const isChanged = stored.title !== title || stored.content !== content;
      // The text of a locked page is not here, so there is nothing to keep of it.
      if (isChanged && !stored.lock) {
        const cursor = await tx.objectStore('versions').openCursor(versionsOf(page.id), 'prev');
        if (isVersionDue(stored, cursor?.value, Date.now())) await addVersion(tx, stored);
      }

      const saved = { ...stored, title, content, lock, updatedAt: Date.now(), revision: stored.revision + 1 };
      return { change: await write(tx, { pages: [saved] }) };
    }

    // Deleted for good in another tab, possibly along with its space.
    const space =
      data.spaces.find((item) => item.id === page.spaceId) ?? newSpace('Recovered pages', nextPosition(data.spaces));
    const location = { spaceId: space.id, parentId: stored?.parentId ?? null };
    const copy = newPage({
      ...location,
      title: stored ? `${title || 'Untitled'} (conflicting copy)` : title,
      content,
      lock,
      tags: page.tags,
      source: page.source,
      icon: page.icon,
      cover: page.cover,
      status: page.status,
      position: nextPosition(siblingsAt(data, location)),
    });
    await write(tx, { spaces: [space], pages: [copy] });

    return {
      change: {
        spaces: [space],
        pages: stored ? [stored, copy] : [copy],
        removedIds: stored ? [] : [page.id],
      },
      copy,
    };
  });

/** Details are stored at once, and apart from the title and content, so they never conflict with unsaved text. */
export const updateDetails = (id: string, details: PageDetails) =>
  transact('readwrite', async (tx) => {
    const page = requirePage(await readWorkspace(tx), id);
    // The others are about how the page is used and looks, not about what it says.
    const updatedAt = 'tags' in details || 'source' in details ? Date.now() : page.updatedAt;

    return write(tx, { pages: [{ ...page, ...details, updatedAt }] });
  });

/**
 * Stores a page as encrypted, or as readable again when there is no lock. Encrypting removes every readable copy of the
 * text, so its history and the file it was made from go too.
 */
export const setLock = (id: string, revision: number, changes: Pick<Page, 'content' | 'comments' | 'lock'>) =>
  transact('readwrite', async (tx) => {
    const page = requirePage(await readWorkspace(tx), id);
    if (page.revision !== revision) throw new Error('This page was changed in another tab');

    if (changes.lock) {
      await Promise.all([tx.objectStore('versions').delete(versionsOf(id)), tx.objectStore('originals').delete(id)]);
    }
    const rest = changes.lock && { hasOriginal: false, isTemplate: false };
    return write(tx, { pages: [{ ...page, ...changes, ...rest, revision: revision + 1 }] });
  });

/** Changes the columns of a board. Pages in a column that got another name go with it. */
export const updateStatuses = (spaceId: string, statuses: string[], renamed?: { from: string; to?: string }) =>
  transact('readwrite', async (tx) => {
    const data = await readWorkspace(tx);
    return write(tx, {
      spaces: [{ ...requireSpace(data, spaceId), statuses }],
      pages: renamed
        ? data.pages
            .filter((page) => page.spaceId === spaceId && page.status === renamed.from)
            .map((page) => ({ ...page, status: renamed.to }))
        : [],
    });
  });

/** Moves a page and its subpages to another place, in front of the page `beforeId`, or last when it is null. */
export const movePage = (id: string, target: PageLocation, beforeId: string | null) =>
  transact('readwrite', async (tx) => {
    const data = await readWorkspace(tx);
    const page = requirePage(data, id);
    const descendants = getDescendants(data.pages, id);

    if (requireSpace(data, target.spaceId).deletedAt) throw new Error('This space is in the trash');
    if (target.parentId) {
      const parent = requirePage(data, target.parentId);
      if (parent === page || descendants.includes(parent)) throw new Error('A page cannot be moved into itself');
      if (parent.spaceId !== target.spaceId || !isLive(data, parent)) throw new Error('The parent page has moved');
    }

    const siblings = siblingsAt(data, target).filter((item) => item !== page);
    const index = siblings.findIndex((item) => item.id === beforeId);
    siblings.splice(index === -1 ? siblings.length : index, 0, { ...page, ...target });

    return write(tx, {
      pages: [
        ...siblings
          .map((item, position) => ({ ...item, position }))
          .filter((item, i) => item.id === id || item.position !== siblings[i].position),
        ...descendants
          .filter((item) => item.spaceId !== target.spaceId)
          .map((item) => ({ ...item, spaceId: target.spaceId })),
      ],
    });
  });

export const trashPage = (id: string) =>
  transact('readwrite', async (tx) =>
    write(tx, { pages: [{ ...requirePage(await readWorkspace(tx), id), deletedAt: Date.now() }] })
  );

/** Puts a page back where it was, or at the top level of its space when its parent is gone or in the trash. */
export const restorePage = (id: string) =>
  transact('readwrite', async (tx) => {
    const data = await readWorkspace(tx);
    const page = { ...requirePage(data, id), deletedAt: undefined };
    const parent = data.pages.find((item) => item.id === page.parentId);

    return write(tx, { pages: [{ ...page, parentId: parent && isLive(data, parent) ? parent.id : null }] });
  });

/** Permanently deletes the given trashed pages and spaces with everything in them. */
export const purge = (ids: string[]) =>
  transact('readwrite', async (tx) => {
    const { spaces, pages } = await readWorkspace(tx);
    const removed = new Set<string>();

    // Something restored in another tab in the meantime is no longer in the trash, so it stays.
    spaces
      .filter((space) => ids.includes(space.id) && space.deletedAt)
      .forEach((space) => {
        removed.add(space.id);
        pages.filter((page) => page.spaceId === space.id).forEach((page) => removed.add(page.id));
      });

    const removeWithSubpages = (page: Page) => {
      if (removed.has(page.id)) return;
      removed.add(page.id);
      // A subpage with its own entry in the trash was deleted separately, so it keeps that entry.
      pages.filter((item) => item.parentId === page.id && !item.deletedAt).forEach(removeWithSubpages);
    };
    pages.filter((page) => ids.includes(page.id) && page.deletedAt).forEach(removeWithSubpages);

    return write(tx, {
      removedIds: [...removed],
      pages: pages
        .filter((page) => !removed.has(page.id) && page.parentId && removed.has(page.parentId))
        .map((page) => ({ ...page, parentId: null })),
    });
  });

export const addImages = (images: StoredImage[]) => transact('readwrite', (tx) => putImages(tx, images));

export const readImage = (id: string) => transact('readonly', (tx) => tx.objectStore('images').get(id));

export const readImages = (ids: string[]) =>
  transact('readonly', async (tx) => {
    const images = await Promise.all(ids.map((id) => tx.objectStore('images').get(id)));
    return images.filter((image): image is StoredImage => !!image);
  });

/** Deletes the images that no page or version shows. Recent ones stay, because undo can still bring them back. */
export const removeUnusedImages = (createdBefore: number) =>
  transact('readwrite', async (tx) => {
    const { pages } = await readWorkspace(tx);
    const used = new Set(pages.flatMap(findImageIdsOf));
    for (let cursor = await tx.objectStore('versions').openCursor(); cursor; cursor = await cursor.continue()) {
      findImageIds(cursor.value.content).forEach((id) => used.add(id));
    }
    const images = tx.objectStore('images');

    // Only reads the unused ones, as images are large.
    for (const id of (await images.getAllKeys()).filter((key) => !used.has(key))) {
      const image = await images.get(id);
      if (image && image.createdAt < createdBefore) await images.delete(id);
    }
  });

export const readBackupData = () =>
  transact('readonly', async (tx): Promise<BackupData> => {
    const originals: Original[] = await tx.objectStore('originals').getAll();
    const images = await tx.objectStore('images').getAll();
    const versions = await tx.objectStore('versions').getAll();
    return { ...(await readWorkspace(tx)), originals, images, versions };
  });

/** Adds the given records, after removing everything else when `replace` is set. */
export const writeBackupData = (data: BackupData, replace: boolean) =>
  transact('readwrite', async (tx) => {
    if (replace) {
      await Promise.all([
        tx.objectStore('spaces').clear(),
        tx.objectStore('pages').clear(),
        tx.objectStore('originals').clear(),
        tx.objectStore('images').clear(),
        tx.objectStore('versions').clear(),
      ]);
    }

    const start = nextPosition((await readWorkspace(tx)).spaces);
    await write(tx, {
      spaces: sortByPosition(data.spaces).map((space, index) => ({ ...space, position: start + index })),
      pages: data.pages,
    });
    await Promise.all(data.originals.map((original) => tx.objectStore('originals').put(original)));
    await Promise.all(data.versions.map((version) => tx.objectStore('versions').put(version)));
    await putImages(tx, data.images);
  });
