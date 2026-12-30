import { unzipSync } from 'fflate';
import uuid from 'short-uuid';

import { NewPage, StoredImage } from '@type/workspace.types';

import { isBackup } from './backup';
import { readFrontMatter } from './frontMatter';
import { elementToMarkdown, htmlToMarkdown, parseHtml } from './htmlToMarkdown';
import { decodeDataUrl, getImageType, newImage } from './images';
import { getFileNameAndExtension } from './index';
import { imageLink, pageLink, replaceTargets } from './links';

const HTML_EXTENSIONS = ['html', 'htm'];
const PAGE_EXTENSIONS = [...HTML_EXTENSIONS, 'md', 'markdown', 'txt'];

export const IMPORT_EXTENSIONS = [...PAGE_EXTENSIONS, 'zip'];

/** A file with its path inside the imported folder or zip. */
export type ImportFile = { path: string; read: () => Promise<Uint8Array> };

export type ImportedPage = NewPage & { id: string };

export type ImportResult = { pages: ImportedPage[]; images: StoredImage[]; skipped: string[] };

const getExtension = (path: string) => getFileNameAndExtension(getBaseName(path)).extension;
const getFolder = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const getBaseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const withoutExtension = (path: string) => path.replace(/\.[^./]*$/, '');

/** Text files hold either HTML source or plain text, and converting plain text would join its lines. */
const isHtml = (extension: string, content: string) =>
  HTML_EXTENSIONS.includes(extension) || (extension === 'txt' && /<\/[a-z][a-z0-9]*\s*>/i.test(content));

export const createPageFrom = (title: string, originalContent: string, extension: string): NewPage =>
  isHtml(extension, originalContent)
    ? { title, content: htmlToMarkdown(originalContent), originalContent }
    : { title, content: originalContent };

/** Reads text as UTF-8, unless it is HTML that names another encoding, as files saved by Word do. */
const decode = (data: Uint8Array) => {
  const start = new TextDecoder('latin1').decode(data.subarray(0, 1024));
  const charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(start)?.[1];

  try {
    return new TextDecoder(charset).decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
};

const isSystemFile = (path: string) => path.split('/').some((part) => part.startsWith('.') || part === '__MACOSX');

/** Replaces the zips in a list of files with what is in them. */
const expandZips = async (files: ImportFile[]): Promise<ImportFile[]> => {
  const expanded = await Promise.all(
    files.map(async (file) => {
      if (getExtension(file.path) !== 'zip') return [file];

      let entries: Record<string, Uint8Array>;
      try {
        entries = unzipSync(await file.read());
      } catch {
        throw new Error(`${file.path} is not a zip that can be opened`);
      }
      if (isBackup(Object.keys(entries))) throw new Error(`${file.path} is a backup. Use Restore to open it`);

      // Next to other files, the zip becomes a folder of its own.
      const folder = files.length > 1 ? `${withoutExtension(file.path)}/` : '';
      return Object.entries(entries)
        .filter(([path]) => !path.endsWith('/'))
        .map(([path, data]) => ({ path: folder + path.replace(/\\/g, '/'), read: async () => data }));
    })
  );

  return expanded.flat();
};

/** Resolves a link in a file to the path of another imported file, or undefined when it leads elsewhere. */
const resolvePath = (from: string, target: string) => {
  if (/^([a-z][a-z\d+.-]*:|#|\/\/)/i.test(target)) return undefined;

  let path = target.replace(/[?#].*$/, '');
  try {
    path = decodeURIComponent(path);
  } catch {
    // It has a percent sign that is not an escape.
  }
  if (!path) return undefined;

  const parts = path.startsWith('/') ? [] : getFolder(from).split('/').filter(Boolean);
  path.split('/').forEach((part) => {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  });

  return parts.join('/');
};

const comparePaths = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

type Source = { path: string; text: string; html?: Document };

/** Pages of a Confluence space export have these. Its index has them too, but only lists the pages. */
const isConfluencePage = ({ path, html }: Source) =>
  !!html?.querySelector('#title-text') && !!html.querySelector('#main-content') && getBaseName(path) !== 'index.html';

/** The address of a web page that was saved to a file, as written by the page itself or by the browser. */
const getSource = (html: Document, text: string) =>
  [
    html.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    /<!-- saved from url=\(\d+\)(\S+) -->/.exec(text.slice(0, 2048))?.[1],
  ].find((url) => url && /^https?:/i.test(url)) ?? undefined;

/** Finds the title, content and parent of a page exported by Confluence. */
const readConfluencePage = (html: Document, path: string) => {
  const breadcrumbs = Array.from(html.querySelectorAll('#breadcrumbs a'));
  const spaceName = breadcrumbs[0]?.textContent?.trim();
  const title = html.querySelector('#title-text')?.textContent?.trim() ?? '';
  const prefix = `${spaceName} : `;

  return {
    title: title.startsWith(prefix) ? title.slice(prefix.length).trim() : title.replace(/^.*? : /, ''),
    content: html.querySelector<HTMLElement>('#main-content')!,
    parentPath: resolvePath(path, breadcrumbs[breadcrumbs.length - 1]?.getAttribute('href') ?? ''),
  };
};

/**
 * Turns files into pages, keeping the folders, the images, and the links between them.
 * A folder becomes a page with the files in it as subpages. Its content comes from the file with the same name next to
 * it, or from an index or readme file inside it.
 */
export const importFiles = async (input: ImportFile[]): Promise<ImportResult> => {
  const files = (await expandZips(input)).filter((file) => !isSystemFile(file.path));
  const sources: Source[] = await Promise.all(
    files
      .filter((file) => PAGE_EXTENSIONS.includes(getExtension(file.path)))
      .sort((a, b) => comparePaths(a.path, b.path))
      .map(async ({ path, read }) => {
        const text = decode(await read());
        return { path, text, html: isHtml(getExtension(path), text) ? parseHtml(text) : undefined };
      })
  );

  const confluenceFolders = new Set(sources.filter(isConfluencePage).map(({ path }) => getFolder(path)));
  const isConfluence = (path: string) => confluenceFolders.has(getFolder(path));
  // The index of a Confluence export lists its pages in the order they had.
  const listed = sources
    .filter(({ path }) => isConfluence(path) && getBaseName(path) === 'index.html')
    .flatMap(({ path, html }) =>
      Array.from(html?.querySelectorAll('a[href]') ?? [], (link) => resolvePath(path, link.getAttribute('href') ?? ''))
    );
  const getRank = (path: string) => (listed.includes(path) ? listed.indexOf(path) : listed.length);
  const documents = sources
    .filter((source) => !isConfluence(source.path) || isConfluencePage(source))
    .sort((a, b) => getRank(a.path) - getRank(b.path));

  const ids = new Map(documents.map(({ path }) => [path, uuid.generate() as string]));
  const pages: ImportedPage[] = [];
  const folderPages = new Map<string, string>();

  /** The file with the content of a folder's page. */
  const findFolderFile = (folder: string) =>
    documents.find(({ path }) => withoutExtension(path) === folder)?.path ??
    documents.find(({ path }) => getFolder(path) === folder && /^(index|readme)\.\w+$/i.test(getBaseName(path)))?.path;

  const getFolderPage = (folder: string): string | undefined => {
    // A Confluence export is one flat folder, and its pages say what their parents are.
    if (!folder || confluenceFolders.has(folder)) return undefined;

    const known = folderPages.get(folder) ?? ids.get(findFolderFile(folder) ?? '');
    if (known) return known;

    const page = {
      id: uuid.generate(),
      parentId: getFolderPage(getFolder(folder)),
      title: getBaseName(folder),
      content: '',
    };
    folderPages.set(folder, page.id);
    pages.push(page);
    return page.id;
  };

  const images = new Map<string, StoredImage>();
  const imageFiles = new Map(files.filter(({ path }) => getImageType(path)).map((file) => [file.path, file]));

  const loadImage = async (path: string) => {
    const file = imageFiles.get(path);
    if (file && !images.has(path)) {
      images.set(path, newImage(getBaseName(path), getImageType(path)!, await file.read()));
    }
  };

  const resolveTarget = (from: string, target: string) => {
    const known = images.get(target);
    if (known) return imageLink(known.id);
    if (/^data:image\//i.test(target)) {
      const image = decodeDataUrl(target);
      if (!image) return undefined;
      images.set(target, image);
      return imageLink(image.id);
    }

    const path = resolvePath(from, target);
    if (path === undefined) return undefined;
    const image = images.get(path);
    if (image) return imageLink(image.id);

    const id =
      ids.get(path) ??
      PAGE_EXTENSIONS.map((extension) => ids.get(`${path}.${extension}`)).find(Boolean) ??
      folderPages.get(path) ??
      ids.get(findFolderFile(path) ?? '');
    return id && pageLink(id);
  };

  // First the folders, so that links to them can be resolved.
  documents.forEach(({ path }) => getFolderPage(getFolder(path)));

  for (const { path, text, html } of documents) {
    const { name } = getFileNameAndExtension(getBaseName(path));
    const folder = getFolder(path);
    const isFolderFile = !!folder && findFolderFile(folder) === path;
    const page: ImportedPage = {
      id: ids.get(path)!,
      parentId: getFolderPage(isFolderFile ? getFolder(folder) : folder),
      title: isFolderFile ? getBaseName(folder) : name,
      content: text,
    };

    if (html) {
      const confluence = isConfluence(path) ? readConfluencePage(html, path) : undefined;
      if (confluence) {
        page.title = confluence.title;
        page.parentId = ids.get(confluence.parentPath ?? '');
      }

      const root = confluence?.content ?? html.body;
      for (const image of Array.from(root.querySelectorAll('img'))) {
        // Confluence shows a thumbnail, and has the full image in another attribute.
        const sources = [image.getAttribute('data-image-src'), image.getAttribute('src')].filter(
          (src): src is string => !!src
        );
        for (const source of sources) await loadImage(resolvePath(path, source) ?? '');
        const link = sources.map((source) => resolveTarget(path, source)).find(Boolean);
        if (link) image.setAttribute('src', link);
      }
      root.querySelectorAll('a[href]').forEach((link) => {
        const target = resolveTarget(path, link.getAttribute('href') ?? '');
        if (target) link.setAttribute('href', target);
      });
      page.content = elementToMarkdown(root);
      page.originalContent = text;
      page.source = getSource(html, text);
    } else {
      const { content, title, hasMore, ...details } = readFrontMatter(text);
      Object.assign(page, details);
      if (title) page.title = title;
      if (hasMore) page.originalContent = text;

      const targets: string[] = [];
      replaceTargets(content, (target) => {
        targets.push(target);
        return undefined;
      });
      for (const target of targets) await loadImage(resolvePath(path, target) ?? '');
      page.content = replaceTargets(content, (target) => resolveTarget(path, target));
    }

    pages.push(page);
  }

  return {
    pages,
    images: Array.from(images.values()),
    skipped: files
      .map(({ path }) => path)
      .filter(
        (path) => !PAGE_EXTENSIONS.includes(getExtension(path)) && !getImageType(path) && !isConfluenceAsset(path)
      ),
  };
};

/** Files that belong to the look of an exported site rather than to its content. */
const isConfluenceAsset = (path: string) => ['css', 'js'].includes(getExtension(path));

/** Lists the picked files. Files picked as a folder know their path in it. */
export const fromFiles = (files: File[]): ImportFile[] =>
  files.map((file) => ({
    path: file.webkitRelativePath || file.name,
    read: async () => new Uint8Array(await file.arrayBuffer()),
  }));

const readFolder = async (folder: FileSystemDirectoryEntry): Promise<ImportFile[]> => {
  const reader = folder.createReader();
  const entries: FileSystemEntry[] = [];

  // Each call returns some of the entries, and an empty list at the end.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) break;
    entries.push(...batch);
  }

  return (await Promise.all(entries.map(fromEntry))).flat();
};

const fromEntry = async (entry: FileSystemEntry): Promise<ImportFile[]> => {
  if (entry.isDirectory) return readFolder(entry as FileSystemDirectoryEntry);

  const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
  return [{ path: entry.fullPath.replace(/^\//, ''), read: async () => new Uint8Array(await file.arrayBuffer()) }];
};

/** Lists dropped files, including those in dropped folders. The items are only readable during the drop event. */
export const fromDrop = async (data: DataTransfer): Promise<ImportFile[]> => {
  const files = Array.from(data.files);
  const entries = Array.from(data.items, (item) => item.webkitGetAsEntry?.() ?? null);
  if (!entries.some((entry) => entry?.isDirectory)) return fromFiles(files);

  return (await Promise.all(entries.flatMap((entry) => (entry ? [fromEntry(entry)] : [])))).flat();
};
