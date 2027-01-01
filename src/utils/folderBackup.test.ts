import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';

import * as db from '@db/index';

import { parseBackup } from './backup';
import { writeBackupFile } from './folderBackup';

/** A folder in memory, which like a real one keeps the old file until a new one is complete. */
const createFolder = (names: string[] = []) => {
  const files = new Map<string, Uint8Array>(names.map((name) => [name, new Uint8Array()]));
  const folder = {
    getFileHandle: async (name: string) => ({
      createWritable: async () => {
        let written = new Uint8Array();
        return {
          write: async (data: Uint8Array) => void (written = data),
          abort: async () => {},
          close: async () => void files.set(name, written),
        };
      },
    }),
    removeEntry: async (name: string) => void files.delete(name),
    keys: async function* () {
      yield* [...files.keys()];
    },
  };
  return { files, folder: folder as unknown as FileSystemDirectoryHandle };
};

const nameOf = (day: number, id = 'mine') => `marky-auto-backup-2026-03-${String(day).padStart(2, '0')}-${id}.zip`;
const at = (day: number) => new Date(2026, 2, day, 12);

test('writes one backup a day that can be restored', async () => {
  const spaceId = (await db.createSpace('S')).spaces![0].id;
  await db.createPages({ spaceId, parentId: null }, [{ title: 'Kept', content: 'text' }]);
  const { files, folder } = createFolder();

  await writeBackupFile(folder, 'mine', db.readBackupData, at(1));
  await writeBackupFile(folder, 'mine', db.readBackupData, at(1));

  expect([...files.keys()]).toEqual([nameOf(1)]);
  expect(parseBackup(files.get(nameOf(1))!).pages.map(({ title }) => title)).toEqual(['Kept']);
});

test('deletes only its own old backups', async () => {
  const others = ['holiday.jpg', 'marky-backup-2026-03-01.zip', nameOf(1, 'other'), 'marky-auto-backup-mine.zip'];
  const { files, folder } = createFolder([...others, ...Array.from({ length: 12 }, (_, index) => nameOf(index + 1))]);

  await writeBackupFile(folder, 'mine', db.readBackupData, at(13));

  expect([...files.keys()].sort()).toEqual(
    [...others, ...Array.from({ length: 10 }, (_, index) => nameOf(index + 4))].sort()
  );
});

test('keeps what there was when a backup fails', async () => {
  const { files, folder } = createFolder([nameOf(1), 'other.txt']);
  const before = [...files];

  await expect(writeBackupFile(folder, 'mine', () => Promise.reject(new Error('broken')), at(1))).rejects.toThrow();
  expect([...files]).toEqual(before);
});

test('marks every change, and nothing else', async () => {
  const spaceId = (await db.createSpace('S')).spaces![0].id;
  const first = await db.readLatestChange();
  await db.loadWorkspace();
  expect(await db.readLatestChange()).toBe(first);

  const page = (await db.createPages({ spaceId, parentId: null }, [{ title: 'A', content: '' }])).pages![0];
  const second = await db.readLatestChange();
  await db.trashPages([page.id]);
  const third = await db.readLatestChange();
  await db.purge([page.id]);
  expect(new Set([first, second, third, await db.readLatestChange()]).size).toBe(4);
});
