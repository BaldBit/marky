import { useState } from 'react';

import { useStore } from '@store';
import { BACKUP_REMINDER_INTERVAL, BACKUP_REMINDER_KEY } from '@constants/index';
import { readBackupData } from '@db/index';
import { createBackup } from '@utils/backup';
import { download } from '@utils/exportFiles';

import { useLocalStorage } from './useLocalStorage';

export type Backup = {
  /** When the last backup was made, or 0. */
  backedUpAt: number;
  /** Whether changes have been without a backup for too long. */
  isReminding: boolean;
  backUp: () => Promise<void>;
  remindLater: () => void;
};

/** Backs up everything to a file, and tells when the last backup is old. */
export const useBackup = (): Backup => {
  const { pages, notes, workspace } = useStore();
  const [{ backedUpAt, remindAt }, setReminder] = useLocalStorage(BACKUP_REMINDER_KEY, { backedUpAt: 0, remindAt: 0 });
  const [openedAt] = useState(Date.now);

  // Changes since the last backup that have been at risk for a while.
  const oldestAtRisk = Math.min(
    ...[...pages, ...notes].map(({ updatedAt }) => updatedAt).filter((updatedAt) => updatedAt > backedUpAt)
  );
  const isReminding = openedAt > remindAt && oldestAtRisk < openedAt - BACKUP_REMINDER_INTERVAL;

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

  const remindLater = () => setReminder({ backedUpAt, remindAt: openedAt + BACKUP_REMINDER_INTERVAL });

  return { backedUpAt, isReminding, backUp, remindLater };
};
