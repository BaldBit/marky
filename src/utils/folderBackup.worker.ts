import { readBackupFolder } from '@db/index';

import { backUpToFolder, withBackupLock } from './folderBackup';
import { sync } from './sync';
import { openFolder } from './syncStorage';

/** How it went: the name of what went wrong, if anything, and what came of syncing. */
export type FolderResult = { error?: string; copies: number; waiting: number };

/** Syncs with the other computers, if that is switched on, and tells all tabs what came from them. */
const syncFolder = () =>
  withBackupLock(async () => {
    const stored = await readBackupFolder();
    if (!stored?.isSyncing) return { copies: 0, waiting: 0 };

    const storage = await openFolder(stored.folder);
    const { change, problem, ...result } = await sync({ storage, device: stored.id }, await storage.list());
    if (change) {
      const channel = new BroadcastChannel('marky');
      channel.postMessage({ change });
      channel.close();
    }
    if (problem) throw problem;
    return result;
  });

/** Zipping and comparing everything can take seconds, which would freeze the editor. */
self.onmessage = async ({ data: isForced }: MessageEvent<boolean>) => {
  let result: FolderResult = { copies: 0, waiting: 0 };
  try {
    // First the backup, which is then from before anything that other computers changed.
    await backUpToFolder(isForced);
    result = await syncFolder();
  } catch (error) {
    console.error(error);
    result.error = error instanceof Error ? error.name : 'Error';
  }
  self.postMessage(result);
};
