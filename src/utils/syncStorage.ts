/** A file with one version of a record. The tag names the version, and is not known before a file is read for some. */
export type SyncFile = { name: string; tag?: string };

export type Listing = {
  /** The files of every record, by its id. */
  records: Map<string, SyncFile[]>;
  /** The ids of the images. */
  images: Set<string>;
  /** The files with the settings of the user. */
  settings: SyncFile[];
};

/** A place that devices have in common. What is in it is the same everywhere: one file for every record and image. */
export type SyncStorage = {
  /** How many files to read or write at once. */
  atOnce: number;
  list: () => Promise<Listing>;
  /** Told how many files are about to be read, as some places have a faster way for many. */
  expectReads?: (amount: number) => void;
  read: (name: string) => Promise<Blob>;
  /** Told which version of a record a file turned out to have. */
  noteTag?: (name: string, tag: string) => void;
  /** Writes a version of a record or of the settings, under a name that `getName` gives. */
  getName: (id: string, tag: string) => string;
  write: (name: string, data: string | Blob, tag?: string) => Promise<void>;
  remove: (name: string) => Promise<void>;
  /** Whether a file has been there for longer than this. */
  isOlder: (name: string, age: number) => Promise<boolean>;
};

/** What the settings are called where records have their id. */
export const SETTINGS_ID = 'settings';
export const getImageName = (id: string) => `image-${id}.bin`;

/** What follows a question mark tells files with the same name apart, where there can be several. */
const RECORD_FILE = /^([\w-]+)(?:\.([0-9a-z]+))?\.json(?:\?.*)?$/;
const IMAGE_FILE = /^image-([\w-]+)\.bin$/;

/** Sorts files into what they are for. Anything else that is there is left alone. */
export const toListing = (names: string[], getTag?: (name: string) => string | undefined): Listing => {
  const listing: Listing = { records: new Map(), images: new Set(), settings: [] };
  names.forEach((name) => {
    const [, id, tag] = RECORD_FILE.exec(name) ?? [];
    const [, imageId] = IMAGE_FILE.exec(name) ?? [];
    if (imageId) listing.images.add(imageId);
    // A folder has the tag in the name, and other places have a single file for each record.
    if (!id || !!getTag === !!tag) return;
    const file = { name, tag: getTag ? getTag(name) : tag };
    if (id === SETTINGS_ID) listing.settings.push(file);
    else listing.records.set(id, [...(listing.records.get(id) ?? []), file]);
  });
  return listing;
};

const FOLDER = 'marky-sync';

/**
 * A folder on this computer, which an app like iCloud Drive brings to others. That app can deliver files in any order, and
 * makes its own copies of a file that changed in two places, so a file is never changed. A new version is a new file.
 */
export const openFolder = async (parent: FileSystemDirectoryHandle): Promise<SyncStorage> => {
  const folder = await parent.getDirectoryHandle(FOLDER, { create: true });
  const read = async (name: string) => (await folder.getFileHandle(name)).getFile();

  return {
    atOnce: 16,
    list: async () => {
      const names: string[] = [];
      for await (const name of folder.keys()) names.push(name);
      return toListing(names);
    },
    read,
    getName: (id, tag) => `${id}.${tag}.json`,
    write: async (name, data) => {
      const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
      try {
        await writable.write(data);
      } catch (error) {
        await writable.abort().catch(() => {});
        throw error;
      }
      await writable.close();
    },
    // Another computer may have deleted it already.
    remove: (name) =>
      folder.removeEntry(name).catch((error) => {
        if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
      }),
    isOlder: async (name, age) => {
      const file = await read(name).catch(() => undefined);
      return !!file && file.lastModified < Date.now() - age;
    },
  };
};
