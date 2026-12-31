export type Space = {
  id: string;
  name: string;
  position: number;
  deletedAt?: number;
};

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
};

/** What is known about a page besides its title and content. */
export type PageDetails = Pick<Page, 'tags' | 'source' | 'isFavourite' | 'isTemplate'>;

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
  /** Set for a page that existed before it was imported. */
  createdAt?: number;
};

export type PageLocation = { spaceId: string; parentId: string | null };

/** The records an operation wrote or removed, to be applied to the state of every open tab. */
export type Change = { spaces?: Space[]; pages?: Page[]; removedIds?: string[] };

export type WorkspaceData = { spaces: Space[]; pages: Page[] };

export type BackupData = WorkspaceData & { originals: Original[]; images: StoredImage[]; versions: PageVersion[] };
