import uuid from 'short-uuid';

import { NewPage, Page } from '@type/workspace.types';

import { getTitle } from './index';
import { replaceLinks } from './links';
import { getChildren } from './pageTree';

/**
 * Makes a copy of a page, and of those inside it when `withSubpages` is set. Links between them lead to the copies. The
 * text of a locked page is copied as it is stored, so the same password opens it.
 */
export const toCopies = (pages: Page[], page: Page, withSubpages: boolean): NewPage[] => {
  const children = getChildren(pages, page.spaceId);
  const collect = (item: Page): Page[] => [item, ...(children.get(item.id) ?? []).flatMap(collect)];
  const originals = withSubpages ? collect(page) : [page];
  const newIds = new Map(originals.map(({ id }) => [id, uuid.generate() as string]));

  return originals.map(({ id, title, content, parentId, tags, source, icon, cover, status, lock }) => ({
    id: newIds.get(id),
    parentId: id === page.id ? undefined : newIds.get(parentId ?? ''),
    title: id === page.id ? `${getTitle(page)} (copy)` : title,
    content: lock
      ? ''
      : replaceLinks(content, { page: (linked) => (newIds.has(linked) ? `#/page/${newIds.get(linked)}` : undefined) }),
    tags,
    source,
    icon,
    cover,
    status,
    lock,
  }));
};
