import { DBSchema, IDBPDatabase, IDBPTransaction, openDB } from 'idb';

import { Note, NoteGroup, Original, Page, PageVersion, Space, StoredImage } from '@type/workspace.types';

interface Schema extends DBSchema {
  spaces: { key: string; value: Space };
  pages: { key: string; value: Page };
  /** Kept apart from the pages because they are large and rarely read. */
  originals: { key: string; value: Original };
  images: { key: string; value: StoredImage };
  /** Sorted by page and then by time. */
  versions: { key: [pageId: string, createdAt: number]; value: PageVersion };
  notes: { key: string; value: Note };
  noteGroups: { key: string; value: NoteGroup };
  meta: { key: string; value: unknown };
}

const STORES = ['spaces', 'pages', 'originals', 'images', 'versions', 'notes', 'noteGroups', 'meta'] as const;

export type Transaction<Mode extends 'readonly' | 'readwrite'> = IDBPTransaction<
  Schema,
  Array<typeof STORES[number]>,
  Mode
>;

let connection: Promise<IDBPDatabase<Schema>> | undefined;

const connect = () => {
  connection ??= openDB<Schema>('marky', 4, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('spaces', { keyPath: 'id' });
        db.createObjectStore('pages', { keyPath: 'id' });
        db.createObjectStore('originals', { keyPath: 'pageId' });
        db.createObjectStore('meta');
      }
      if (oldVersion < 2) db.createObjectStore('images', { keyPath: 'id' });
      if (oldVersion < 3) db.createObjectStore('versions', { keyPath: ['pageId', 'createdAt'] });
      if (oldVersion < 4) {
        db.createObjectStore('notes', { keyPath: 'id' });
        db.createObjectStore('noteGroups', { keyPath: 'id' });
      }
    },
    // Lets a tab with a newer version of the app upgrade the database.
    blocking: (_, __, event) => {
      (event.target as IDBDatabase).close();
      connection = undefined;
    },
    terminated: () => {
      connection = undefined;
    },
  }).catch((error) => {
    connection = undefined;
    throw error;
  });

  return connection;
};

/** Runs the callback in one transaction, so that either everything it writes is stored or nothing is. */
export const transact = async <Mode extends 'readonly' | 'readwrite', T>(
  mode: Mode,
  run: (tx: Transaction<Mode>) => Promise<T>
): Promise<T> => {
  const tx = (await connect()).transaction([...STORES], mode);

  try {
    const result = await run(tx);
    await tx.done;
    return result;
  } catch (error) {
    tx.done.catch(() => {});
    try {
      tx.abort();
    } catch {
      // It has already ended.
    }
    throw error;
  }
};
