import { useCallback, useEffect, useState } from 'react';
import uuid from 'short-uuid';

import { useStore } from '@store';
import { FOLDER_CHECK_INTERVAL } from '@constants/index';
import { readBackupFolder, switchSync, writeBackupFolder } from '@db/index';
import { withBackupLock } from '@utils/folderBackup';
import type { FolderResult } from '@utils/folderBackup.worker';
import BackupWorker from '@utils/folderBackup.worker?worker';

export type BackupFolderState = {
  name: string;
  /** When the last backup was written to it, or 0. */
  savedAt: number;
  /** Paused means that the browser wants the user to allow the folder again. */
  status: 'on' | 'paused' | 'failed';
  /** What went wrong, for the user. */
  problem?: string;
  isSyncing: boolean;
  /** How many things have not arrived completely from other computers. */
  waiting: number;
};

const PERMISSION = { mode: 'readwrite' } as const;

const PROBLEMS: Record<string, string> = {
  NotFoundError: 'The folder was not found. It may have been moved, renamed or deleted.',
  NotAllowedError: 'The browser may not write to the folder.',
  QuotaExceededError: 'The disk is full.',
};

const getProblem = (name: string) => PROBLEMS[name] ?? 'The backup could not be written to the folder.';

/** Only some browsers, like Chrome and Edge, let a website write to a folder. */
export const canBackUpToFolder = 'showDirectoryPicker' in window && 'locks' in navigator;

const runWorker = (isForced: boolean) =>
  new Promise<FolderResult>((resolve) => {
    const worker = new BackupWorker();
    const finish = (result: FolderResult) => {
      worker.terminate();
      resolve(result);
    };
    worker.onmessage = ({ data }: MessageEvent<FolderResult>) => finish(data);
    worker.onerror = (event) => {
      console.error(event);
      finish({ error: 'Error', copies: 0, waiting: 0 });
    };
    worker.postMessage(isForced);
  });

/** Keeps a backup in a folder on this device, while the app is open. */
export const useBackupFolder = () => {
  const { workspace } = useStore();
  /** Undefined until it is known. */
  const [folder, setFolder] = useState<BackupFolderState | null | undefined>(canBackUpToFolder ? undefined : null);

  /** Backs up if that is due, or in any case when forced. Resolves to how it went. */
  const check = useCallback(
    async (isForced = false): Promise<BackupFolderState | null> => {
      const read = async (): Promise<BackupFolderState | null> => {
        const stored = await readBackupFolder();
        if (!stored) return null;
        const { name } = stored.folder;
        const isSyncing = !!stored.isSyncing;
        if ((await stored.folder.queryPermission(PERMISSION)) !== 'granted') {
          return { name, savedAt: stored.savedAt, status: 'paused', isSyncing, waiting: 0 };
        }

        // What cannot be saved is not in the backup. The user is told about that already.
        await workspace.save();
        const { error, copies, waiting } = await runWorker(isForced);
        const savedAt = (await readBackupFolder())?.savedAt ?? 0;
        if (copies) {
          workspace.notify(
            'warning',
            'The same text was changed on two computers. Both versions were kept: look for “(conflicting copy)”, or a second note.'
          );
        }
        return error
          ? { name, savedAt, status: 'failed', problem: getProblem(error), isSyncing, waiting }
          : { name, savedAt, status: 'on', isSyncing, waiting };
      };

      const state = await read();
      // Most checks find nothing new, and drawing the sidebar again takes long when it has many pages.
      setFolder((current) => (JSON.stringify(current) === JSON.stringify(state) ? current : state));
      return state;
    },
    [workspace]
  );

  useEffect(() => {
    if (!canBackUpToFolder) return;
    const handleCheck = () => void check().catch(console.error);

    handleCheck();
    const interval = setInterval(handleCheck, FOLDER_CHECK_INTERVAL);
    // The browser can take the permission back while the tab is hidden.
    document.addEventListener('visibilitychange', handleCheck);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleCheck);
    };
  }, [check]);

  const backUpNow = async () => {
    const state = await check(true);
    if (state?.status === 'on') workspace.notify('success', `Backed up to “${state.name}”`);
    else if (state) workspace.notify('error', `No backup was made. ${state.problem ?? ''}`.trim());
  };

  /** Runs what a button does, and tells the user if it fails. */
  const attempt = async (run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      // The user closed the window to pick a folder.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error(error);
      workspace.notify('error', getProblem(error instanceof Error ? error.name : ''));
    }
  };

  return {
    folder,
    choose: () =>
      attempt(async () => {
        const picked = await window.showDirectoryPicker({ id: 'marky-backup', startIn: 'documents', ...PERMISSION });
        await withBackupLock(async () => {
          const { id = uuid.generate().slice(0, 6), isSyncing } = (await readBackupFolder()) ?? {};
          await writeBackupFolder({ id, folder: picked, savedAt: 0, isSyncing });
        });
        await backUpNow();
      }),
    /** Asks the browser for the folder again. It only does that after a click. */
    resume: () =>
      attempt(async () => {
        const stored = await readBackupFolder();
        if ((await stored?.folder.requestPermission(PERMISSION)) === 'granted') await backUpNow();
      }),
    backUpNow: () => attempt(backUpNow),
    setSyncing: (isSyncing: boolean) =>
      attempt(async () => {
        await withBackupLock(() => switchSync(isSyncing));
        await check();
      }),
    turnOff: () =>
      attempt(async () => {
        await withBackupLock(() => writeBackupFolder(null));
        setFolder(null);
      }),
  };
};
