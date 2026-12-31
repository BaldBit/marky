import { Comment, PageLock } from '@type/workspace.types';

/** Slows down guessing. This is what OWASP advises for PBKDF2 with SHA-256. */
const ITERATIONS = 600_000;

export type LockedContent = { content: string; comments?: Comment[] };

const toBase64 = (data: Uint8Array) => {
  let text = '';
  // In parts, because a function only takes so many arguments.
  for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
  return btoa(text);
};

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/** The key for a page while it is open, with what is needed to make the same key from the password again. */
export type LockKey = Pick<PageLock, 'salt' | 'iterations'> & { key: CryptoKey };

const deriveKey = async (password: string, salt: string, iterations: number): Promise<LockKey> => {
  const material = await crypto.subtle.importKey(
    'raw',
    // The same password can be typed as different characters on different devices.
    new TextEncoder().encode(password.normalize('NFKC')),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return { key, salt, iterations };
};

export const createLockKey = (password: string) =>
  deriveKey(password, toBase64(crypto.getRandomValues(new Uint8Array(16))), ITERATIONS);

/** Encrypts what a page holds. The ids of its images stay readable, so that they are not cleaned up. */
export const seal = async (
  { content, comments }: LockedContent,
  { key, salt, iterations }: LockKey,
  imageIds: string[]
): Promise<PageLock> => {
  // Never used twice with the same key.
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify({ content, comments }))
  );
  return { salt, iterations, iv: toBase64(iv), data: toBase64(new Uint8Array(data)), imageIds };
};

/** Decrypts a page. Fails when the password is wrong. */
export const unseal = async (lock: PageLock, password: string): Promise<LockedContent & { key: LockKey }> => {
  const key = await deriveKey(password, lock.salt, lock.iterations);
  let data: ArrayBuffer;
  try {
    data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(lock.iv) }, key.key, fromBase64(lock.data));
  } catch {
    throw new Error('This password is not right');
  }
  return { ...(JSON.parse(new TextDecoder().decode(data)) as LockedContent), key };
};
