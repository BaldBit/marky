import { dump, JSON_SCHEMA, load } from 'js-yaml';

import { NewPage, Page } from '@type/workspace.types';

import { getTitle } from './index';
import { normalizeTags } from './tags';

/** The block of details that many markdown apps read and write at the start of a file. */
const FRONT_MATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)(?:[ \t]*\r?\n)?/;

/** Puts the details of a page in front of its content. */
export const addFrontMatter = (page: Page, content: string) => {
  const details = dump(
    {
      title: getTitle(page),
      ...(page.tags?.length && { tags: page.tags }),
      ...(page.source && { source: page.source }),
      ...(page.icon && { icon: page.icon }),
      ...(page.status && { status: page.status }),
    },
    { lineWidth: -1 }
  );
  const [created, updated] = [page.createdAt, page.updatedAt].map((time) => new Date(time).toISOString());

  return `---\n${details}created: ${created}\nupdated: ${updated}\n---\n\n${content}`;
};

const toText = (value: unknown) => (['string', 'number'].includes(typeof value) ? String(value).trim() : '');

const isEmoji = (text: string) => text.length <= 16 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text);

const toTags = (value: unknown) =>
  normalizeTags(Array.isArray(value) ? value.map(toText) : toText(value).split(',').filter(Boolean));

type FileDetails = Pick<NewPage, 'tags' | 'source' | 'icon' | 'status' | 'createdAt'> & {
  title?: string;
  content: string;
  /** Whether there were details that a page has no place for. */
  hasMore: boolean;
};

/** Takes the details from the start of a markdown file. Leaves the content as it is when there are none to read. */
export const readFrontMatter = (text: string): FileDetails => {
  const match = FRONT_MATTER.exec(text);
  let details: unknown;
  try {
    // This schema leaves dates as text.
    details = match && load(match[1], { schema: JSON_SCHEMA });
  } catch {
    // The block is something else, such as text between two lines.
  }
  if (!match || typeof details !== 'object' || !details || Array.isArray(details)) {
    return { content: text, hasMore: false };
  }

  // "updated" is not kept, because the page changes here at the moment it is imported.
  const {
    title,
    tags,
    source,
    icon,
    status,
    created,
    date,
    updated: _updated,
    ...others
  } = details as Record<string, unknown>;
  const createdAt = Date.parse(toText(created ?? date));

  return {
    content: text.slice(match[0].length),
    title: toText(title) || undefined,
    tags: toTags(tags),
    source: toText(source) || undefined,
    // Other apps can have something longer here, such as the name of an icon.
    icon: isEmoji(toText(icon)) ? toText(icon) : undefined,
    status: toText(status) || undefined,
    createdAt: Number.isNaN(createdAt) ? undefined : createdAt,
    hasMore: Object.keys(others).length > 0 || (!!toText(icon) && !isEmoji(toText(icon))),
  };
};
