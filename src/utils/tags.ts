import { Page } from '@type/workspace.types';

/** Tags are lower case, so that "Draft" and "draft" are one tag. */
export const normalizeTags = (tags: string[]) => [
  ...new Set(
    tags
      .map((tag) =>
        tag
          .trim()
          .replace(/^#+\s*/, '')
          .replace(/\s+/g, ' ')
          .toLowerCase()
      )
      .filter(Boolean)
  ),
];

/** Lists the tags in use, the most used first. */
export const getTags = (pages: Page[]) => {
  const counts = new Map<string, number>();
  pages.forEach((page) => page.tags?.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)));

  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([tag]) => tag);
};
