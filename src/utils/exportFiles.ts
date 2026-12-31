import { strToU8, zipSync, Zippable } from 'fflate';

import { readImages } from '@db/index';
import { Page, Space, StoredImage } from '@type/workspace.types';

import { addFrontMatter } from './frontMatter';
import { getImageFileName } from './images';
import { getTitle } from './index';
import { findImageIdsOf, replaceLinks } from './links';
import { getChildren } from './pageTree';

export type Files = Record<string, string | Uint8Array>;

export const download = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  // Revoking straight away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/** Titles are free text, so replace what file systems reject or read as folders. */
const toFileName = (title: string) =>
  title
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/^\.+|[. ]+$/g, '')
    .slice(0, 100) || 'Untitled';

/** Returns a function that turns titles into file names, each different from the ones before. */
const uniqueNames = () => {
  const used = new Set<string>();

  return (title: string) => {
    const base = toFileName(title);
    let name = base;
    // Compared in lower case because macOS and Windows treat "A.md" and "a.md" as the same file.
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} (${i})`;
    used.add(name.toLowerCase());
    return name;
  };
};

/** Gives each page of a space a path. The subpages of "Page.md" are in the folder "Page". */
export const getPagePaths = (pages: Page[], spaceId: string, folder: string, extension = 'md') => {
  const children = getChildren(pages, spaceId);
  const paths = new Map<Page, string>();

  const visit = (parentId: string | null, path: string) => {
    const nameOf = uniqueNames();
    children.get(parentId)?.forEach((page) => {
      const name = path + nameOf(getTitle(page));
      paths.set(page, `${name}.${extension}`);
      visit(page.id, `${name}/`);
    });
  };
  visit(null, folder);

  return paths;
};

export const toRelativeUrl = (from: string, to: string) => {
  const fromFolders = from.split('/').slice(0, -1);
  const toParts = to.split('/');
  let shared = 0;
  while (shared < fromFolders.length && shared < toParts.length - 1 && fromFolders[shared] === toParts[shared])
    shared++;

  return [...fromFolders.slice(shared).map(() => '..'), ...toParts.slice(shared)]
    .map((part) => encodeURIComponent(part).replace(/[()]/g, (char) => (char === '(' ? '%28' : '%29')))
    .join('/');
};

/** Stands in for the text of a page with a password, which only leaves the app when that page itself is exported. */
const LOCKED_TEXT = '*This page is locked, so its text was left out.*';

/** Lays out pages and the images they show as files, with links between them that work outside the app. */
export const toFiles = (
  paths: Map<Page, string>,
  images: StoredImage[],
  render: (page: Page, content: string, path: string, cover: string) => string = addFrontMatter
): Files => {
  const pathOfPage = new Map(Array.from(paths, ([page, path]) => [page.id, path]));
  const pathOfImage = new Map(images.map((image) => [image.id, `images/${getImageFileName(image)}`]));
  const used = new Set(Array.from(paths.keys()).flatMap(findImageIdsOf));
  const files: Files = {};

  paths.forEach((path, page) => {
    const relativeTo = (target?: string) => target && toRelativeUrl(path, target);
    const resolve = {
      page: (id: string) => relativeTo(pathOfPage.get(id)),
      image: (id: string) => relativeTo(pathOfImage.get(id)),
    };
    const content = replaceLinks(page.lock ? LOCKED_TEXT : page.content, resolve);
    files[path] = render(page, content, path, replaceLinks(page.cover ?? '', resolve));
  });
  images.filter(({ id }) => used.has(id)).forEach((image) => (files[pathOfImage.get(image.id)!] = image.data));

  return files;
};

export const toSpaceFiles = (pages: Page[], spaceId: string, images: StoredImage[]) =>
  toFiles(getPagePaths(pages, spaceId, ''), images);

/** Lays out every space in a folder of its own. */
export const toWorkspaceFiles = (spaces: Space[], pages: Page[], images: StoredImage[], folder: string) => {
  const nameOf = uniqueNames();
  const paths = spaces
    .filter((space) => !space.deletedAt)
    .flatMap((space) => Array.from(getPagePaths(pages, space.id, `${folder}${nameOf(space.name)}/`)));

  return toFiles(new Map(paths), images);
};

export const zipFiles = (files: Files) =>
  zipSync(
    Object.fromEntries(
      Object.entries(files).map(([path, data]): [string, Zippable[string]] => [
        path,
        // Images are compressed already.
        typeof data === 'string' ? strToU8(data) : [data, { level: 0 }],
      ])
    )
  );

export const downloadZip = (files: Files, name: string) =>
  download(new Blob([zipFiles(files)], { type: 'application/zip' }), `${toFileName(name)}.zip`);

/** Exporting is also the way to rescue pages when the storage fails, so it goes on without the images. */
export const readImagesOf = async (pages: Page[]) => {
  try {
    return await readImages(pages.flatMap(findImageIdsOf));
  } catch (error) {
    console.error(error);
    return [];
  }
};

/** Downloads a page as a markdown file, or as a zip when it has images. */
export const exportPage = async ({ lock: _lock, ...page }: Page) => {
  const path = `${toFileName(getTitle(page))}.md`;
  const images = await readImagesOf([page]);

  if (images.length) downloadZip(toFiles(new Map([[page, path]]), images), getTitle(page));
  else download(new Blob([addFrontMatter(page, page.content)], { type: 'text/markdown' }), path);
};

export const exportSpace = async (space: Space, pages: Page[]) =>
  downloadZip(
    toSpaceFiles(pages, space.id, await readImagesOf(pages.filter((page) => page.spaceId === space.id))),
    space.name
  );
