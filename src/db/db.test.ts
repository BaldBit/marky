import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { Note, Page } from '@type/workspace.types';
import { isLive } from '@utils/pageTree';

import * as db from './index';

let spaceId: string;

const add = async (title: string, parentId: string | null = null, content = '') =>
  (await db.createPages({ spaceId, parentId }, [{ title, content }])).pages![0];
const load = db.loadWorkspace;
const find = async (page: Page) => (await load()).pages.find((item) => item.id === page.id);
const order = async (parentId: string | null = null) =>
  (await load()).pages
    .filter((page) => page.parentId === parentId && page.spaceId === spaceId)
    .sort((a, b) => a.position - b.position)
    .map((page) => page.title);

afterEach(() => vi.useRealTimers());

beforeEach(async () => {
  await db.writeBackupData(
    { spaces: [], pages: [], notes: [], noteGroups: [], originals: [], images: [], versions: [] },
    true
  );
  spaceId = (await db.createSpace('S')).spaces![0].id;
});

test('imports old files once, even when two tabs start together', async () => {
  const files = [{ title: 'old', content: '# old', originalContent: '<h1>old</h1>' }];
  await Promise.all([db.initWorkspace(files), db.initWorkspace(files)]);
  const pages = (await load()).pages;

  expect(pages.map((page) => [page.title, page.content])).toEqual([['old', '# old']]);
  expect(await db.readOriginal(pages[0].id)).toBe('<h1>old</h1>');
});

test('moves pages within and between parents', async () => {
  const [a, b, c] = [await add('a'), await add('b'), await add('c')];
  await db.movePages([c.id], { spaceId, parentId: null }, a.id);
  expect(await order()).toEqual(['c', 'a', 'b']);

  await db.movePages([a.id], { spaceId, parentId: b.id }, null);
  expect(await order()).toEqual(['c', 'b']);
  expect(await order(b.id)).toEqual(['a']);
});

test('refuses to move a page into its own subpage', async () => {
  const a = await add('a');
  const b = await add('b', a.id);

  await expect(db.movePages([a.id], { spaceId, parentId: b.id }, null)).rejects.toThrow('into itself');
  expect((await find(a))?.parentId).toBeNull();
});

test('moves subpages along to another space', async () => {
  const a = await add('a');
  const b = await add('b', a.id);
  const other = (await db.createSpace('Other')).spaces![0].id;
  await db.movePages([a.id], { spaceId: other, parentId: null }, null);

  expect((await find(b))?.spaceId).toBe(other);
});

test('keeps both versions when a page changed in another tab', async () => {
  const page = await add('a', null, 'original');
  await db.savePage({ ...page, content: 'from tab 1' });
  const { copy } = await db.savePage({ ...page, content: 'from tab 2' });

  expect((await find(page))?.content).toBe('from tab 1');
  expect(await find(copy!)).toMatchObject({ title: 'a (conflicting copy)', content: 'from tab 2' });
});

test('keeps an edit to a page that was permanently deleted with its space', async () => {
  const page = await add('a');
  await db.updateSpace(spaceId, { deletedAt: 1 });
  await db.purge([spaceId]);
  const { copy } = await db.savePage({ ...page, content: 'unsaved' });
  const data = await load();

  expect(data.spaces.map((space) => space.name)).toEqual(['Recovered pages']);
  expect(isLive(data, data.pages.find((item) => item.id === copy!.id)!)).toBe(true);
});

test('hides subpages with a trashed page and brings them back', async () => {
  const a = await add('a');
  const b = await add('b', a.id);
  const live = async () => {
    const data = await load();
    return data.pages.filter((page) => isLive(data, page)).map((page) => page.title);
  };

  await db.trashPages([a.id]);
  expect(await live()).toEqual([]);
  await db.restorePage(a.id);
  expect((await live()).sort()).toEqual(['a', 'b']);

  // Restoring a subpage alone moves it out of its trashed parent.
  await db.trashPages([b.id]);
  await db.trashPages([a.id]);
  await db.restorePage(b.id);
  expect(await live()).toEqual(['b']);
});

test('purging removes subpages, but not ones trashed separately or already restored', async () => {
  const a = await add('a');
  const b = await add('b', a.id);
  const c = await add('c', a.id);
  const restored = await add('restored');
  await db.trashPages([c.id]);
  await db.trashPages([a.id]);
  await db.purge([a.id, restored.id]);

  expect(await find(b)).toBeUndefined();
  expect((await find(c))?.parentId).toBeNull();
  expect(await find(restored)).toBeDefined();
});

test('creates nested pages in one go', async () => {
  await db.createPages({ spaceId, parentId: null }, [
    { id: 'p', title: 'parent', content: '' },
    { parentId: 'p', title: 'child', content: '' },
  ]);

  expect(await order()).toEqual(['parent']);
  expect(await order('p')).toEqual(['child']);
});

test('only removes old images that no page shows', async () => {
  const image = (id: string, createdAt: number) => ({
    id,
    name: '',
    type: 'image/png',
    data: new Uint8Array(1),
    createdAt,
  });
  await db.addImages([image('used', 1), image('unused', 1), image('recent', 9)]);
  await add('a', null, '![x](#/image/used)');
  await db.removeUnusedImages(5);

  expect((await db.readImages(['used', 'unused', 'recent'])).map(({ id }) => id)).toEqual(['used', 'recent']);
});

test('changes details without touching text that was edited meanwhile', async () => {
  const page = await add('a', null, 'text');
  await db.updateDetails(page.id, { tags: ['x'] });
  const { copy } = await db.savePage({ ...page, content: 'new text' });

  expect(copy).toBeUndefined();
  expect(await find(page)).toMatchObject({ content: 'new text', tags: ['x'] });
});

test('keeps a version of the first text, and then one for every ten minutes of writing', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2024, 0, 1) });
  let page = await add('a', null, 'imported');
  const edit = async (minutes: number, content: string) => {
    vi.advanceTimersByTime(minutes * 60_000);
    page = (await db.savePage({ ...page, content })).change.pages![0];
  };
  await edit(1, 'one');
  await edit(1, 'two');
  await edit(60, 'after a break');
  await edit(1, 'more');

  expect((await db.readVersions(page.id)).map(({ content }) => content)).toEqual(['two', 'imported']);
});

test('restores a version, and keeps the text it replaces', async () => {
  const page = await add('a', null, 'old');
  // Versions are told apart by the time of their edit.
  await new Promise((resolve) => setTimeout(resolve, 2));
  await db.savePage({ ...page, title: 'b', content: 'new' });
  const [version] = await db.readVersions(page.id);
  await db.restoreVersion(page.id, version.createdAt);

  expect(await find(page)).toMatchObject({ title: 'a', content: 'old', revision: 3 });
  expect((await db.readVersions(page.id)).map(({ content }) => content)).toEqual(['new', 'old']);
});

test('keeps images of old versions, and deletes the versions with their page', async () => {
  await db.addImages([{ id: 'i', name: '', type: 'image/png', data: new Uint8Array(1), createdAt: 1 }]);
  const [page, other] = [await add('a', null, '![](#/image/i)'), await add('b', null, 'b')];
  await db.savePage({ ...page, content: 'no image' });
  await db.savePage({ ...other, content: 'c' });
  await db.removeUnusedImages(5);
  expect(await db.readImages(['i'])).toHaveLength(1);

  await db.trashPages([page.id]);
  await db.purge([page.id]);
  await db.removeUnusedImages(5);
  expect(await db.readVersions(page.id)).toEqual([]);
  expect(await db.readVersions(other.id)).toHaveLength(1);
  expect(await db.readImages(['i'])).toEqual([]);
});

const lock = { salt: 's', iterations: 1, iv: 'i', data: 'd', imageIds: ['kept'] };

test('locking a page removes every readable copy of it', async () => {
  const [page] = (
    await db.createPages({ spaceId, parentId: null }, [{ title: 'a', content: 'secret', originalContent: 'secret' }])
  ).pages!;
  await db.savePage({ ...page, content: 'secret 2' });
  const stored = (await find(page))!;
  expect(await db.readVersions(page.id)).not.toHaveLength(0);

  await expect(db.setLock(page.id, 1, { content: '', lock })).rejects.toThrow();
  await db.setLock(page.id, stored.revision, { content: '', comments: undefined, lock });

  expect(await db.readVersions(page.id)).toHaveLength(0);
  expect(await db.readOriginal(page.id)).toBeUndefined();
  expect(JSON.stringify(await load())).not.toContain('secret');
  expect(await find(page)).toMatchObject({ content: '', lock, hasOriginal: false });

  // Renaming it does not make a version without text.
  await db.savePage({ ...(await find(page))!, title: 'b' });
  expect(await db.readVersions(page.id)).toHaveLength(0);
  expect(await find(page)).toMatchObject({ title: 'b', lock });
});

test('keeps both versions of a locked page that changed in two tabs', async () => {
  const page = await add('a');
  await db.setLock(page.id, page.revision, { content: '', lock });
  const stored = (await find(page))!;
  await db.savePage({ ...stored, lock: { ...lock, data: 'first' } });
  const { copy } = await db.savePage({ ...stored, lock: { ...lock, data: 'second' } });

  expect((await find(page))!.lock!.data).toBe('first');
  expect(copy!.lock!.data).toBe('second');
});

test('renaming or removing a status changes the pages that have it', async () => {
  const page = await add('a');
  await db.updateDetails(page.id, { status: 'Done' });
  await db.updateStatuses(spaceId, ['To do', 'Ready'], { from: 'Done', to: 'Ready' });
  expect((await find(page))!.status).toBe('Ready');
  await db.updateStatuses(spaceId, ['To do'], { from: 'Ready' });
  expect((await find(page))!.status).toBeUndefined();
  expect((await load()).spaces[0].statuses).toEqual(['To do']);
});

test('changes several pages at once, or none', async () => {
  const [a, b] = [await add('a', null, 'one'), await add('b', null, 'two')];
  await db.addTags([a.id, b.id], ['x']);
  await db.addTags([a.id], ['x', 'y']);
  expect([(await find(a))?.tags, (await find(b))?.tags]).toEqual([['x', 'y'], ['x']]);

  const changes = [
    { id: a.id, revision: 1, content: 'ONE' },
    { id: b.id, revision: 7, content: 'TWO' },
  ];
  await expect(db.rewritePages(changes)).rejects.toThrow('another tab');
  expect((await find(a))?.content).toBe('one');

  await db.rewritePages([changes[0]]);
  expect(await find(a)).toMatchObject({ content: 'ONE', revision: 2 });
  expect((await db.readVersions(a.id)).map(({ content }) => content)).toEqual(['one']);
});

test('moves several pages in their order', async () => {
  const [a, b, c, d] = [await add('a'), await add('b'), await add('c'), await add('d')];
  await db.movePages([c.id, d.id], { spaceId, parentId: null }, a.id);
  expect(await order()).toEqual(['c', 'd', 'a', 'b']);
  await db.movePages([a.id, c.id], { spaceId, parentId: b.id }, null);
  expect([await order(), await order(b.id)]).toEqual([
    ['d', 'b'],
    ['a', 'c'],
  ]);
});

const note = (values: Partial<Note> = {}): Note => ({
  id: 'n',
  spaceId,
  groupId: null,
  content: 'one',
  x: 0,
  y: 0,
  width: 240,
  raisedAt: 0,
  createdAt: 0,
  updatedAt: 0,
  ...values,
});

test('keeps both texts when a note is changed in two tabs', async () => {
  await db.saveNote(note(), null);
  await db.updateNotes([
    { id: 'n', x: 50 },
    { id: 'gone', x: 1 },
  ]);
  await db.saveNote(note({ content: 'two' }), 'one');
  expect((await load()).notes).toMatchObject([{ id: 'n', content: 'two', x: 50 }]);

  const [copy] = (await db.saveNote(note({ content: 'three' }), 'one')).notes!;
  expect(copy.id).not.toBe('n');
  expect((await load()).notes.map(({ content }) => content).sort()).toEqual(['three', 'two']);
});

test('deletes notes with their space, keeps them without their group, and keeps their images', async () => {
  const group = { id: 'g', spaceId, name: 'G', x: 0, y: 0, width: 1, height: 1 };
  const image = { id: 'i', name: '', type: 'image/png', data: new Uint8Array(), createdAt: 0 };
  await db.addImages([image]);
  await db.addNotes([note({ groupId: 'g', content: '![](#/image/i)' }), note({ id: 'm', deletedAt: 1 })], [group]);

  await db.removeUnusedImages(Date.now());
  expect(await db.readImage('i')).toBeDefined();

  await db.removeNoteGroup('g');
  expect(await load()).toMatchObject({ noteGroups: [], notes: [{ id: 'm' }, { id: 'n', groupId: null }] });

  // Only what is in the trash.
  await db.purge(['m', 'n']);
  expect((await load()).notes.map(({ id }) => id)).toEqual(['n']);

  await db.updateSpace(spaceId, { deletedAt: 1 });
  await db.purge([spaceId]);
  expect((await load()).notes).toEqual([]);
});
