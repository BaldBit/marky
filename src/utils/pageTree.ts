import { Page, Space, WorkspaceData } from '@type/workspace.types';

import { getTitle } from './index';

const byPosition = (a: Page | Space, b: Page | Space) => a.position - b.position || (a.id < b.id ? -1 : 1);

export const sortByPosition = <T extends Page | Space>(items: T[]) => [...items].sort(byPosition);

export const liveSpaces = (spaces: Space[]) => sortByPosition(spaces.filter((space) => !space.deletedAt));

/** The page's parents, outermost first. Stops at a missing parent, and at a repeated one if the data is damaged. */
export const getAncestors = <T extends Page>(pages: T[], page: T): T[] => {
  const byId = new Map(pages.map((item) => [item.id, item]));
  const ancestors: T[] = [];
  let parent = page.parentId ? byId.get(page.parentId) : undefined;

  while (parent && parent !== page && !ancestors.includes(parent)) {
    ancestors.unshift(parent);
    parent = parent.parentId ? byId.get(parent.parentId) : undefined;
  }

  return ancestors;
};

/** A page is live when neither it, a parent, nor its space is in the trash. */
export const isLive = <T extends Page>({ spaces, pages }: { spaces: Space[]; pages: T[] }, page: T) =>
  spaces.some((space) => space.id === page.spaceId && !space.deletedAt) &&
  [page, ...getAncestors(pages, page)].every((item) => !item.deletedAt);

/** All live pages. Checking them together is much faster than one by one. */
export const getLivePages = <T extends Page>({ spaces, pages }: { spaces: Space[]; pages: T[] }): T[] => {
  const spaceIds = new Set(spaces.filter((space) => !space.deletedAt).map((space) => space.id));
  const byId = new Map(pages.map((page) => [page.id, page]));

  return pages.filter((page) => {
    const seen = new Set<T>();
    for (let item: T | undefined = page; item && !seen.has(item); item = byId.get(item.parentId ?? '')) {
      if (item.deletedAt) return false;
      seen.add(item);
    }
    return spaceIds.has(page.spaceId);
  });
};

/** Says where a page is: its space and the pages above it. */
export const getPath = ({ spaces, pages }: WorkspaceData, page: Page) =>
  [
    spaces.find((space) => space.id === page.spaceId)?.name ?? '',
    ...getAncestors(pages, page).map((ancestor) => getTitle(ancestor)),
  ].join(' / ');

export const getDescendants = <T extends Page>(pages: T[], pageId: string): T[] => {
  const found = new Set<T>();
  const visit = (parentId: string) =>
    pages.forEach((page) => {
      if (page.parentId !== parentId || page.id === pageId || found.has(page)) return;
      found.add(page);
      visit(page.id);
    });
  visit(pageId);

  return [...found];
};

/** Groups the pages of a space by parent, in order and without the trash. Top level pages are under null. */
export const getChildren = <T extends Page>(pages: T[], spaceId: string) => {
  const inSpace = pages.filter((page) => page.spaceId === spaceId);
  const ids = new Set(inSpace.map((page) => page.id));
  const children = new Map<string | null, T[]>();

  sortByPosition(inSpace.filter((page) => !page.deletedAt)).forEach((page) => {
    // A page whose parent is gone moves to the top level instead of becoming unreachable.
    const parentId = page.parentId && ids.has(page.parentId) ? page.parentId : null;
    children.set(parentId, [...(children.get(parentId) ?? []), page]);
  });

  return children;
};

/** The picked pages in the order of the sidebar, without those that are inside another one, as they go along with it. */
export const getTopmost = <T extends Page>(pages: T[], spaceId: string, ids: string[]): T[] => {
  const children = getChildren(pages, spaceId);
  const visit = (parentId: string | null): T[] =>
    (children.get(parentId) ?? []).flatMap((page) => (ids.includes(page.id) ? [page] : visit(page.id)));
  return visit(null);
};

export const countLivePages = (data: WorkspaceData, spaceId: string) =>
  getLivePages(data).filter((page) => page.spaceId === spaceId).length;

const MAX_LINK_TARGETS = 8;

/** The pages that a link can go to, for what is typed of their title. */
export const findLinkTargets = <T extends Page>(
  data: { spaces: Space[]; pages: T[] },
  query: string,
  { spaceId, pageId }: { spaceId: string; pageId?: string }
): T[] => {
  const search = query.trim().toLowerCase();
  const getRank = (page: T) =>
    // Titles that start with the query come first, and then the pages of this space.
    2 * Number(getTitle(page).toLowerCase().startsWith(search)) + Number(page.spaceId === spaceId);

  return getLivePages(data)
    .filter((page) => page.id !== pageId && getTitle(page).toLowerCase().includes(search))
    .sort((a, b) => getRank(b) - getRank(a) || getTitle(a).localeCompare(getTitle(b)))
    .slice(0, MAX_LINK_TARGETS);
};
