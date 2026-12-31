import { createHash } from 'node:crypto';

import { expect, test } from 'vitest';

import { Page, StoredImage } from '@type/workspace.types';

import { findExcessVersions } from './versions';
import { toWebsiteFiles } from './website';
import { SEARCH_SCRIPT, SEARCH_SCRIPT_HASH } from './websiteSearch';

const page = (id: string, title: string, parentId: string | null, content = ''): Page => ({
  id,
  spaceId: 's',
  parentId,
  position: 0,
  title,
  content,
  createdAt: 1,
  updatedAt: 1,
  revision: 1,
});
const space = { id: 's', name: 'My <space>', position: 0 };
const image = { id: 'i', name: 'x.png', type: 'image/png', data: new Uint8Array([1]), createdAt: 1 };

test('makes a website with links and images that work from any folder', () => {
  const pages = [
    page('a', 'index', null, '[sub](#/page/b) [gone](#/page/x) ![pic](#/image/i)'),
    page('b', 'Q & A?', 'a', '[up](#/page/a)\n\n| x |\n| - |\n| 1 |\n\n* [x] done\n\n<u>under</u>'),
    { ...page('c', 'trashed', null), deletedAt: 1 },
  ];
  const files = toWebsiteFiles(space, pages, [image]);

  expect(Object.keys(files).sort()).toEqual(
    ['images/i.png', 'index.html', 'pages/index.html', 'pages/index/Q & A-.html', 'search.html', 'style.css'].sort()
  );
  expect(files['index.html']).toContain('<title>My &lt;space&gt;</title>');
  expect(files['index.html']).toContain('<a href="pages/index/Q%20%26%20A-.html">Q &amp; A?</a>');
  expect(files['pages/index.html']).toContain(
    '<p><a href="index/Q%20%26%20A-.html">sub</a> gone <img src="../images/i.png" alt="pic"></p>'
  );
  expect(files['pages/index/Q & A-.html']).toContain('<p><a href="../index.html">up</a></p>');
  expect(files['pages/index/Q & A-.html']).toContain('href="../../index.html"');
  expect(files['pages/index/Q & A-.html']).toMatch(/<table>[\s\S]*<input[^>]*checked[\s\S]*<u>under<\/u>/);
});

test('does not publish anything that runs', () => {
  const content = [
    '<script>alert(1)</script>',
    '<img src=x onerror="alert(1)">',
    '[x](javascript:alert(1))',
    '<iframe src="https://a.b"></iframe>',
    '<style>body{display:none}</style>',
    '<meta http-equiv="refresh" content="0;url=https://a.b">',
  ].join('\n\n');
  const evil = { ...page('a', '<script>', null, content), source: 'javascript:alert(1)', tags: ['<b>'] };
  const html = toWebsiteFiles(space, [evil], [])['pages/-script-.html'] as string;
  const main = html.slice(html.indexOf('<main>'));

  expect(main).not.toMatch(/<script|onerror|href="javascript|<iframe|<style|<meta|<b>/);
});

test('draws diagrams and notes, and leaves a diagram with a mistake as text', () => {
  const content = '> [!TIP]\n> Do *this*\n\n```mermaid\nA\n```\n\n```mermaid\nB\n```';
  const files = toWebsiteFiles(space, [page('a', 'a', null, content)], [], new Map([['A\n', '<svg></svg>']]));

  expect(files['pages/a.html']).toContain('<blockquote data-note="tip">\n<p>Do <em>this</em></p>');
  expect(files['pages/a.html']).toContain('<div class="diagram"><svg></svg></div>');
  expect(files['pages/a.html']).toContain('<pre><code>B\n</code></pre>');
});

test('has a search page that runs only its own script', () => {
  const files = toWebsiteFiles(space, [page('a', '</script><b>', null, '**some** text')], []);
  const html = files['search.html'] as string;
  const document = new DOMParser().parseFromString(html, 'text/html');
  const [index, script] = Array.from(document.querySelectorAll('script'), (element) => element.textContent!);

  expect(JSON.parse(index)).toEqual([
    { title: '</script><b>', tags: '', text: 'some text', url: 'pages/--script--b-.html' },
  ]);
  expect(script).toBe(SEARCH_SCRIPT);
  expect(SEARCH_SCRIPT_HASH).toBe(`sha256-${createHash('sha256').update(script).digest('base64')}`);
  expect(html).toContain(`script-src '${SEARCH_SCRIPT_HASH}'`);
});

test('thins out old versions, but keeps every one of the last day', () => {
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  const now = 1000 * day;
  const times = [
    now - 1 * hour,
    now - 2 * hour,
    // The same day of last week.
    now - 7 * day + 1 * hour,
    now - 7 * day + 2 * hour,
    // The same week, months ago.
    980 * day - 280 * day + 1 * day,
    980 * day - 280 * day + 2 * day,
  ];

  expect(findExcessVersions(times, now)).toEqual([times[2], times[4]]);
});

test('shows icons and covers, and leaves out the text of locked pages', () => {
  const base = { spaceId: 's', parentId: null, createdAt: 1, updatedAt: 1, revision: 1 };
  const image = { id: 'i1', name: 'c.png', type: 'image/png', data: new Uint8Array([1]) };
  const files = toWebsiteFiles(
    { id: 's', name: 'S', position: 0 },
    [
      { ...base, id: 'a', position: 0, title: 'A', content: 'x', icon: '🚀', cover: 'teal' },
      {
        ...base,
        id: 'b',
        position: 1,
        title: 'B',
        content: 'open now',
        cover: '#/image/i1',
        lock: { salt: '', iterations: 1, iv: '', data: 'cipher', imageIds: [] },
      },
    ],
    [image as StoredImage]
  );
  expect(files['pages/A.html']).toContain('<h1><span aria-hidden="true">🚀</span> A</h1>');
  expect(files['pages/A.html']).toContain('linear-gradient');
  expect(files['pages/B.html']).toMatch(/<img class="cover" src="\.\.\/images\/[^"]+"/);
  expect(files['pages/B.html']).toContain('This page is locked');
  expect(files['pages/B.html']).not.toMatch(/open now|cipher/);
});
