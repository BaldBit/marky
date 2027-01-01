import { SyncProblem } from './syncProblem';

const MAX_TRIES = 4;
/** In seconds. */
const MAX_WAIT = 30;

export type GetToken = (isRefused?: boolean) => Promise<string>;

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/**
 * Calls a cloud storage. Renews the access once, and waits when it is asked to slow down. Each storage has its own words
 * for why it refuses something, which `explain` knows.
 */
export const createRequest =
  (name: string, getToken: GetToken, explain: (status: number, body: unknown) => 'Full' | 'Busy' | undefined) =>
  async (url: string, options: RequestInit = {}): Promise<Response> => {
    let isRefused = false;
    for (let attempt = 1; ; attempt++) {
      const token = await getToken(isRefused);
      let response: Response;
      try {
        response = await fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` } });
      } catch {
        throw new SyncProblem('Offline');
      }
      if (response.ok || response.status === 404) return response;

      const { status } = response;
      if (status === 401) {
        if (isRefused) throw new SyncProblem('SignIn');
        isRefused = true;
        continue;
      }
      const body = await response.json().catch(() => undefined);
      const reason = explain(status, body);
      if (reason === 'Full') throw new SyncProblem('Full');
      if (reason === 'Busy' || status === 429 || status >= 500) {
        const seconds = Number(response.headers.get('Retry-After')) || 2 ** attempt;
        if (attempt === MAX_TRIES || seconds > MAX_WAIT) throw new SyncProblem('Busy');
        await wait(seconds);
      } else {
        if (status === 403) throw new SyncProblem('NoAccess');
        throw new Error(`${name} answered ${status} ${JSON.stringify(body)?.slice(0, 200)}`);
      }
    }
  };

/** For a later version of the app that stores things in a way that this one does not know. */
export const checkFormat = (names: string[]) => {
  if (names.some((name) => Number(/^format-(\d+)\.json$/.exec(name)?.[1]) > 1)) throw new SyncProblem('Outdated');
};
