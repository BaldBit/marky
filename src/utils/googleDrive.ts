import { CloudFiles } from '@type/workspace.types';

import { checkFormat, createRequest, GetToken } from './cloudRequest';
import { SyncStorage, toListing } from './syncStorage';

const FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'Marky';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const FIELDS = 'id,name,mimeType,md5Checksum,modifiedTime,createdTime';
/** Google takes larger files only in two steps. */
const MAX_SIZE_AT_ONCE = 5 * 1024 * 1024;

type Item = {
  id: string;
  name: string;
  mimeType: string;
  md5Checksum?: string;
  modifiedTime: string;
  createdTime: string;
};

const getVersion = ({ md5Checksum, modifiedTime }: Item) => md5Checksum ?? modifiedTime;

const explain = (_status: number, body: unknown) => {
  const reason = (body as { error?: { errors?: { reason?: string }[] } })?.error?.errors?.[0]?.reason ?? '';
  if (reason === 'storageQuotaExceeded') return 'Full';
  return /rateLimitExceeded|dailyLimitExceeded/i.test(reason) ? 'Busy' : undefined;
};

/**
 * The files of this app in the Google Drive of the user, in a folder that the user can see, move or rename. Every record
 * has one file, which is written over.
 *
 * Google allows several files with the same name, which happens when two devices add a record at once. They count as
 * versions of it, and are put together in the oldest one. Two devices that write the same file at once are not a
 * problem either, as every device puts back what it has changed.
 */
export const openGoogleDrive = (getToken: GetToken, files: CloudFiles): SyncStorage => {
  const request = createRequest('Google Drive', getToken, explain);
  let items = new Map<string, Item>();
  let folderId: Promise<string> | undefined;

  const getItem = (name: string) => {
    const item = items.get(name);
    if (!item) throw new Error(`Not in Google Drive: ${name}`);
    return item;
  };

  const check = (response: Response) => {
    if (!response.ok) throw new Error(`Google Drive answered ${response.status}`);
    return response;
  };

  const createFolder = async () => {
    const response = await request(`${FILES_URL}?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: FOLDER, mimeType: FOLDER_TYPE }),
    });
    return ((await check(response).json()) as Item).id;
  };

  const create = async (name: string, data: Blob) => {
    folderId ??= createFolder();
    // The next file tries again.
    folderId.catch(() => (folderId = undefined));
    const metadata = JSON.stringify({ name, parents: [await folderId] });

    if (data.size > MAX_SIZE_AT_ONCE) {
      const started = await request(`${UPLOAD_URL}?uploadType=resumable&fields=${FIELDS}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: metadata,
      });
      const address = check(started).headers.get('Location');
      if (!address) throw new Error('Google Drive gave no address to send a file to');
      return request(address, { method: 'PUT', body: data });
    }

    const boundary = `marky-${crypto.randomUUID()}`;
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
      `--${boundary}\r\nContent-Type: ${data.type}\r\n\r\n`,
      data,
      `\r\n--${boundary}--`,
    ]);
    return request(`${UPLOAD_URL}?uploadType=multipart&fields=${FIELDS}`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
  };

  return {
    atOnce: 6,
    list: async () => {
      const found: Item[] = [];
      let pageToken: string | undefined;
      do {
        const query = new URLSearchParams({
          q: 'trashed = false',
          fields: `nextPageToken,files(${FIELDS})`,
          pageSize: '1000',
          ...(pageToken && { pageToken }),
        });
        const page: { files: Item[]; nextPageToken?: string } = await check(
          await request(`${FILES_URL}?${query}`)
        ).json();
        found.push(...page.files);
        pageToken = page.nextPageToken;
      } while (pageToken);

      // Every device has to take the same one of several with the same name.
      found.sort((a, b) => a.createdTime.localeCompare(b.createdTime) || a.id.localeCompare(b.id));
      const folder = found.find(({ mimeType }) => mimeType === FOLDER_TYPE);
      folderId = folder && Promise.resolve(folder.id);
      items = new Map();
      found.forEach((item) => {
        if (item.mimeType === FOLDER_TYPE) return;
        items.set(items.has(item.name) ? `${item.name}?${item.id}` : item.name, item);
      });

      const names = [...items.keys()];
      checkFormat(names);
      Object.keys(files).forEach((name) => items.has(name) || delete files[name]);
      return toListing(names, (name) =>
        files[name]?.version === getVersion(items.get(name)!) ? files[name].tag : undefined
      );
    },
    read: async (name) => check(await request(`${FILES_URL}/${getItem(name).id}?alt=media`)).blob(),
    getName: (id) => `${id}.json`,
    noteTag: (name, tag) => void (files[name] = { version: getVersion(getItem(name)), tag }),
    write: async (name, data, tag) => {
      const blob = new Blob([data], {
        type: typeof data === 'string' ? 'application/json' : 'application/octet-stream',
      });
      const old = items.get(name);
      let response =
        old &&
        (await request(`${UPLOAD_URL}/${old.id}?uploadType=media&fields=${FIELDS}`, {
          method: 'PATCH',
          headers: { 'Content-Type': blob.type },
          body: blob,
        }));
      // It can have been deleted for good in the meantime.
      if (!response || response.status === 404) response = await create(name, blob);
      const item: Item = await check(response).json();
      items.set(name, item);
      if (tag) files[name] = { version: getVersion(item), tag };
    },
    // Into the bin of Google Drive, where the user can still find it for a while.
    remove: async (name) => {
      const item = items.get(name);
      if (item) {
        const response = await request(`${FILES_URL}/${item.id}?fields=id`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trashed: true }),
        });
        if (response.status !== 404) check(response);
      }
      items.delete(name);
      delete files[name];
    },
    isOlder: async (name, age) => Date.parse(getItem(name).modifiedTime) < Date.now() - age,
  };
};
