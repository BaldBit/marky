import { Page, Space, StoredImage } from '@type/workspace.types';

import { downloadZip, Files, getPagePaths, readImagesOf, toFiles, toRelativeUrl } from './exportFiles';
import { getTitle } from './index';
import { getAncestors, getChildren } from './pageTree';
import { renderMarkdown } from './renderMarkdown';

const STYLE = `*{box-sizing:border-box}
body{margin:0;display:flex;min-height:100vh;font:16px/1.6 system-ui,sans-serif;color:#1f2933;background:#fff}
a{color:#00796b}
nav{flex:0 0 280px;padding:24px 16px;background:#f1f8f7;overflow-wrap:anywhere}
nav>a{font-weight:700;color:inherit;text-decoration:none}
ul.pages{list-style:none;margin:8px 0 0;padding:0}
ul.pages ul.pages{margin:0;padding-left:16px}
.pages a{display:block;padding:3px 8px;border-radius:6px;color:inherit;text-decoration:none}
.pages a:hover{background:#d9eeeb}
.pages a[aria-current]{background:#00897b;color:#fff}
main{flex:1;min-width:0;max-width:900px;padding:32px 40px 64px;overflow-wrap:break-word}
.details{color:#5b6770;font-size:14px;margin-bottom:24px}
h1,h2,h3,h4{line-height:1.25}
img,video{max-width:100%;height:auto}
pre{padding:12px 16px;background:#f5f5f5;border-radius:8px;overflow:auto}
code{font-family:ui-monospace,monospace;font-size:.9em}
blockquote{margin:16px 0;padding-left:16px;border-left:4px solid #b2dfdb;color:#475}
main table{display:block;overflow-x:auto;border-collapse:collapse}
th,td{padding:6px 12px;border:1px solid #cfd8dc;text-align:left}
@media(max-width:700px){body{display:block}main{padding:24px 16px}}
@media print{nav{display:none}}
`;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]!));

const isWebAddress = (text: string) => /^https?:\/\//i.test(text);

const toHtml = (markdown: string) => {
  const container = document.createElement('div');
  container.append(renderMarkdown(markdown));
  // Pages that are not part of the site. The others got the address of their file.
  container.querySelectorAll('a[href^="#/page/"]').forEach((link) => link.replaceWith(...link.childNodes));
  return container.innerHTML;
};

/** Lays out a space as web pages that work from any folder, server or disk, and need no scripts. */
export const toWebsiteFiles = (space: Space, pages: Page[], images: StoredImage[]): Files => {
  // In a folder of their own, so that no page takes the place of the index.
  const paths = getPagePaths(pages, space.id, 'pages/', 'html');
  const children = getChildren(pages, space.id);

  /** Lists pages as nested links. Only the pages in `open` show their subpages. */
  const renderTree = (path: string, open: { has: (id: string) => boolean }, currentId?: string) => {
    const renderLevel = (parentId: string | null): string => {
      const items = (children.get(parentId) ?? []).map((page) => {
        const current = page.id === currentId ? ' aria-current="page"' : '';
        const link = `<a href="${toRelativeUrl(path, paths.get(page)!)}"${current}>${escapeHtml(getTitle(page))}</a>`;
        return `<li>${link}${open.has(page.id) ? renderLevel(page.id) : ''}</li>`;
      });
      return items.length ? `<ul class="pages">${items.join('')}</ul>` : '';
    };
    return renderLevel(null);
  };

  const renderPage = (path: string, title: string, nav: string, main: string) => `<!doctype html>
<html lang="${document.documentElement.lang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="${toRelativeUrl(path, 'style.css')}">
</head>
<body>
${nav}<main>
<h1>${escapeHtml(title)}</h1>
${main}
</main>
</body>
</html>
`;

  const files = toFiles(paths, images, (page, content, path) => {
    // The whole tree on every page would make the site of a large space huge.
    const open = new Set([page, ...getAncestors(pages, page)].map((item) => item.id));
    const home = `<a href="${toRelativeUrl(path, 'index.html')}">${escapeHtml(space.name)}</a>`;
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
      `<nav aria-label="Pages">${home}${renderTree(path, open, page.id)}</nav>\n`,
      `<div class="details">${details.join(' · ')}</div>\n${toHtml(content)}`
    );
  });

  return {
    'index.html': renderPage('index.html', space.name, '', renderTree('index.html', { has: () => true })),
    'style.css': STYLE,
    ...files,
  };
};

export const exportWebsite = async (space: Space, pages: Page[]) =>
  downloadZip(
    toWebsiteFiles(space, pages, await readImagesOf(pages.filter((page) => page.spaceId === space.id))),
    `${space.name} website`
  );
