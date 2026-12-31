import { Page } from '@type/workspace.types';

/** Pages and images refer to each other by id, so that renaming and moving does not break anything. */
export const pageLink = (id: string) => `#/page/${id}`;
export const imageLink = (id: string) => `#/image/${id}`;

const PAGE_LINK = /#\/page\/([\w-]+)/g;
const IMAGE_LINK = /#\/image\/([\w-]+)/g;

export const findPageIds = (markdown: string) => Array.from(markdown.matchAll(PAGE_LINK), ([, id]) => id);
export const findImageIds = (markdown: string) => Array.from(markdown.matchAll(IMAGE_LINK), ([, id]) => id);

/** Every image that a page or note needs, also while its text is locked. */
export const findImageIdsOf = ({
  content,
  cover = '',
  lock,
}: Pick<Page, 'content'> & Partial<Pick<Page, 'cover' | 'lock'>>) => [
  ...findImageIds(content),
  ...findImageIds(cover),
  ...(lock?.imageIds ?? []),
];

type Resolve = (id: string) => string | undefined;

/** Replaces the links to pages and images. A link stays as it is when its resolver returns nothing. */
export const replaceLinks = (markdown: string, { page, image }: { page?: Resolve; image?: Resolve }) =>
  markdown.replace(PAGE_LINK, (link, id) => page?.(id) ?? link).replace(IMAGE_LINK, (link, id) => image?.(id) ?? link);

/** Code, which is left alone, or the target of a markdown link or image. */
const CODE_OR_TARGET =
  /(^|\n)( {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n {0,3}\3[`~]*[ \t]*(?=\n|$)|$)|(`+)(?!`)[^\n]*?[^`\n]\4(?!`)|\]\((<[^<>\n]*>|(?:\\.|[^\s()\\]|\([^\s()]*\))+)/g;

/** Replaces the targets of markdown links and images, for example the file paths in an imported file. */
export const replaceTargets = (markdown: string, resolve: (target: string) => string | undefined) =>
  markdown.replace(CODE_OR_TARGET, (match, ...groups) => {
    const written: string | undefined = groups[4];
    if (written === undefined) return match;

    const target = written.replace(/^<|>$/g, '').replace(/\\([()\\])/g, '$1');
    const replacement = resolve(target);
    return replacement === undefined ? match : `](${replacement}`;
  });
