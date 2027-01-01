export type Space = {
  id: string;
  name: string;
  position: number;
  deletedAt?: number;
  /** The columns of the board, in order. Left out until they are changed. */
  statuses?: string[];
};

/** A remark beside the text. It finds its place by the words it is about, so the text itself stays clean. */
export type Comment = {
  id: string;
  text: string;
  /** The words it is about, or empty for the whole page. */
  quote: string;
  /** What comes before the quote, to tell it from the same words elsewhere. */
  before: string;
  createdAt: number;
  isResolved?: boolean;
};

/** The encrypted text and comments of a page, and what is needed besides the password to read them. */
export type PageLock = { salt: string; iterations: number; iv: string; data: string; imageIds: string[] };

export type Page = {
  id: string;
  spaceId: string;
  /** Null for a page at the top level of its space. */
  parentId: string | null;
  /** Order among the pages with the same parent. */
  position: number;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  /** Set only on the page that was put in the trash. Its subpages are hidden with it. */
  deletedAt?: number;
  /** Counts changes to the title and content, which is how a save notices one made in another tab. */
  revision: number;
  /** Whether the source from before the conversion to markdown is kept in the originals store. */
  hasOriginal?: boolean;
  tags?: string[];
  /** Where the content came from, as an address or in words. */
  source?: string;
  isFavourite?: boolean;
  /** Whether new pages can start as a copy of this one. */
  isTemplate?: boolean;
  /** An emoji. */
  icon?: string;
  /** The name of a color, or the link to an image. */
  cover?: string;
  /** The column of the board that it is in. */
  status?: string;
  comments?: Comment[];
  /** Set on a page with a password. What is stored has no content or comments then. */
  lock?: PageLock;
};

/** What is known about a page besides its title and content. */
export type PageDetails = Pick<
  Page,
  'tags' | 'source' | 'isFavourite' | 'isTemplate' | 'icon' | 'cover' | 'status' | 'comments'
>;

export type Original = { pageId: string; content: string };

/** The text of a page as it was saved at `createdAt`, which identifies it among the versions of the page. */
export type PageVersion = {
  pageId: string;
  createdAt: number;
  /** When it was put aside, because the page was about to change. */
  takenAt: number;
  title: string;
  content: string;
};

/** An image is never changed once it is stored, so that it can be shared by pages and kept in memory. */
export type StoredImage = { id: string; name: string; type: string; data: Uint8Array; createdAt: number };

export type NewPage = {
  /** Set when other new pages refer to this one. */
  id?: string;
  /** The id of another page that is created at the same time. Leave it out to use the given location. */
  parentId?: string;
  title: string;
  content: string;
  originalContent?: string;
  tags?: string[];
  source?: string;
  icon?: string;
  cover?: string;
  status?: string;
  lock?: PageLock;
  /** Set for a page that existed before it was imported. */
  createdAt?: number;
};

/** Something short, that is not worth a page. It has a place on the canvas of its space. */
export type Note = {
  id: string;
  spaceId: string;
  /** A group that no longer exists counts as none. */
  groupId: string | null;
  content: string;
  /** The name of a color. */
  color?: string;
  isPinned?: boolean;
  x: number;
  y: number;
  width: number;
  /** The least height. A note grows with its text. */
  height?: number;
  /** When it was last moved, which puts it above the others. */
  raisedAt: number;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
};

/** A named area of the canvas. The notes in it move along with it. */
export type NoteGroup = {
  id: string;
  spaceId: string;
  name: string;
  color?: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Changes to some fields of a record. */
export type Patch<T extends { id: string }> = Pick<T, 'id'> & Partial<T>;

export type PageLocation = { spaceId: string; parentId: string | null };

/** The records an operation wrote or removed, to be applied to the state of every open tab. */
export type Change = {
  spaces?: Space[];
  pages?: Page[];
  notes?: Note[];
  noteGroups?: NoteGroup[];
  removedIds?: string[];
};

export type WorkspaceData = { spaces: Space[]; pages: Page[] };

export type NotesData = { notes: Note[]; noteGroups: NoteGroup[] };

/** The folder for automatic backups. */
export type BackupFolder = {
  /** Tells the files of this browser from those of others. */
  id: string;
  folder: FileSystemDirectoryHandle;
  /** When the last backup was written, or 0. */
  savedAt: number;
  /** The latest change that is in it. */
  change?: string;
  /** Whether other computers get the pages through this folder. */
  isSyncing?: boolean;
};

export type CloudServiceId = 'oneDrive' | 'googleDrive';

/** The cloud storage of the user that the pages are kept in. This browser has all of them too. */
export type Cloud = {
  /** Different for every time that it is connected. */
  id: string;
  service: CloudServiceId;
  accountId: string;
  /** The address the user signs in with. */
  accountName: string;
  accessToken: string;
  /** When the access token stops working. */
  expiresAt: number;
  /** Gives a new access token. Google has none for apps without a server. */
  refreshToken?: string;
  /** When everything was last the same here and there, or 0. */
  syncedAt: number;
  /** Whether the pages of this browser may be put together with those that are in the cloud. */
  isJoining?: boolean;
};

/** For every file in the cloud, its version there and the version of the record that it has. */
export type CloudFiles = Record<string, { version: string; tag: string }>;

export type BackupData = WorkspaceData &
  NotesData & { originals: Original[]; images: StoredImage[]; versions: PageVersion[] };
