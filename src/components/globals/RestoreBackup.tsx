import { ChangeEvent, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack } from '@mui/material';

import { useStore } from '@store';
import { navigate } from '@hooks/useRoute';
import { BackupData } from '@type/workspace.types';
import { parseBackup, withNewIds } from '@utils/backup';
import { count } from '@utils/index';

const toMessage = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong');

/** Picks a backup, and puts it next to, or in place of, what there is. */
export default function RestoreBackup({ isSyncing }: { isSyncing: boolean }) {
  const { workspace } = useStore();
  const [restoring, setRestoring] = useState<BackupData | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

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
      <Button variant="outlined" onClick={() => input.current?.click()}>
        Restore a backup
      </Button>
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
              {isSyncing && (
                <DialogContentText>
                  Replacing also switches off syncing on this device, so that your other devices keep what they have.
                </DialogContentText>
              )}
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
