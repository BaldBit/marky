import { AUTO_BACKUP_INTERVAL } from '@constants/index';
import { readBackupData, readBackupFolder, readLatestChange, writeBackupFolder } from '@db/index';
import { BackupData, BackupFolder } from '@type/workspace.types';

import { createBackup } from './backup';
import { getDay } from './tasks';

/** How many days with a backup are kept. */
const MAX_FILES = 10;

/** Only one tab at a time writes a backup or changes the folder. */
export const withBackupLock = <T>(run: () => Promise<T>): Promise<T> => navigator.locks.request('marky-backup', run);

/**
 * Writes the backup of today, and deletes the ones that are too old. The id is in the name, so that the files of another
 * browser, or from before the data of this one was cleared, are never replaced or deleted.
 */
export const writeBackupFile = async (
  folder: FileSystemDirectoryHandle,
  id: string,
  readData: () => Promise<BackupData>,
  now = new Date()
) => {
  const file = await folder.getFileHandle(`marky-auto-backup-${getDay(0, now)}-${id}.zip`, { create: true });
  // The file keeps what it has until this is closed, so a backup that stops halfway does no harm.
  const writable = await file.createWritable();
  try {
    await writable.write(createBackup(await readData()));
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
  await writable.close();

  const names: string[] = [];
  for await (const name of folder.keys()) {
    if (/^marky-auto-backup-\d{4}-\d\d-\d\d-/.test(name) && name.endsWith(`-${id}.zip`)) names.push(name);
  }
  for (const name of names.sort().slice(0, -MAX_FILES)) await folder.removeEntry(name);
};

const isDue = ({ change, savedAt }: BackupFolder, latest: string | undefined) =>
  change !== latest && Math.abs(Date.now() - savedAt) >= AUTO_BACKUP_INTERVAL;

/** Backs up to the folder that was picked, when something has changed and the last time was a while ago. */
export const backUpToFolder = (isForced: boolean) =>
  withBackupLock(async () => {
    const stored = await readBackupFolder();
    // Read before the data, so that a change in between is backed up the next time.
    const change = await readLatestChange();
    if (!stored || !(isForced || isDue(stored, change))) return;

    const savedAt = Date.now();
    await writeBackupFile(stored.folder, stored.id, readBackupData);
    await writeBackupFolder({ ...stored, savedAt, change });
  });
