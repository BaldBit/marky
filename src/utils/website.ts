import urbanistUrl from '@fontsource-variable/urbanist/files/urbanist-latin-wght-normal.woff2?url';
import urbanistExtUrl from '@fontsource-variable/urbanist/files/urbanist-latin-ext-wght-normal.woff2?url';

import { Page, Space, StoredImage } from '@type/workspace.types';

import { COVER_COLORS, getCoverImage } from './covers';
import { renderDiagram } from './diagrams';
import { downloadZip, Files, getPagePaths, readImagesOf, toFiles, toRelativeUrl } from './exportFiles';
import { getTitle } from './index';
import { getAncestors, getChildren } from './pageTree';
import { findDiagrams, renderMarkdown } from './renderMarkdown';
import { DEFAULT_THEME, getColors } from './themes';
import { SEARCH_SCRIPT, SEARCH_SCRIPT_HASH, toSearchIndex } from './websiteSearch';
import { WEBSITE_STYLE } from './websiteStyle';

/** A website always has the usual colors, as in its style. */
const WEBSITE_COLORS = getColors(DEFAULT_THEME, false);

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]!));

const isWebAddress = (text: string) => /^https?:\/\//i.test(text);

/** The drawings of diagrams, by their text. */
type Diagrams = Map<string, string>;

const toHtml = (markdown: string, diagrams: Diagrams) => {
  const container = document.createElement('div');
  container.append(renderMarkdown(markdown));
  // Pages that are not part of the site. The others got the address of their file.
  container.querySelectorAll('a[href^="#/page/"]').forEach((link) => link.replaceWith(...link.childNodes));
  findDiagrams(container).forEach(({ block, code }) => {
    const svg = diagrams.get(code);
    if (!svg) return;
    const figure = document.createElement('div');
    figure.className = 'diagram';
    figure.innerHTML = svg;
    block.replaceWith(figure);
  });
  // Only used to find the diagrams. One with a mistake stays text.
  container.querySelectorAll('[data-diagram]').forEach((element) => element.removeAttribute('data-diagram'));
  return container.innerHTML;
};

const renderIcon = ({ icon }: Page) => (icon ? `<span aria-hidden="true">${escapeHtml(icon)}</span> ` : '');

/** The cover is the link to an image, or the name of a color. */
const renderCover = (cover = '', image?: string) => {
  if (image) return `<img class="cover" src="${escapeHtml(image)}" alt="">\n`;
  return COVER_COLORS[cover] ? `<div class="cover" style="background:${COVER_COLORS[cover].background}"></div>\n` : '';
};

/**
 * Lays out a space as web pages that work from any folder, server or disk. Only the search page has a script, and the
 * browser is told to run no other.
 */
export const toWebsiteFiles = (
  space: Space,
  pages: Page[],
  images: StoredImage[],
  diagrams: Diagrams = new Map()
): Files => {
  // In a folder of their own, so that no page takes the place of the index.
  const paths = getPagePaths(pages, space.id, 'pages/', 'html');
  const children = getChildren(pages, space.id);

  /** Lists pages as nested links. Only the pages in `open` show their subpages. */
  const renderTree = (path: string, open: { has: (id: string) => boolean }, currentId?: string) => {
    const renderLevel = (parentId: string | null): string => {
      const items = (children.get(parentId) ?? []).map((page) => {
        const current = page.id === currentId ? ' aria-current="page"' : '';
        const link = `<a href="${toRelativeUrl(path, paths.get(page)!)}"${current}>${renderIcon(page)}${escapeHtml(
          getTitle(page)
        )}</a>`;
        return `<li>${link}${open.has(page.id) ? renderLevel(page.id) : ''}</li>`;
      });
      return items.length ? `<ul class="pages">${items.join('')}</ul>` : '';
    };
    return renderLevel(null);
  };

  const renderNav = (path: string, tree = '') => {
    const link = (target: string, text: string, className = '') =>
      `<a${className} href="${toRelativeUrl(path, target)}"${
        path === target ? ' aria-current="page"' : ''
      }>${text}</a>`;
    const menu = tree && `<input type="checkbox" id="menu"><label for="menu">Pages</label>${tree}`;

    return `<nav aria-label="Pages">${link('index.html', escapeHtml(space.name), ' class="home"')}${link(
      'search.html',
      'Search'
    )}${menu}</nav>\n`;
  };

  const renderPage = (
    path: string,
    title: string,
    nav: string,
    main: string,
    { script = "'none'", icon = '', cover = '' } = {}
  ) => `<!doctype html>
<html lang="${document.documentElement.lang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="script-src ${script}; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="${toRelativeUrl(path, 'style.css')}">
</head>
<body>
${nav}<main>
${cover}<h1>${icon}${escapeHtml(title)}</h1>
${main}
</main>
</body>
</html>
`;

  const files = toFiles(paths, images, (page, content, path, cover) => {
    // The whole tree on every page would make the site of a large space huge.
    const open = new Set([page, ...getAncestors(pages, page)].map((item) => item.id));
    const { source, tags = [] } = page;
    const details = [
      `Updated ${new Date(page.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}`,
      ...(tags.length ? [`Tags: ${escapeHtml(tags.join(', '))}`] : []),
      ...(source
        ? [
            `Source: ${
              isWebAddress(source) ? `<a href="${escapeHtml(source)}">${escapeHtml(source)}</a>` : escapeHtml(source)
            }`,
          ]
        : []),
    ];

    return renderPage(
      path,
      getTitle(page),
      renderNav(path, renderTree(path, open, page.id)),
      `<div class="details">${details.join('<br>')}</div>\n${toHtml(content, diagrams)}`,
      { icon: renderIcon(page), cover: renderCover(page.cover, getCoverImage(page.cover) && cover) }
    );
  });

  return {
    'index.html': renderPage(
      'index.html',
      space.name,
      renderNav('index.html'),
      renderTree('index.html', { has: () => true })
    ),
    'search.html': renderPage(
      'search.html',
      'Search',
      renderNav('search.html'),
      `<input type="search" aria-label="Search ${escapeHtml(space.name)}" placeholder="Search" autofocus>
<p id="status" role="status"></p>
<ul id="results"></ul>
<script type="application/json" id="index">${toSearchIndex(paths, (path) =>
        toRelativeUrl('search.html', path)
      )}</script>
<script>${SEARCH_SCRIPT}</script>`,
      { script: `'${SEARCH_SCRIPT_HASH}'` }
    ),
    'style.css': WEBSITE_STYLE,
    ...files,
  };
};

const drawDiagrams = async (pages: Page[]) => {
  const diagrams: Diagrams = new Map();
  for (const { code } of pages.flatMap((page) => findDiagrams(renderMarkdown(page.content)))) {
    const svg = diagrams.has(code) ? undefined : await renderDiagram(code, WEBSITE_COLORS).catch(() => undefined);
    if (svg) diagrams.set(code, svg);
  }
  return diagrams;
};

/** Without the font files, the site uses the font of the device. */
const readFont = async (url: string) => {
  try {
    const response = await fetch(url);
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
  } catch {
    return undefined;
  }
};

export const exportWebsite = async (space: Space, pages: Page[]) => {
  const own = pages.filter((page) => page.spaceId === space.id);
  const [images, diagrams, font, fontExt] = await Promise.all([
    readImagesOf(own),
    drawDiagrams(own),
    readFont(urbanistUrl),
    readFont(urbanistExtUrl),
  ]);

  downloadZip(
    {
      ...toWebsiteFiles(space, pages, images, diagrams),
      ...(font && { 'fonts/urbanist.woff2': font }),
      ...(fontExt && { 'fonts/urbanist-ext.woff2': fontExt }),
    },
    `${space.name} website`
  );
};
