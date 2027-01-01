import { GOOGLE_CLIENT_ID } from '@constants/index';

import type { SignedIn, SignInRequest } from './cloudAuth';

const LOGIN_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
/** Only the files that this app made. */
const SCOPE = 'https://www.googleapis.com/auth/drive.file';

/**
 * Google gives access that can be renewed only to apps with a server of their own. Without one there is this way, which
 * Google still has but no longer recommends, or a window of theirs that needs their script and a click every hour. The
 * access lasts an hour, covers nothing but the files of this app, and leaves the address before anything else happens.
 */
export const getGoogleSignInUrl = (request: SignInRequest) => {
  const { redirectUri, state, accountName, isOther, isSilent } = request;
  const prompt = isSilent ? 'none' : isOther ? 'select_account' : undefined;
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    response_type: 'token',
    redirect_uri: redirectUri,
    scope: SCOPE,
    state,
    ...(accountName && { login_hint: accountName }),
    ...(prompt && { prompt }),
  });
  return `${LOGIN_URL}?${params}`;
};

export const finishGoogleSignIn = async (answer: URLSearchParams): Promise<SignedIn> => {
  const accessToken = answer.get('access_token') ?? '';
  // The user can leave it out.
  if (!answer.get('scope')?.split(' ').includes(SCOPE)) throw new Error('Google Drive was not allowed');

  const response = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId)', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error(`Google Drive answered ${response.status}`);
  const { user } = await response.json();
  if (typeof user?.permissionId !== 'string') throw new Error('No account');
  return {
    accessToken,
    expiresAt: Date.now() + Number(answer.get('expires_in')) * 1000,
    accountId: user.permissionId,
    accountName: user.emailAddress ?? 'your Google account',
  };
};
