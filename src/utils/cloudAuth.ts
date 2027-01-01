import { Cloud, CloudServiceId } from '@type/workspace.types';

import { getGoogleSignInUrl, finishGoogleSignIn } from './googleDriveAuth';
import { finishMicrosoftSignIn, getMicrosoftSignInUrl } from './oneDriveAuth';

const SIGN_IN_KEY = 'signIn';
const SILENT_KEY = 'silentSignIn';
/** So that it can never go back and forth between the app and the sign-in page. */
const SILENT_INTERVAL = 10 * 60 * 1000;

export type SignedIn = Pick<Cloud, 'accountId' | 'accountName' | 'accessToken' | 'refreshToken' | 'expiresAt'>;

export type SignInOptions = {
  accountName?: string;
  /** Lets the user pick an account, also when there is one that is signed in. */
  isOther?: boolean;
  /** Comes straight back, with an error when the user would have to do something. */
  isSilent?: boolean;
};

/** What belongs to one sign-in, and has to be the same when it comes back. */
export type SignInRequest = SignInOptions & { redirectUri: string; state: string; verifier: string };

const SERVICES = {
  oneDrive: { getUrl: getMicrosoftSignInUrl, finish: finishMicrosoftSignIn },
  googleDrive: { getUrl: getGoogleSignInUrl, finish: finishGoogleSignIn },
};

type Started = SignInRequest & { service: CloudServiceId; returnTo: string };

const createSecret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Leaves the app for the sign-in page, which comes back to where the user is now. Nothing may be unsaved. */
export const startSignIn = async (service: CloudServiceId, options: SignInOptions = {}) => {
  const started: Started = {
    ...options,
    service,
    redirectUri: window.location.origin + window.location.pathname,
    state: createSecret(),
    verifier: createSecret(),
    returnTo: window.location.hash || '#/',
  };
  const url = await SERVICES[service].getUrl(started);
  sessionStorage.setItem(SIGN_IN_KEY, JSON.stringify(started));
  if (options.isSilent) sessionStorage.setItem(SILENT_KEY, String(Date.now()));
  window.location.assign(url);
};

export const canSignInSilently = () => Date.now() - Number(sessionStorage.getItem(SILENT_KEY)) > SILENT_INTERVAL;

/** The user would have to do something, or did not want to. */
const DECLINED = [
  'access_denied',
  'login_required',
  'interaction_required',
  'consent_required',
  'account_selection_required',
];

export type SignInAnswer = { service: CloudServiceId; finish: () => Promise<SignedIn | null> };

/**
 * Takes the answer of a sign-in page out of the address, which holds secrets, and puts back where the user was. Returns
 * nothing when there is none, or when it does not belong to a sign-in that was started in this tab.
 */
const takeSignInAnswer = (): SignInAnswer | undefined => {
  const answer = new URLSearchParams(window.location.hash.slice(1));
  const state = answer.get('state');
  if (!state || !['code', 'access_token', 'error'].some((name) => answer.has(name))) return undefined;

  const started: Started | null = JSON.parse(sessionStorage.getItem(SIGN_IN_KEY) ?? 'null');
  sessionStorage.removeItem(SIGN_IN_KEY);
  const isOurs = started?.state === state;
  window.history.replaceState(null, '', window.location.pathname + (isOurs ? started.returnTo : '#/'));
  if (!isOurs) return undefined;

  return {
    service: started.service,
    finish: async () => {
      const error = answer.get('error');
      if (error && DECLINED.includes(error)) return null;
      if (error) throw new Error(answer.get('error_description') ?? error);
      return SERVICES[started.service].finish(answer, started);
    },
  };
};

/** Before anything is drawn, so that the page the user was on opens again. */
export const signInAnswer = takeSignInAnswer();
