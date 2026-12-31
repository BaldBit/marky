import { Page, Space } from '@type/workspace.types';

import { getTitle } from './index';
import { pageLink } from './links';
import { getChildren, getDescendants, getLivePages } from './pageTree';
import { normalizeTags } from './tags';

/** The language of the code block that a page list is written as. */
export const PAGE_LIST_LANGUAGE = 'pages';

const DAY = 24 * 60 * 60 * 1000;

export type ListPlace = 'this page' | 'this space' | 'all spaces';
export type ListOrder = 'sidebar' | 'title' | 'changed';

/** Which pages are in a list. What is left out does not matter. */
export type ListRule = {
  inside: ListPlace;
  tags: string[];
  status?: string;
  /** Changed in this many days. */
  days?: number;
  order: ListOrder;
};

const PLACES: ListPlace[] = ['this page', 'this space', 'all spaces'];
const ORDERS: ListOrder[] = ['sidebar', 'title', 'changed'];

export const parseRule = (code: string): ListRule => {
  const values = new Map(
    code.split('\n').map((line) => {
      const [, name = '', value = ''] = /^\s*([\w ]+?)\s*:\s*(.*?)\s*$/.exec(line) ?? [];
      return [name.toLowerCase(), value];
    })
  );
  const days = parseInt(values.get('changed in days') ?? '', 10);

  return {
    inside: PLACES.find((place) => place === values.get('inside')?.toLowerCase()) ?? 'this space',
    tags: normalizeTags((values.get('tags') ?? '').split(',')),
    status: values.get('status') || undefined,
    days: days > 0 ? days : undefined,
    order: ORDERS.find((order) => order === values.get('order')?.toLowerCase()) ?? 'sidebar',
  };
};

export const writeRule = ({ inside, tags, status, days, order }: ListRule) =>
  [
    `inside: ${inside}`,
    ...(tags.length ? [`tags: ${tags.join(', ')}`] : []),
    ...(status ? [`status: ${status}`] : []),
    ...(days ? [`changed in days: ${days}`] : []),
    `order: ${order}`,
  ].join('\n');

/** Says in words what a list has. */
export const describeRule = ({ inside, tags, status, days }: ListRule) =>
  [
    'Pages',
    ...(tags.length ? [`tagged ${tags.join(' and ')}`] : []),
    ...(status ? [`with the status ${status}`] : []),
    ...(days ? [`changed in the last ${days === 1 ? 'day' : `${days} days`}`] : []),
    { 'this page': 'inside this one', 'this space': 'in this space', 'all spaces': 'in all spaces' }[inside],
  ].join(' ');

type Data<T extends Page> = { spaces: Space[]; pages: T[] };
/** `depth` is how deep it is inside the page that has the list, when everything in between is listed too. */
export type ListedPage<T extends Page> = { page: T; depth: number };

export const listPages = <T extends Page>(
  rule: ListRule,
  from: Pick<Page, 'id' | 'spaceId'>,
  data: Data<T>,
  now = Date.now()
): ListedPage<T>[] => {
  const { inside, tags, status, days, order } = rule;
  const live = getLivePages(data);
  const descendants = inside === 'this page' ? new Set(getDescendants(live, from.id)) : undefined;
  const found = new Set(
    live.filter(
      (page) =>
        page.id !== from.id &&
        !page.isTemplate &&
        (descendants?.has(page) ?? (inside === 'all spaces' || page.spaceId === from.spaceId)) &&
        tags.every((tag) => page.tags?.includes(tag)) &&
        (!status || page.status === status) &&
        (!days || page.updatedAt > now - days * DAY)
    )
  );

  if (order === 'title') {
    return [...found].sort((a, b) => getTitle(a).localeCompare(getTitle(b))).map((page) => ({ page, depth: 0 }));
  }
  if (order === 'changed') {
    return [...found].sort((a, b) => b.updatedAt - a.updatedAt).map((page) => ({ page, depth: 0 }));
  }

  const isWhole = inside === 'this page' && !tags.length && !status && !days;
  const walk = (children: Map<string | null, T[]>, parentId: string | null, depth: number): ListedPage<T>[] =>
    (children.get(parentId) ?? []).flatMap((page) => [
      ...(found.has(page) ? [{ page, depth: isWhole ? depth : 0 }] : []),
      ...walk(children, page.id, depth + 1),
    ]);
  const spaces = data.spaces.filter(
    (space) => !space.deletedAt && (inside === 'all spaces' || space.id === from.spaceId)
  );
  return [...spaces]
    .sort((a, b) => a.position - b.position)
    .flatMap((space) => walk(getChildren(live, space.id), inside === 'this page' ? from.id : null, 0));
};

const LIST_BLOCK = new RegExp(`(^|\\n)(\`{3,})${PAGE_LIST_LANGUAGE}[ \\t]*\\n([\\s\\S]*?)\\n?\\2(?=\\n|$)`, 'g');

/** Writes the lists in a page out as links, for where they cannot keep themselves up to date. */
export const writeOutLists = <T extends Page>(markdown: string, from: Pick<Page, 'id' | 'spaceId'>, data: Data<T>) =>
  markdown.replace(LIST_BLOCK, (_, start: string, _fence, code: string) => {
    const links = listPages(parseRule(code), from, data).map(({ page, depth }) => {
      const title = getTitle(page).replace(/[\\[\]*_`<>]/g, '\\$&');
      return `${'  '.repeat(depth)}* [${page.icon ? `${page.icon} ` : ''}${title}](${pageLink(page.id)})`;
    });
    return `${start}${links.join('\n') || '*No pages*'}`;
  });

/** Does it for whole pages, before they are exported. */
export const writeOutPages = <T extends Page>(data: Data<T>): T[] =>
  data.pages.map((page) => ({ ...page, content: writeOutLists(page.content, page, data) }));
