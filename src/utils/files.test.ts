import { strToU8, zipSync } from 'fflate';
import { expect, test, vi } from 'vitest';

import { BackupData, Page } from '@type/workspace.types';

import { createBackup, parseBackup, withNewIds } from './backup';
import { toSpaceFiles, zipFiles } from './exportFiles';
import { addFrontMatter, readFrontMatter } from './frontMatter';
import { createPageFrom, importFiles, ImportFile } from './importFiles';
import { getFileNameAndExtension } from './index';

const page = (id: string, title = id, parentId: string | null = null, content = ''): Page => ({
  id,
  spaceId: 's',
  parentId,
  position: 0,
  title,
  content,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: undefined,
  revision: 1,
  hasOriginal: false,
  tags: undefined,
  source: undefined,
  isFavourite: false,
  isTemplate: false,
});

const data: BackupData = {
  spaces: [{ id: 's', name: 'S', position: 0, deletedAt: undefined }],
  pages: [
    { ...page('a'), hasOriginal: true },
    {
      ...page('b', 'b', 'a', '[a](#/page/a)'),
      tags: ['x'],
      source: 'https://a.b',
      isFavourite: true,
      isTemplate: true,
    },
  ],
  notes: [
    {
      id: 'n',
      spaceId: 's',
      groupId: 'g',
      content: '[a](#/page/a)',
      color: 'blue',
      isPinned: true,
      x: -5,
      y: 1.5,
      width: 240,
      height: 90,
      raisedAt: 1,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: undefined,
    },
  ],
  noteGroups: [{ id: 'g', spaceId: 's', name: 'G', color: undefined, x: 0, y: 0, width: 300, height: 200 }],
  originals: [{ pageId: 'a', content: '<p>a</p>' }],
  images: [{ id: 'i', name: 'x.png', type: 'image/png', data: new Uint8Array([1, 2, 3]), createdAt: 1 }],
  versions: [{ pageId: 'b', createdAt: 1, takenAt: 2, title: 'old', content: '[a](#/page/a)' }],
};

test('splits file names', () => {
  expect(getFileNameAndExtension('a.b.HTML')).toEqual({ name: 'a.b', extension: 'html' });
  expect(getFileNameAndExtension('README')).toEqual({ name: 'README', extension: '' });
});

test('converts text files only when they hold HTML', () => {
  expect(createPageFrom('a', '<b>x</b>', 'txt').content).toBe('**x**');
  expect(createPageFrom('a', 'line 1\nline 2 <- here', 'txt').content).toBe('line 1\nline 2 <- here');
  expect(createPageFrom('a', '# <b>x</b>', 'md').content).toBe('# <b>x</b>');
});

test('exports subpages in folders, with unique names that stay inside the zip', () => {
  const pages = [
    page('1', 'v1.2'),
    page('2', 'V1.2'),
    page('3', '../x'),
    page('4', '', '2'),
    { ...page('5', 'trashed'), deletedAt: 1 },
  ];

  expect(Object.keys(toSpaceFiles(pages, 's', []))).toEqual([
    'v1.2.md',
    'V1.2 (2).md',
    'V1.2 (2)/Untitled.md',
    '-x.md',
  ]);
});

test('restores what was backed up', () => {
  expect(parseBackup(createBackup(data))).toEqual(data);
});

test('restores a backup from before there were images', () => {
  const { images: _images, versions: _versions, notes: _notes, noteGroups: _groups, ...old } = data;
  const file = zipSync({ 'backup.json': strToU8(JSON.stringify({ format: 'marky-backup', version: 1, ...old })) });

  expect(parseBackup(file)).toEqual({ ...data, images: [], versions: [], notes: [], noteGroups: [] });
});

test('gives a restored copy new ids and keeps its links working', () => {
  const copy = withNewIds(data);

  expect(copy.pages[0].id).not.toBe('a');
  expect(copy.pages[1].parentId).toBe(copy.pages[0].id);
  expect(copy.notes[0]).toMatchObject({
    spaceId: copy.spaces[0].id,
    groupId: copy.noteGroups[0].id,
    content: `[a](#/page/${copy.pages[0].id})`,
  });
  expect(copy.notes[0].id).not.toBe('n');
  expect(copy.pages[1].content).toBe(`[a](#/page/${copy.pages[0].id})`);
  expect(copy.originals[0].pageId).toBe(copy.pages[0].id);
  expect(copy.versions[0]).toMatchObject({ pageId: copy.pages[1].id, content: copy.pages[1].content });
});

test('refuses files that are not intact backups', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const parse = (pages: unknown[]) => () =>
    parseBackup(
      zipSync({ 'backup.json': strToU8(JSON.stringify({ format: 'marky-backup', version: 1, ...data, pages })) })
    );

  expect(() => parseBackup(strToU8('nope'))).toThrow('not a Marky backup');
  expect(() => parseBackup(zipSync({ 'x.md': strToU8('') }))).toThrow('not a Marky backup');
  expect(parse([{ ...page('a'), content: 5 }])).toThrow('damaged');
  expect(parse([page('a'), page('a')])).toThrow('damaged');
  expect(parse([page('a', 'a', 'b'), page('b', 'b', 'a')])).toThrow('damaged');
  expect(parse([page('a', 'a', 'missing')])).toThrow('damaged');
});

const files = (contents: Record<string, string>): ImportFile[] =>
  Object.entries(contents).map(([path, text]) => ({ path, read: async () => strToU8(text) }));

/** Shows the imported pages as a tree of titles and contents, with ids replaced by titles. */
const outline = async (input: ImportFile[]) => {
  const { pages, images } = await importFiles(input);
  const titles = new Map(pages.map((item) => [item.id, item.title]));

  return pages.map((item) => [
    item.parentId ? titles.get(item.parentId) : null,
    item.title,
    item.content
      .replace(/#\/page\/([\w-]+)/g, (_, id) => `page:${titles.get(id)}`)
      .replace(/#\/image\/([\w-]+)/g, (_, id) => `image:${images.find((image) => image.id === id)?.name}`),
  ]);
};

test('imports folders as nested pages, with links and images', async () => {
  const result = await outline(
    files({
      'docs/index.md': 'home [g](guide/start.md#top) [web](https://x.y/a.md) `[g](guide/start.md)`',
      'docs/guide/start.md': '[![s](../img/my%20pic.png)](../index.md) [dir](../guide)',
      'docs/guide/more.html': '<a href="start.md">s</a><img src="/docs/img/my pic.png">',
      'docs/img/my pic.png': 'png',
      'docs/.git/x.md': 'no',
    })
  );

  expect(result).toEqual([
    ['docs', 'guide', ''],
    ['guide', 'more', '[s](page:start)![](image:my pic.png)'],
    ['guide', 'start', '[![s](image:my pic.png)](page:docs) [dir](page:guide)'],
    [null, 'docs', 'home [g](page:start) [web](https://x.y/a.md) `[g](guide/start.md)`'],
  ]);
});

test('brings an exported space back with the same structure', async () => {
  const pages = [
    page('a', 'Top (1)', null, '[b](#/page/b) ![x](#/image/i)'),
    page('b', 'Sub & more', 'a', '[a](#/page/a) ![x](#/image/i)'),
  ];
  const zip = zipFiles(toSpaceFiles(pages, 's', data.images));

  expect(await outline([{ path: 'space.zip', read: async () => zip }])).toEqual([
    [null, 'Top (1)', '[b](page:Sub & more) ![x](image:i.png)'],
    ['Top (1)', 'Sub & more', '[a](page:Top (1)) ![x](image:i.png)'],
  ]);
});

test('imports a Confluence export with its hierarchy, order, code and images', async () => {
  const confluencePage = (title: string, parents: string, content: string) =>
    `<ol id="breadcrumbs"><li><a href="index.html">Team</a></li>${parents}</ol>
     <h1 id="title-heading"><span id="title-text"> Team : ${title} </span></h1>
     <div id="main-content" class="wiki-content group">${content}</div><div id="footer">Generated</div>`;
  const home = '<li><a href="Home_1.html">Home</a></li>';

  const result = await outline(
    files({
      'TEAM/index.html': `<span id="title-text">Team</span><div id="main-content">Key TEAM</div>
        <ul><li><a href="Home_1.html">Home</a><ul><li><a href="Zed_2.html">Zed</a></li><li><a href="Alpha_3.html">Alpha</a></li></ul></li></ul>`,
      'TEAM/Alpha_3.html': confluencePage('Alpha', home, '<p>See <a href="Zed_2.html">Zed</a></p>'),
      'TEAM/Home_1.html': confluencePage('Home', '', '<div class="confluence-information-macro"><p>Note</p></div>'),
      'TEAM/Zed_2.html': confluencePage(
        'Zed',
        home,
        `<pre class="syntaxhighlighter-pre" data-syntaxhighlighter-params="brush: java; gutter: false">int a;</pre>
         <img src="attachments/thumbnails/2/9.png" data-image-src="attachments/2/9.png">
         <ul class="inline-task-list"><li class="checked">done</li></ul>`
      ),
      'TEAM/attachments/2/9.png': 'png',
      'TEAM/styles/site.css': '',
    })
  );

  expect(result.map(([parent, title]) => [parent, title])).toEqual([
    [null, 'Home'],
    ['Home', 'Zed'],
    ['Home', 'Alpha'],
  ]);
  expect(result[0][2]).toBe('> [!NOTE]\n> Note');
  expect(result[1][2]).toBe('```java\nint a;\n```\n\n![](image:9.png)\n\n* [x] done');
  expect(result[2][2]).toBe('See [Zed](page:Zed)');
});

test('explains when a backup is imported instead of restored', async () => {
  const backup: ImportFile = { path: 'b.zip', read: async () => createBackup(data) };

  await expect(importFiles([backup])).rejects.toThrow('Use Restore');
});

test('keeps the details of a page through an export and import', async () => {
  const original = {
    ...page('a', 'Q: "1/2" # x', null, '---\n\ntext'),
    tags: ['to do', '2024'],
    source: 'https://a.b/?c=1#d',
    createdAt: Date.UTC(2024, 0, 2),
  };
  const zip = zipFiles(toSpaceFiles([original], 's', []));
  const { pages } = await importFiles([{ path: 'x.zip', read: async () => zip }]);
  const { title, content, tags, source, createdAt } = original;

  expect(pages).toEqual([expect.objectContaining({ title, content, tags, source, createdAt })]);
  expect(pages[0].originalContent).toBeUndefined();
});

test('reads details written by other apps, and keeps the file when it has more of them', async () => {
  const { pages } = await importFiles(
    files({
      '1.md': '---\r\ntags: Draft, "#Team"\r\ndate: 2024-05-01\r\nlayout: post\r\n---\r\nbody',
      '2.md': '---\nnot details\n---\nbody',
      '3.md': '---\na: [\n---\nbody',
      '4.html': '<head><link rel="canonical" href="https://a.b/c"></head><p>x</p>',
    })
  );

  expect(pages[0]).toMatchObject({ title: '1', content: 'body', createdAt: Date.UTC(2024, 4, 1) });
  expect(pages[0].originalContent).toContain('layout: post');
  expect(pages[1].content).toBe('---\nnot details\n---\nbody');
  expect(pages[2].content).toBe('---\na: [\n---\nbody');
  expect(pages[3].source).toBe('https://a.b/c');
});

test('a backup keeps the look, status, comments and lock of pages', async () => {
  const comment = { id: 'c', text: 't', quote: 'q', before: 'b', createdAt: 2, isResolved: true };
  const full: BackupData = {
    ...data,
    spaces: [{ ...data.spaces[0], statuses: ['A', 'B'] }],
    pages: [
      { ...page('p'), icon: '🚀', cover: 'teal', status: 'A', comments: [comment] },
      { ...page('l'), lock: { salt: 's', iterations: 5, iv: 'i', data: 'd', imageIds: ['x'] } },
    ],
    notes: [],
    noteGroups: [],
    originals: [],
    images: [],
    versions: [],
  };
  const restored = parseBackup(createBackup(full));
  expect(restored.spaces[0].statuses).toEqual(['A', 'B']);
  expect(restored.pages[0]).toMatchObject({ icon: '🚀', cover: 'teal', status: 'A', comments: [comment] });
  expect(restored.pages[1].lock).toEqual(full.pages[1].lock);
});

test('exports leave out the text of locked pages', () => {
  const locked = { ...page('l'), lock: { salt: 's', iterations: 5, iv: 'i', data: 'cipher', imageIds: [] } };
  const text = String(toSpaceFiles([{ ...locked, content: 'open now' }], 's', [])['l.md']);
  expect(text).toContain('This page is locked');
  expect(text).not.toMatch(/open now|cipher/);
});

test('front matter keeps the icon and status', () => {
  const text = addFrontMatter({ ...page('p'), icon: '👩‍💻', status: 'In progress' }, 'x');
  expect(readFrontMatter(text)).toMatchObject({ icon: '👩‍💻', status: 'In progress', hasMore: false, content: 'x' });
  expect(readFrontMatter('---\nicon: LiHome\n---\nx')).toMatchObject({ icon: undefined, hasMore: true });
});
