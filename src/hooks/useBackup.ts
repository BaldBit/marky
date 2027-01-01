import { useState } from 'react';

import { useStore } from '@store';
import { BACKUP_REMINDER_INTERVAL, BACKUP_REMINDER_KEY } from '@constants/index';
import { readBackupData } from '@db/index';
import { createBackup } from '@utils/backup';
import { download } from '@utils/exportFiles';

import { useBackupFolder } from './useBackupFolder';
import { useHasCloud } from './useCloud';
import { useLocalStorage } from './useLocalStorage';

/** Backs up everything to a file or a folder, and tells when the last backup is old. */
export const useBackup = () => {
  const { pages, notes, workspace } = useStore();
  const [reminder, setReminder] = useLocalStorage(BACKUP_REMINDER_KEY, { backedUpAt: 0, remindAt: 0 });
  const [openedAt] = useState(Date.now);
  const hasCloud = useHasCloud();
  const { folder, turnOff, ...folderActions } = useBackupFolder();

  const { remindAt } = reminder;
  /** When the last backup was made, or 0. */
  const backedUpAt = Math.max(reminder.backedUpAt, folder?.savedAt ?? 0);
  // Changes since the last backup that have been at risk for a while.
  const oldestAtRisk = Math.min(
    ...[...pages, ...notes].map(({ updatedAt }) => updatedAt).filter((updatedAt) => updatedAt > backedUpAt)
  );
  /** Whether changes have been without a backup for too long. A folder and the cloud have their own messages. */
  const isReminding =
    folder === null && hasCloud === false && openedAt > remindAt && oldestAtRisk < openedAt - BACKUP_REMINDER_INTERVAL;

  const backUp = async () => {
    try {
      if (!(await workspace.save())) throw new Error('Some changes could not be saved, so they are not in the backup');
      const now = new Date();
      const data = await readBackupData();
      download(
        new Blob([createBackup(data)], { type: 'application/zip' }),
        `marky-backup-${now.toISOString().slice(0, 10)}.zip`
      );
      setReminder({ backedUpAt: now.getTime(), remindAt: 0 });
    } catch (error) {
      console.error(error);
      workspace.notify('error', `No backup was made. ${error instanceof Error ? error.message : ''}`);
    }
  };

  const remindLater = () => setReminder({ ...reminder, remindAt: openedAt + BACKUP_REMINDER_INTERVAL });

  return {
    backedUpAt,
    isReminding,
    backUp,
    remindLater,
    folder,
    ...folderActions,
    turnOff: () => {
      // The backups in the folder are still there, so they count.
      setReminder({ ...reminder, backedUpAt });
      return turnOff();
    },
  };
};

export type Backup = ReturnType<typeof useBackup>;
