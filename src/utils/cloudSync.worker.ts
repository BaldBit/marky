import { readCloud, readCloudFiles, readSyncState, updateCloud, writeCloudFiles } from '@db/index';

import { withBackupLock } from './folderBackup';
import { openGoogleDrive } from './googleDrive';
import { openOneDrive } from './oneDrive';
import { renewTokens } from './oneDriveAuth';
import { sync } from './sync';
import { SyncProblem } from './syncProblem';
import { SettingValues, syncSettings } from './syncSettings';

export type CloudRequest = { settings: SettingValues };
export type CloudMessage =
  | { progress: { done: number; total: number } }
  /** How it went. The error is the name of a problem. */
  | { result: { error?: string; copies: number; waiting: number; change?: string; settings?: SettingValues } };

const OPEN = { oneDrive: openOneDrive, googleDrive: openGoogleDrive };

const post = (message: CloudMessage) => self.postMessage(message);

/** Gives an access token that works, and gets a new one for all who ask at the same time. */
const createGetToken = (id: string) => {
  let renewing: Promise<string> | undefined;
  return async (isRefused = false) => {
    if (renewing) return renewing;
    const cloud = await readCloud();
    if (cloud?.id !== id) throw new SyncProblem('SignIn');
    const { refreshToken, accessToken, expiresAt } = cloud;
    if (!refreshToken) {
      // An old one is tried as well, to tell apart that it is refused and that there is no connection.
      if (isRefused) throw new SyncProblem('SignIn');
      return accessToken;
    }
    if (!isRefused && expiresAt - 60_000 > Date.now()) return accessToken;

    renewing ??= renewTokens(refreshToken).then(async (tokens) => {
      await updateCloud(id, tokens);
      return tokens.accessToken;
    });
    try {
      return await renewing;
    } finally {
      renewing = undefined;
    }
  };
};

const syncCloud = async ({ settings }: CloudRequest) => {
  const cloud = await readCloud();
  if (!cloud) return { copies: 0, waiting: 0 };
  const { id, service, isJoining } = cloud;
  const files = await readCloudFiles(id);
  const before = JSON.stringify(files);
  const storage = OPEN[service](createGetToken(id), files);

  try {
    const listing = await storage.list();
    let postedAt = 0;
    const onProgress = (done: number, total: number) => {
      if (Date.now() - postedAt < 250) return;
      postedAt = Date.now();
      post({ progress: { done, total } });
    };
    const { change, problem, ...result } = await sync(
      { storage, device: id, isCareful: true, isJoining, onProgress },
      listing
    );
    if (change) {
      const channel = new BroadcastChannel('marky');
      channel.postMessage({ change });
      channel.close();
    }
    if (problem) throw problem;
    const incoming = await syncSettings(storage, listing, settings);
    await updateCloud(id, { syncedAt: Date.now() });
    // Something can have changed here in the meantime, which is not sent then.
    return { ...result, change: (await readSyncState()).state?.change, settings: incoming };
  } finally {
    // Also after a problem, so that what was done does not have to be done again.
    if (JSON.stringify(files) !== before) await writeCloudFiles(id, files);
  }
};

self.onmessage = async ({ data }: MessageEvent<CloudRequest>) => {
  try {
    post({ result: await withBackupLock(() => syncCloud(data)) });
  } catch (error) {
    if (!(error instanceof SyncProblem)) console.error(error);
    post({ result: { error: error instanceof Error ? error.name : 'Error', copies: 0, waiting: 0 } });
  }
};
