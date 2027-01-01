import { CloudFiles } from '@type/workspace.types';

import { checkFormat, createRequest, GetToken } from './cloudRequest';
import { SyncStorage, toListing } from './syncStorage';

// cspell:ignore approot odata

const GRAPH_URL = 'https://graph.microsoft.com/v1.0/me/drive';
/** The folder of this app, which OneDrive makes the first time. The user sees it as Apps/Marky. */
const FOLDER_URL = `${GRAPH_URL}/special/approot`;
const DOWNLOAD_URL = '@microsoft.graph.downloadUrl';
const FIELDS = 'id,name,cTag,eTag,lastModifiedDateTime';
/** From this many on, one list with the addresses of all files is less work than asking for each. */
const MANY_READS = 20;

type Item = {
  id: string;
  name: string;
  cTag?: string;
  eTag?: string;
  lastModifiedDateTime: string;
  [DOWNLOAD_URL]?: string;
};

const getVersion = ({ cTag, eTag }: Item) => cTag ?? eTag ?? '';

const explain = (status: number, body: unknown) =>
  status === 507 || (body as { error?: { code?: string } })?.error?.code === 'quotaLimitReached' ? 'Full' : undefined;

/**
 * The folder of this app in the OneDrive of the user. Every record has one file, which is written over. New files
 * instead, as in a folder, would fill the recycle bin with the old ones.
 *
 * Two devices can write the same file at once. The one that was first then finds a version that it does not know, and
 * puts its own change back in, as every device keeps all that it has changed.
 */
export const openOneDrive = (getToken: GetToken, files: CloudFiles): SyncStorage => {
  const request = createRequest('OneDrive', getToken, explain);
  let items = new Map<string, Item>();
  /** The addresses of all files, when many of them are read. They stop working after an hour. */
  let addresses: Promise<Map<string, Item>> | undefined;

  const readItems = async (fields: string) => {
    const found = new Map<string, Item>();
    let url: string | undefined = `${FOLDER_URL}/children?$select=${fields}&$top=1000`;
    while (url) {
      const response: Response = await request(url);
      // It is made when the first file is written.
      if (response.status === 404) break;
      const page: { value: Item[]; '@odata.nextLink'?: string } = await response.json();
      page.value.forEach((item) => found.set(item.name, item));
      url = page['@odata.nextLink'];
    }
    return found;
  };

  const getItem = (name: string) => {
    const item = items.get(name);
    if (!item) throw new Error(`Not in OneDrive: ${name}`);
    return item;
  };

  /** Microsoft stops giving addresses that work without a token during 2027, and then gives the file itself. */
  const download = async (item: Item, address?: string) => {
    const response = address ? await fetch(address).catch(() => undefined) : undefined;
    if (response?.ok) return response.blob();
    const direct = await request(`${GRAPH_URL}/items/${item.id}/content`);
    if (!direct.ok) throw new Error(`Not in OneDrive: ${item.name}`);
    return direct.blob();
  };

  return {
    atOnce: 6,
    list: async () => {
      items = await readItems(FIELDS);
      addresses = undefined;
      const names = [...items.keys()];
      checkFormat(names);

      Object.keys(files).forEach((name) => items.has(name) || delete files[name]);
      return toListing(names, (name) =>
        files[name]?.version === getVersion(items.get(name)!) ? files[name].tag : undefined
      );
    },
    expectReads: (amount) => {
      if (amount >= MANY_READS) addresses ??= readItems(`id,name,${DOWNLOAD_URL}`);
      // Who reads the files finds out. Without this, the browser would also complain about it.
      addresses?.catch(() => {});
    },
    read: async (name) => {
      const item = getItem(name);
      const known = (await addresses)?.get(name);
      if (known) return download(item, known[DOWNLOAD_URL]);
      const response = await request(`${GRAPH_URL}/items/${item.id}?$select=id,${DOWNLOAD_URL}`);
      return download(item, response.ok ? ((await response.json()) as Item)[DOWNLOAD_URL] : undefined);
    },
    getName: (id) => `${id}.json`,
    noteTag: (name, tag) => void (files[name] = { version: getVersion(getItem(name)), tag }),
    write: async (name, data, tag) => {
      const type = typeof data === 'string' ? 'text/plain' : 'application/octet-stream';
      const response = await request(`${FOLDER_URL}:/${encodeURIComponent(name)}:/content`, {
        method: 'PUT',
        headers: { 'Content-Type': type },
        body: data,
      });
      if (!response.ok) throw new Error(`OneDrive answered ${response.status}`);
      const item: Item = await response.json();
      items.set(name, item);
      if (tag) files[name] = { version: getVersion(item), tag };
    },
    remove: async (name) => {
      const item = items.get(name);
      if (item) await request(`${GRAPH_URL}/items/${item.id}`, { method: 'DELETE' });
      items.delete(name);
      delete files[name];
    },
    isOlder: async (name, age) => Date.parse(getItem(name).lastModifiedDateTime) < Date.now() - age,
  };
};
