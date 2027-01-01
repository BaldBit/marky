import { ONEDRIVE_CLIENT_ID } from '@constants/index';

import type { SignedIn, SignInRequest } from './cloudAuth';
import { SyncProblem } from './syncProblem';

// cspell:ignore oauth oid

/** Personal Microsoft accounts. Only those have a folder that an app can use without seeing anything else. */
const LOGIN_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0';
/** Its own folder and nothing else, who the user is, and staying signed in. */
const SCOPE = 'openid profile offline_access Files.ReadWrite.AppFolder';

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const getMicrosoftSignInUrl = async (request: SignInRequest) => {
  const { redirectUri, state, verifier, accountName, isOther, isSilent } = request;
  const challenge = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const prompt = isSilent ? 'none' : isOther ? 'select_account' : undefined;
  const params = new URLSearchParams({
    client_id: ONEDRIVE_CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri,
    // In the part of the address that is not sent to the server of this app.
    response_mode: 'fragment',
    scope: SCOPE,
    state,
    code_challenge: toBase64Url(challenge),
    code_challenge_method: 'S256',
    ...(accountName && { login_hint: accountName }),
    ...(prompt && { prompt }),
  });
  return `${LOGIN_URL}/authorize?${params}`;
};

/** Gets tokens, or throws what is in the way. */
const requestTokens = async (values: Record<string, string>) => {
  let response: Response;
  try {
    response = await fetch(`${LOGIN_URL}/token`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: ONEDRIVE_CLIENT_ID, scope: SCOPE, ...values }),
    });
  } catch {
    throw new SyncProblem('Offline');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.warn('Microsoft did not give access', body.error, body.error_description);
    throw new SyncProblem(response.status >= 500 || response.status === 429 ? 'Busy' : 'SignIn');
  }
  const tokens = {
    accessToken: body.access_token as string,
    refreshToken: (body.refresh_token ?? values.refresh_token) as string,
    expiresAt: Date.now() + Number(body.expires_in) * 1000,
  };
  return { tokens, idToken: body.id_token as string | undefined };
};

export const renewTokens = async (refreshToken: string) =>
  (await requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken })).tokens;

/** Who signed in. It comes straight from Microsoft, so there is no need to check its signature. */
const readIdToken = (idToken = '') => {
  const [, data = ''] = idToken.split('.');
  const bytes = Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
  const { oid, sub, preferred_username: name } = JSON.parse(new TextDecoder().decode(bytes));
  const accountId = oid ?? sub;
  if (typeof accountId !== 'string') throw new Error('No account');
  return { accountId, accountName: typeof name === 'string' ? name : 'your Microsoft account' };
};

export const finishMicrosoftSignIn = async (
  answer: URLSearchParams,
  { redirectUri, verifier }: SignInRequest
): Promise<SignedIn> => {
  const { tokens, idToken } = await requestTokens({
    grant_type: 'authorization_code',
    code: answer.get('code') ?? '',
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });
  return { ...tokens, ...readIdToken(idToken) };
};
