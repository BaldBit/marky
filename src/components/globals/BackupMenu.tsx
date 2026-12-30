import { ChangeEvent, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
} from '@mui/material';

import { useStore } from '@store';
import { BACKUP_REMINDER_INTERVAL, BACKUP_REMINDER_KEY } from '@constants/index';
import { readBackupData } from '@db/index';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { navigate } from '@hooks/useRoute';
import { BackupData } from '@type/workspace.types';
import { createBackup, parseBackup, withNewIds } from '@utils/backup';
import { download } from '@utils/exportFiles';
import { count } from '@utils/index';

const toMessage = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong');

/** Backs up everything to a file, restores it, and reminds the user when the last backup is old. */
export default function BackupMenu() {
  const { pages, workspace } = useStore();
  const [{ backedUpAt, remindAt }, setReminder] = useLocalStorage(BACKUP_REMINDER_KEY, { backedUpAt: 0, remindAt: 0 });
  const [restoring, setRestoring] = useState<BackupData | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [openedAt] = useState(Date.now);
  const input = useRef<HTMLInputElement>(null);

  // Changes since the last backup that have been at risk for a while.
  const oldestAtRisk = Math.min(...pages.filter((page) => page.updatedAt > backedUpAt).map((page) => page.updatedAt));
  const isReminding = openedAt > remindAt && oldestAtRisk < openedAt - BACKUP_REMINDER_INTERVAL;

  const handleOnBackup = async () => {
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
      workspace.notify('error', `No backup was made. ${toMessage(error)}`);
    }
  };

  const handleOnPick = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    if (!file) return;

    try {
      setRestoring(parseBackup(new Uint8Array(await file.arrayBuffer())));
    } catch (error) {
      workspace.notify('error', toMessage(error));
    }
    // Lets the same file be picked again.
    target.value = '';
  };

  const handleOnRestore = async (replace: boolean) => {
    if (!restoring) return;

    setIsBusy(true);
    try {
      await workspace.restoreBackup(replace ? restoring : withNewIds(restoring), replace);
      if (replace) navigate('#/');
      workspace.notify('success', 'Backup restored');
      setRestoring(null);
    } catch (error) {
      console.error(error);
      workspace.notify('error', `Nothing was restored. ${toMessage(error)}`);
    }
    setIsBusy(false);
  };

  return (
    <>
      {isReminding && (
        <Alert
          severity="info"
          sx={{ py: 0 }}
          onClose={() => setReminder({ backedUpAt, remindAt: openedAt + BACKUP_REMINDER_INTERVAL })}
        >
          Your pages are only in this browser. Back them up.
        </Alert>
      )}
      <Button onClick={handleOnBackup}>Back up</Button>
      <Button onClick={() => input.current?.click()}>Restore</Button>
      <input ref={input} type="file" accept=".zip" hidden onChange={handleOnPick} />

      {restoring && (
        <Dialog open maxWidth="sm" fullWidth onClose={() => !isBusy && setRestoring(null)}>
          <DialogTitle>Restore backup</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <DialogContentText>
                This backup has {count(restoring.pages.length, 'page')} in {count(restoring.spaces.length, 'space')},
                including the trash.
              </DialogContentText>
              <DialogContentText>
                <strong>Add</strong> puts them in new spaces next to what you have. <strong>Replace</strong> permanently
                deletes everything you have now, and puts the backup in its place.
              </DialogContentText>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button variant="outlined" disabled={isBusy} onClick={() => setRestoring(null)}>
              Cancel
            </Button>
            <Button color="error" disabled={isBusy} onClick={() => handleOnRestore(true)}>
              Replace everything
            </Button>
            <Button disabled={isBusy} onClick={() => handleOnRestore(false)}>
              Add
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
