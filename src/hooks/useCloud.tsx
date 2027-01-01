import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import uuid from 'short-uuid';

import { useStore } from '@store';
import { CLOUD_CHECK_INTERVAL, CLOUD_SEND_INTERVAL } from '@constants/index';
import {
  connectCloud,
  disconnectCloud,
  forgetSync,
  readBackupData,
  readCloud,
  readLatestChange,
  updateCloud,
} from '@db/index';
import { createBackup } from '@utils/backup';
import type { CloudMessage, CloudRequest } from '@utils/cloudSync.worker';
import CloudWorker from '@utils/cloudSync.worker?worker';
import { download } from '@utils/exportFiles';
import { canSignInSilently, SignedIn, signInAnswer, SignInOptions, startSignIn } from '@utils/cloudAuth';
import { CloudService, getService, usableServices } from '@utils/cloudServices';
import { CloudServiceId } from '@type/workspace.types';
import { applySettings, readSettings } from '@utils/settings';

export type CloudStatus =
  | 'syncing'
  | 'on'
  | 'offline'
  | 'busy'
  /** The user has to sign in again, which is asked now and then. */
  | 'signIn'
  /** Another account was signed in than the one that has the pages. */
  | 'otherAccount'
  /** There are pages here and in the cloud, which belong together or not. */
  | 'choose'
  /** Everything in the cloud is gone. */
  | 'empty'
  | 'full'
  | 'outdated'
  | 'failed';

export type CloudState = {
  service: CloudService;
  accountName: string;
  status: CloudStatus;
  /** Whether everything from here is in the cloud. */
  isSent: boolean;
  syncedAt: number;
  waiting: number;
  progress?: { done: number; total: number };
  /** Who signed in instead. */
  otherName?: string;
};

const PROBLEMS: Record<string, CloudStatus> = {
  Offline: 'offline',
  Busy: 'busy',
  SignIn: 'signIn',
  NoAccess: 'signIn',
  Choose: 'choose',
  Empty: 'empty',
  Full: 'full',
  Outdated: 'outdated',
};
/** These go away by themselves. The others need something from the user. */
const FINE: CloudStatus[] = ['syncing', 'on', 'offline', 'busy'];
/** Trying again is of no use before the user has done something. */
const NEEDS_USER: CloudStatus[] = ['signIn', 'otherAccount', 'choose', 'empty', 'outdated'];
export const needsUser = (status: CloudStatus) => NEEDS_USER.includes(status);

const toCloud = (service: CloudServiceId, signedIn: SignedIn) => ({
  ...signedIn,
  service,
  id: uuid.generate(),
  syncedAt: 0,
});

/** The answer of the sign-in page that this page was opened with. Only the first who asks gets it. */
let answer = signInAnswer;
const takeAnswer = () => {
  const taken = answer;
  answer = undefined;
  return taken;
};

/** Whether the user has done something since this page was opened. */
let isUsed = false;
['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, () => (isUsed = true), true));

/** Nobody notices when the app goes to the sign-in page and comes straight back now. */
const canLeaveUnnoticed = () =>
  !isUsed &&
  document.visibilityState === 'visible' &&
  !document.querySelector('.MuiDialog-root') &&
  canSignInSilently();

/** Keeps the pages the same here and in the cloud storage of the user, while the app is open. */
const useCloudSync = () => {
  const { workspace } = useStore();
  /** Undefined until it is known. */
  const [cloud, setState] = useState<CloudState | null | undefined>(usableServices.length ? undefined : null);
  /** What the user wants to decide later. */
  const [postponed, setPostponed] = useState<CloudStatus>();
  const status = useRef<CloudStatus>();
  const worker = useRef<Worker | null>(null);
  const isChecking = useRef(false);
  const checkedAt = useRef(0);
  /** The change and settings that were sent last. */
  const sent = useRef<{ change?: string; settings?: string }>({});
  const other = useRef<SignedIn | null>(null);

  /** Most checks find nothing new, and then nothing is drawn again. */
  const setCloud = useCallback(
    (change: (current: CloudState | null | undefined) => CloudState | null | undefined) =>
      setState((current) => {
        const next = change(current);
        return JSON.stringify(next) === JSON.stringify(current) ? current : next;
      }),
    []
  );

  const update = useCallback(
    (changes: Partial<CloudState>) => {
      if (changes.status) status.current = changes.status;
      setCloud((current) => current && { ...current, ...changes });
    },
    [setCloud]
  );

  const stop = () => {
    worker.current?.terminate();
    worker.current = null;
    isChecking.current = false;
  };

  const run = useCallback(
    (request: CloudRequest) =>
      new Promise<Extract<CloudMessage, { result: unknown }>['result']>((resolve) => {
        const current = new CloudWorker();
        worker.current = current;
        const finish = (result: Extract<CloudMessage, { result: unknown }>['result']) => {
          current.terminate();
          worker.current = null;
          resolve(result);
        };
        current.onmessage = ({ data }: MessageEvent<CloudMessage>) => {
          if ('progress' in data) update({ progress: data.progress });
          else finish(data.result);
        };
        current.onerror = (event) => {
          console.error(event);
          finish({ error: 'Error', copies: 0, waiting: 0 });
        };
        current.postMessage(request);
      }),
    [update]
  );

  /** Syncs if something changed here, or when it is time to look for changes of others. */
  const check = useCallback(
    async ({ isForced = false, isSending = false } = {}) => {
      if (isChecking.current) return;
      isChecking.current = true;
      try {
        const stored = await readCloud();
        if (!stored) return setCloud(() => null);
        const { accountName, syncedAt } = stored;
        const service = getService(stored.service);
        setCloud(
          (current) => current ?? { service, accountName, syncedAt, status: 'syncing', isSent: false, waiting: 0 }
        );

        // What cannot be saved here cannot be sent. The user is told about that already.
        await workspace.save();
        const change = await readLatestChange();
        const values = readSettings();
        const settings = JSON.stringify(values);
        const isSent = sent.current.change === change && sent.current.settings === settings;
        if (sent.current.settings !== undefined) setCloud((current) => current && { ...current, isSent });
        if (!isForced) {
          if (status.current && needsUser(status.current)) return;
          const isDue = Date.now() - checkedAt.current >= CLOUD_CHECK_INTERVAL;
          // After a problem, a change does not make it try sooner.
          const canSend = !isSent && (status.current === 'on' || status.current === undefined);
          if (!canSend && (isSending || !isDue)) return;
        }

        checkedAt.current = Date.now();
        const result = await run({ settings: values });
        if (result.settings) applySettings(result.settings);
        if (result.copies) {
          workspace.notify(
            'warning',
            'The same text was changed on two devices. Both versions were kept: look for “(conflicting copy)”, or a second note.'
          );
        }
        if (result.error) return update({ status: PROBLEMS[result.error] ?? 'failed', progress: undefined });

        sent.current = { change: result.change, settings: JSON.stringify(readSettings()) };
        update({
          status: 'on',
          isSent: result.change === (await readLatestChange()),
          syncedAt: Date.now(),
          waiting: result.waiting,
          progress: undefined,
        });
      } catch (error) {
        console.error(error);
        update({ status: 'failed', progress: undefined });
      } finally {
        isChecking.current = false;
      }
    },
    [run, setCloud, update, workspace]
  );

  /** Does something that the user decided, and syncs after it. */
  const attempt = async (change: () => Promise<unknown>) => {
    try {
      stop();
      await change();
      sent.current = {};
      status.current = undefined;
      setCloud(() => undefined);
      await check({ isForced: true });
    } catch (error) {
      console.error(error);
      workspace.notify('error', `Nothing was changed. ${error instanceof Error ? error.message : ''}`.trim());
      setCloud(() => undefined);
      await check();
    }
  };

  useEffect(() => {
    if (!usableServices.length) return;

    const signedInAnswer = takeAnswer();
    const open = async () => {
      if (signedInAnswer) {
        // Anything else has to wait, as it would use the old sign-in.
        isChecking.current = true;
        const { service, finish } = signedInAnswer;
        try {
          const signedIn = await finish();
          const stored = await readCloud();
          if (signedIn && stored?.service !== service) await connectCloud(toCloud(service, signedIn));
          else if (signedIn && stored!.accountId === signedIn.accountId) await updateCloud(stored!.id, signedIn);
          else if (signedIn) {
            other.current = signedIn;
            status.current = 'otherAccount';
            const { accountName, syncedAt } = stored!;
            const otherName = signedIn.accountName;
            setCloud(() => ({
              service: getService(service),
              accountName,
              syncedAt,
              otherName,
              status: 'otherAccount',
              isSent: false,
              waiting: 0,
            }));
          }
        } catch (error) {
          console.error(error);
          workspace.notify('error', `Connecting to ${getService(service).name} did not work. Try again.`);
        }
        isChecking.current = false;
      }
      await check({ isForced: status.current !== 'otherAccount' });

      const stored = (status.current as CloudStatus | undefined) === 'signIn' && (await readCloud());
      if (stored && canLeaveUnnoticed() && (await workspace.save())) {
        await startSignIn(stored.service, { accountName: stored.accountName, isSilent: true });
      }
    };
    open().catch(console.error);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') check();
    }, CLOUD_SEND_INTERVAL);
    // A hidden tab can be closed any time, so this is when to send what is left.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkedAt.current = 0;
      check({ isSending: document.visibilityState === 'hidden' });
    };
    const handleOnline = () => {
      checkedAt.current = 0;
      check();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [check, setCloud, workspace]);

  const signIn = async (service: CloudServiceId, options?: SignInOptions) => {
    if (!(await workspace.save())) {
      return workspace.notify('error', 'There are changes that could not be saved, and signing in leaves this page.');
    }
    try {
      await startSignIn(service, options);
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'The sign-in page could not be opened');
    }
  };

  return {
    cloud,
    hasProblem: !!cloud && !FINE.includes(cloud.status),
    /** Whether to ask what only the user can decide. */
    isDeciding: !!cloud && needsUser(cloud.status) && cloud.status !== postponed,
    decide: () => setPostponed(undefined),
    postpone: () => setPostponed(cloud?.status),
    /** Starts to use a cloud, also in place of another one. */
    connect: (service: CloudService) => signIn(service.id),
    reconnect: () => cloud && signIn(cloud.service.id, { accountName: cloud.accountName }),
    /** Lets the user pick the account. */
    pickAccount: () => cloud && signIn(cloud.service.id, { accountName: cloud.accountName, isOther: true }),
    tryAgain: () => check({ isForced: true }),
    /** Puts the pages from here and from the cloud together. */
    join: () =>
      attempt(async () => {
        const stored = await readCloud();
        if (stored) await updateCloud(stored.id, { isJoining: true });
      }),
    /** Takes what is in the cloud, and removes what is here after a backup of it. */
    useCloudOnly: () =>
      attempt(async () => {
        if (!(await workspace.save())) throw new Error('There are unsaved changes that could not be saved');
        const day = new Date().toISOString().slice(0, 10);
        const backup = createBackup(await readBackupData());
        download(new Blob([backup], { type: 'application/zip' }), `marky-backup-${day}.zip`);
        await workspace.removeAll(false);
      }),
    /** Puts everything in the cloud again, after it was emptied there. */
    refill: () => attempt(forgetSync),
    /** Keeps the pages with the account that was signed in now. */
    useOtherAccount: () =>
      attempt(async () => {
        if (other.current && cloud) await connectCloud(toCloud(cloud.service.id, other.current));
        other.current = null;
      }),
    /** Keeps the pages in this browser only, or removes them from it when they are in the cloud. */
    disconnect: (isRemoving: boolean) => attempt(() => (isRemoving ? workspace.removeAll(true) : disconnectCloud())),
  };
};

type CloudSync = ReturnType<typeof useCloudSync>;

const CloudContext = createContext<CloudSync | null>(null);
/** Apart, as the rest changes often and large parts of the screen only need to know this. */
const HasCloudContext = createContext<boolean | undefined>(undefined);

export const CloudProvider = ({ children }: { children: ReactNode }) => {
  const value = useCloudSync();
  const { cloud } = value;

  return (
    <HasCloudContext.Provider value={cloud === undefined ? undefined : !!cloud}>
      <CloudContext.Provider value={value}>{children}</CloudContext.Provider>
    </HasCloudContext.Provider>
  );
};

export const useCloud = () => {
  const context = useContext(CloudContext);
  if (!context) throw new Error('useCloud must be used within a CloudProvider');
  return context;
};

/** Whether the pages are in a cloud too. Undefined until it is known. */
export const useHasCloud = () => useContext(HasCloudContext);
