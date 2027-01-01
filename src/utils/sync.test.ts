import { createHash } from 'node:crypto';

// @vitest-environment node
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect, test, vi } from 'vitest';

import { CloudFiles, Note } from '@type/workspace.types';

// cspell:ignore approot odata

type Files = Map<string, Uint8Array>;

/** A folder in memory, as one computer sees it. */
const toFolder = (files: Files) => {
  const folder = {
    getDirectoryHandle: async () => folder,
    getFileHandle: async (name: string, options?: { create: boolean }) => {
      if (!files.has(name) && !options?.create) throw new DOMException('', 'NotFoundError');
      return {
        getFile: async () => Object.assign(new Blob([files.get(name)!]), { lastModified: Date.now() }),
        createWritable: async () => {
          let data: string | Blob = '';
          return {
            write: async (value: string | Blob) => void (data = value),
            close: async () => void files.set(name, new Uint8Array(await new Blob([data]).arrayBuffer())),
          };
        },
      };
    },
    removeEntry: async (name: string) => {
      if (!files.delete(name)) throw new DOMException('', 'NotFoundError');
    },
    keys: async function* () {
      yield* [...files.keys()];
    },
  };
  return folder as unknown as FileSystemDirectoryHandle;
};

/** A OneDrive that answers as Microsoft does, as far as it is documented. Every request can take a while. */
const createOneDrive = (random?: () => number) => {
  const items = new Map<string, { id: string; version: number; data: Uint8Array; modified: number }>();
  const drive = {
    items,
    writes: 0,
    reads: 0,
    answer: undefined as ((url: string) => Response | undefined) | undefined,
  };
  const toItem = (name: string) => {
    const { id, version, modified } = items.get(name)!;
    return {
      id,
      name,
      cTag: `c${version}`,
      lastModifiedDateTime: new Date(modified).toISOString(),
      '@microsoft.graph.downloadUrl': `https://files.test/${id}`,
    };
  };
  const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
  let count = 0;

  const fetch = async (url: string, { method = 'GET', headers, body }: RequestInit = {}) => {
    if (random)
      for (let i = Math.floor(random() * 8); i > 0; i--) await new Promise((resolve) => setImmediate(resolve));
    const special = drive.answer?.(url);
    if (special) return special;
    const byId = (id: string) => [...items].find(([, item]) => item.id === id)?.[0];
    if (url.startsWith('https://files.test/')) {
      const name = byId(url.slice(19));
      drive.reads++;
      return name ? new Response(items.get(name)!.data) : json({}, 404);
    }
    if (new Headers(headers).get('Authorization') !== 'Bearer good') return json({}, 401);

    const path = url.replace('https://graph.microsoft.com/v1.0/me/drive', '');
    if (path.startsWith('/special/approot/children')) {
      // In parts, as a long list is.
      const start = Number(/skip=(\d+)/.exec(path)?.[1] ?? 0);
      const names = [...items.keys()].sort();
      const next = start + 50 < names.length && { '@odata.nextLink': `${url.split('&skip')[0]}&skip=${start + 50}` };
      return json({ value: names.slice(start, start + 50).map(toItem), ...next });
    }
    const [, name] = /^\/special\/approot:\/(.+):\/content$/.exec(path) ?? [];
    if (name && method === 'PUT') {
      const data = new Uint8Array(await new Blob([body as Blob]).arrayBuffer());
      drive.writes++;
      items.set(name, { id: items.get(name)?.id ?? `i${++count}`, version: ++count, data, modified: Date.now() });
      return json(toItem(name), 201);
    }
    const [, id, isContent] = /^\/items\/(\w+)(\/content)?/.exec(path)!;
    const found = byId(id);
    if (!found) return json({}, 404);
    if (method === 'DELETE') return items.delete(found) && new Response(null, { status: 204 });
    return isContent ? new Response(items.get(found)!.data) : json(toItem(found));
  };
  return Object.assign(drive, { kind: 'OneDrive' as const, fetch });
};

/** A Google Drive that answers as Google does, as far as it is documented. Files can have the same name. */
const createGoogleDrive = (random?: () => number) => {
  type File = { id: string; name: string; data: Uint8Array; created: number; modified: number };
  const items = new Map<string, File>();
  const drive = {
    items,
    hasFolder: false,
    writes: 0,
    reads: 0,
    answer: undefined as ((url: string) => Response | undefined) | undefined,
  };
  const json = (value: unknown, status = 200, headers?: HeadersInit) =>
    new Response(JSON.stringify(value), { status, headers });
  const toTime = (time: number) => new Date(time).toISOString();
  const toItem = ({ id, name, data, created, modified }: File) => ({
    id,
    name,
    mimeType: 'application/json',
    md5Checksum: createHash('md5').update(data).digest('hex'),
    createdTime: toTime(created),
    modifiedTime: toTime(modified),
  });
  const folder = {
    id: 'folder',
    name: 'Marky',
    mimeType: 'application/vnd.google-apps.folder',
    createdTime: toTime(1),
  };
  let count = 0;
  const pending = new Map<string, string>();
  const add = (name: string, data: Uint8Array) => {
    const file = { id: `g${++count}`, name, data, created: 1e12 + count, modified: Date.now() };
    drive.writes++;
    items.set(file.id, file);
    return json(toItem(file));
  };

  const fetch = async (address: string, { method = 'GET', headers, body }: RequestInit = {}) => {
    if (random)
      for (let i = Math.floor(random() * 8); i > 0; i--) await new Promise((resolve) => setImmediate(resolve));
    const special = drive.answer?.(address);
    if (special) return special;
    if (new Headers(headers).get('Authorization') !== 'Bearer good') return json({}, 401);
    const url = new URL(address);
    const data = body === undefined ? undefined : new Uint8Array(await new Blob([body as Blob]).arrayBuffer());
    const text = data && new TextDecoder('latin1').decode(data);
    const upload = url.searchParams.get('uploadType');
    const id = /files\/(\w+)$/.exec(url.pathname)?.[1];

    if (upload === 'resumable' && method === 'POST') {
      pending.set('u1', JSON.parse(text!).name);
      return json({}, 200, { Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=u1' });
    }
    if (url.searchParams.has('upload_id')) return add(pending.get('u1')!, data!);
    if (upload === 'multipart') {
      expect(drive.hasFolder).toBe(true);
      const boundary = /boundary=(.+)$/.exec(new Headers(headers).get('Content-Type')!)![1];
      const [, metadata, file] = text!.split(`--${boundary}`);
      const { name, parents } = JSON.parse(metadata.split('\r\n\r\n')[1]);
      expect(parents).toEqual(['folder']);
      const content = file.slice(file.indexOf('\r\n\r\n') + 4, -2);
      return add(
        name,
        Uint8Array.from(content, (char) => char.charCodeAt(0))
      );
    }
    if (method === 'POST') {
      drive.hasFolder = true;
      return json(folder);
    }
    if (!id) {
      const all = [...(drive.hasFolder ? [folder] : []), ...[...items.values()].map(toItem)];
      const start = Number(url.searchParams.get('pageToken') ?? 0);
      return json({
        files: all.slice(start, start + 50),
        ...(start + 50 < all.length && { nextPageToken: `${start + 50}` }),
      });
    }
    const file = items.get(id);
    if (!file) return json({}, 404);
    if (upload === 'media') {
      drive.writes++;
      Object.assign(file, { data, modified: Date.now() });
      return json(toItem(file));
    }
    if (method === 'PATCH') {
      expect(JSON.parse(text!)).toEqual({ trashed: true });
      items.delete(id);
      return json({ id });
    }
    drive.reads++;
    return new Response(file.data);
  };
  return Object.assign(drive, { kind: 'Google Drive' as const, fetch });
};

/** Of the modules that the computer uses, as each has its own. */
const openerOf = async (kind: Kind) =>
  kind === 'OneDrive' ? (await import('./oneDrive')).openOneDrive : (await import('./googleDrive')).openGoogleDrive;

const CLOUDS = ['OneDrive', 'Google Drive'] as const;
type Kind = typeof CLOUDS[number];
type Drive = ReturnType<typeof createOneDrive> | ReturnType<typeof createGoogleDrive>;
const createDrive = (kind: Kind, random?: () => number): Drive =>
  kind === 'OneDrive' ? createOneDrive(random) : createGoogleDrive(random);

/** A computer with a browser of its own, and its copy of the folder, or a cloud. */
const createComputer = async (name: string, files: Files, drive?: Drive) => {
  vi.resetModules();
  globalThis.indexedDB = new IDBFactory();
  const db = await import('@db/index');
  const { sync } = await import('./sync');
  const { openFolder } = await import('./syncStorage');
  const openCloud = drive && (await openerOf(drive.kind));
  const known: CloudFiles = {};
  const { createBackup, parseBackup } = await import('./backup');
  // Opens the database of this computer, before the next one gets another.
  await db.initWorkspace([]);

  return {
    name,
    files,
    db,
    sync: async (options?: { isJoining?: boolean }) => {
      if (drive) {
        vi.stubGlobal('fetch', drive.fetch);
        const storage = openCloud!(async () => 'good', known);
        return sync({ storage, device: name, isCareful: true, ...options }, await storage.list());
      }
      const storage = await openFolder(toFolder(files));
      return sync({ storage, device: name }, await storage.list());
    },
    check: async () => void parseBackup(createBackup(await db.readBackupData())),
    edit: async (id: string, content: string) => {
      const page = (await db.loadWorkspace()).pages.find((item) => item.id === id)!;
      return db.savePage({ ...page, content });
    },
    /** Everything that has to be the same everywhere. */
    content: async () => {
      const { spaces, pages, notes, noteGroups } = await db.loadWorkspace();
      const clean = (row: object) =>
        JSON.parse(
          JSON.stringify({ ...row, revision: 0, hasOriginal: false }, (_, value) =>
            value === null || value === false ? undefined : value
          )
        );
      return [...spaces, ...pages, ...notes, ...noteGroups].map(clean).sort((a, b) => (a.id < b.id ? -1 : 1));
    },
  };
};
type Computer = Awaited<ReturnType<typeof createComputer>>;

/** Two computers with the same folder, and one page that both have. */
const createPair = async (drive?: Drive) => {
  const files: Files = new Map();
  const a = await createComputer('a', files, drive);
  const b = await createComputer('b', files, drive);
  const spaceId = (await a.db.loadWorkspace()).spaces[0].id;
  const page = (await a.db.createPages({ spaceId, parentId: null }, [{ title: 'P', content: 'start' }])).pages![0];
  await a.sync();
  await b.sync();
  return { a, b, files, spaceId, page };
};

const settle = async (...computers: Computer[]) => {
  for (let i = 0; i < 4; i++) for (const computer of computers) await computer.sync();
  const [first, ...others] = await Promise.all(computers.map((computer) => computer.content()));
  others.forEach((other) => expect(other).toEqual(first));
};
const texts = async ({ db }: Computer) => (await db.loadWorkspace()).pages.map(({ content }) => content).sort();
const find = async ({ db }: Computer, id: string) => (await db.loadWorkspace()).pages.find((page) => page.id === id)!;

test('a new browser takes over what there is, without its own empty space', async () => {
  const { a, b, files } = await createPair();

  expect(await b.content()).toEqual(await a.content());
  expect((await b.db.loadWorkspace()).spaces).toHaveLength(1);
  const before = [...files.keys()];
  expect(await a.sync()).toEqual({ copies: 0, waiting: 0 });
  await b.sync();
  expect([...files.keys()]).toEqual(before);
});

test('changes of different things come together', async () => {
  const { a, b, page } = await createPair();
  const comment = { text: 'hm', quote: '', before: '', createdAt: 1 };
  await a.edit(page.id, 'from a');
  await a.db.updateDetails(page.id, { comments: [{ id: 'ca', ...comment }] });
  await b.db.updateDetails(page.id, { tags: ['x'], comments: [{ id: 'cb', ...comment, createdAt: 2 }] });
  await settle(a, b);

  const result = await find(b, page.id);
  expect(result).toMatchObject({ content: 'from a', tags: ['x'] });
  expect(result.comments!.map(({ id }) => id)).toEqual(['ca', 'cb']);
  expect(await texts(a)).toHaveLength(1);

  await a.db.updateDetails(page.id, { comments: [], tags: [] });
  await settle(a, b);
  expect((await find(b, page.id)).comments ?? []).toEqual([]);
});

test('a text that was changed in two places is kept twice, once', async () => {
  const { a, b, page, spaceId } = await createPair();
  const note = { id: 'n', spaceId, groupId: null, content: 'n', x: 0, y: 0, width: 9, raisedAt: 1 } as Note;
  await a.db.addNotes([{ ...note, createdAt: 1, updatedAt: 1 }]);
  await settle(a, b);
  for (const computer of [a, b]) {
    await computer.edit(page.id, `from ${computer.name}`);
    await computer.db.saveNote({ ...note, content: `note ${computer.name}` }, 'n');
  }
  await settle(a, b);

  expect(await texts(a)).toEqual(['from a', 'from b']);
  expect((await a.db.loadWorkspace()).pages.filter(({ title }) => title === 'P (conflicting copy)')).toHaveLength(1);
  expect((await b.db.loadWorkspace()).notes.map(({ content }) => content).sort()).toEqual(['note a', 'note b']);

  // One after the other is not a conflict, whatever the clocks say.
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  await b.edit(page.id, 'later');
  vi.restoreAllMocks();
  await settle(b, a);
  expect(await texts(a)).toContain('later');
  expect(await texts(a)).toHaveLength(2);
});

test('deletes what was deleted, but not what was changed after that', async () => {
  const { a, b, page, spaceId } = await createPair();
  const other = (await a.db.createPages({ spaceId, parentId: page.id }, [{ title: 'C', content: 'child' }])).pages![0];
  await settle(a, b);
  await a.db.trashPages([page.id]);
  await a.db.purge([page.id]);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await b.edit(other.id, 'changed');
  await settle(a, b);

  expect(await texts(a)).toEqual(['changed']);
  expect((await find(a, other.id)).parentId).toBeNull();
});

test.each(['a folder', ...CLOUDS])('%s: a space stays when each device deleted the one of the other', async (kind) => {
  const { a, b, spaceId } = await createPair(kind === 'a folder' ? undefined : createDrive(kind as Kind));
  await a.db.createSpace('second');
  await settle(a, b);
  const second = (await b.db.loadWorkspace()).spaces.find(({ id }) => id !== spaceId)!;
  await a.db.updateSpace(spaceId, { deletedAt: 1 });
  await a.db.purge([spaceId]);
  await b.db.updateSpace(second.id, { deletedAt: 1 });
  await b.db.purge([second.id]);
  await a.db.createPages({ spaceId: second.id, parentId: null }, [{ title: 'Late', content: 'late' }]);
  await settle(a, b);

  expect(await texts(b)).toEqual(['late']);
  expect((await b.db.loadWorkspace()).spaces).toHaveLength(1);
  for (const computer of [a, b]) expect(await computer.sync()).toEqual({ copies: 0, waiting: 0 });
});

test('a locked page leaves no readable text behind', async () => {
  const { a, b, files, page } = await createPair();
  await b.edit(page.id, 'secret');
  await b.edit(page.id, 'secret two');
  await settle(a, b);
  const { revision } = await find(a, page.id);
  const lock = { salt: 's', iterations: 1, iv: 'i', data: 'd', imageIds: [] };
  await a.db.setLock(page.id, revision, { content: '', comments: undefined, lock });
  await settle(a, b);

  expect(await find(b, page.id)).toMatchObject({ content: '', lock });
  expect(await b.db.readVersions(page.id)).toEqual([]);
  expect([...files.values()].map((file) => new TextDecoder().decode(file)).join()).not.toMatch(/secret|start/);
});

test('turning it off, or clearing everything here, deletes nothing elsewhere', async () => {
  const { a, b, page } = await createPair();
  const empty = { spaces: [], pages: [], notes: [], noteGroups: [], originals: [], images: [], versions: [] };
  await b.db.writeBackupData(empty, true);
  await settle(b, a);

  expect((await find(a, page.id)).content).toBe('start');
  expect((await find(b, page.id)).content).toBe('start');
});

test('images go along', async () => {
  const { a, b, page } = await createPair();
  const image = { id: 'pic', name: 'x.png', type: 'image/png', data: new Uint8Array([10, 0, 255, 10]), createdAt: 1 };
  await a.db.addImages([image]);
  await a.edit(page.id, '![](#/image/pic)');
  await settle(a, b);

  expect(await b.db.readImage('pic')).toEqual(image);
});

/** Random numbers that are the same every time. */
const createRandom = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

/** Does one of the things that a user can do. */
const changeSomething = async (computer: Computer, step: number, random: () => number) => {
  const any = <T>(items: T[]) => items[Math.floor(random() * items.length)] as T | undefined;
  const { db } = computer;
  const { spaces, pages, notes, noteGroups } = await db.loadWorkspace();
  const page = any(pages);
  const space = any(spaces.filter((item) => !item.deletedAt));
  const inSpace = pages.filter((item) => item.spaceId === space?.id);
  const actions: (() => Promise<unknown> | undefined)[] = [
    () => space && db.createPages({ spaceId: space.id, parentId: null }, [{ title: `t${step}`, content: 'x' }]),
    () => page && computer.edit(page.id, `text ${step}`),
    () => page && computer.edit(page.id, `text ${step}`),
    () => space && page && db.movePages([page.id], { spaceId: space.id, parentId: any(inSpace)?.id ?? null }, null),
    () => space && page && db.movePages([page.id], { spaceId: space.id, parentId: any(inSpace)?.id ?? null }, null),
    () => page && db.trashPages([page.id]),
    () => page && db.restorePage(page.id),
    () => db.purge([...pages, ...spaces].filter((item) => item.deletedAt).map(({ id }) => id)),
    () => page && db.updateDetails(page.id, { tags: [`g${step}`] }),
    () => db.createSpace(`s${step}`),
    () => (spaces.length > 2 && space ? db.updateSpace(space.id, { deletedAt: Date.now() }) : undefined),
    () =>
      space &&
      db.addNotes(
        [{ id: `n${step}`, spaceId: space.id, content: 'n', x: 1, y: 1, width: 1, raisedAt: 1 } as Note].map(
          (note) => ({ ...note, groupId: any(noteGroups)?.id ?? null, createdAt: 1, updatedAt: 1 })
        )
      ),
    () => any(notes) && db.updateNotes([{ id: any(notes)!.id, x: step }]),
  ];
  // Some moves are refused, such as into itself.
  await any(actions)!()?.catch?.(() => {});
};

test.each(Array.from({ length: 6 }, (_, index) => index + 1))(
  'ends up the same everywhere, in whatever order files arrive (%i)',
  async (seed) => {
    const random = createRandom(seed);
    const any = <T>(items: T[]) => items[Math.floor(random() * items.length)] as T | undefined;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const computers: Computer[] = [];
    for (const name of ['a', 'b', 'c']) computers.push(await createComputer(name, new Map()));

    // What a cloud drive does: files go from one computer to the others one by one, in any order.
    const queue: { to: Files; name: string; data?: Uint8Array }[] = [];
    const sync = async (computer: Computer) => {
      const before = new Map(computer.files);
      await computer.sync();
      computers
        .filter((other) => other !== computer)
        .forEach(({ files: to }) => {
          computer.files.forEach((data, name) => before.get(name) !== data && queue.push({ to, name, data }));
          before.forEach((_, name) => !computer.files.has(name) && queue.push({ to, name }));
        });
    };
    const deliver = (amount: number) => {
      for (let i = 0; i < amount && queue.length; i++) {
        const index = Math.floor(random() * queue.length);
        const { to, name, data } = queue[index];
        // Changes of the same file stay in order.
        const first = queue.findIndex((item) => item.to === to && item.name === name);
        if (first !== index) continue;
        queue.splice(index, 1);
        if (data) to.set(name, data);
        else to.delete(name);
      }
    };

    for (let step = 0; step < 90; step++) {
      const computer = any(computers)!;
      await changeSomething(computer, step, random);
      if (random() < 0.4) await sync(any(computers)!);
      deliver(Math.floor(random() * 6));
      if (step % 15 === 0) for (const item of computers) await item.check();
    }

    for (let round = 0; round < 12; round++) {
      deliver(100_000);
      for (const computer of computers) await sync(computer);
    }
    deliver(100_000);
    expect(queue).toEqual([]);
    for (const computer of computers) expect(await computer.sync()).toEqual({ copies: 0, waiting: 0 });
    for (const computer of computers) await computer.check();
    const [first, second, third] = await Promise.all(computers.map((computer) => computer.content()));
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    vi.restoreAllMocks();
  }
);

test.each(CLOUDS)('%s: has one file for each record, and writes only what changed', async (kind) => {
  const drive = createDrive(kind);
  const { a, b, page } = await createPair(drive);
  const amount = drive.items.size;
  await a.edit(page.id, 'two');
  drive.writes = 0;
  await settle(a, b);

  expect(await texts(b)).toEqual(['two']);
  expect(drive.items.size).toBe(amount);
  expect(drive.writes).toBe(1);
  // Both know all files now.
  drive.reads = 0;
  await settle(a, b);
  expect([drive.writes, drive.reads]).toEqual([1, 0]);
});

test.each(CLOUDS)('%s: reads many files, and images', async (kind) => {
  const drive = createDrive(kind);
  const { a, b, spaceId } = await createPair(drive);
  const pages = Array.from({ length: 120 }, (_, i) => ({ title: `t${i}`, content: i ? 'x' : '![](#/image/pic)' }));
  const image = { id: 'pic', name: 'x.png', type: 'image/png', data: new Uint8Array([10, 0, 255, 10]), createdAt: 1 };
  await a.db.addImages([image]);
  await a.db.createPages({ spaceId, parentId: null }, pages);
  await settle(a, b);

  expect((await b.db.loadWorkspace()).pages).toHaveLength(121);
  expect(await b.db.readImage('pic')).toEqual(image);
});

test('OneDrive: gets a file from Microsoft itself once there are no open addresses', async () => {
  const drive = createDrive('OneDrive');
  const { a, b, page } = await createPair(drive);
  drive.answer = (url) => (url.startsWith('https://files.test/') ? new Response('', { status: 401 }) : undefined);
  await a.edit(page.id, 'two');
  await settle(a, b);
  expect(await texts(b)).toEqual(['two']);
});

test.each(CLOUDS)('%s: an emptied folder deletes nothing, and can be filled again', async (kind) => {
  const drive = createDrive(kind);
  const { a, b } = await createPair(drive);
  drive.items.clear();

  await expect(a.sync()).rejects.toMatchObject({ name: 'Empty' });
  await expect(b.sync()).rejects.toMatchObject({ name: 'Empty' });
  expect(await texts(a)).toEqual(['start']);
  expect(drive.items.size).toBe(0);

  await a.db.forgetSync();
  await a.sync();
  await settle(a, b);
  expect(await texts(b)).toEqual(['start']);
});

test.each(CLOUDS)('%s: asks before it puts two collections of pages together', async (kind) => {
  const drive = createDrive(kind);
  const { a } = await createPair(drive);
  const c = await createComputer('c', new Map(), drive);
  const spaceId = (await c.db.loadWorkspace()).spaces[0].id;
  await c.db.createPages({ spaceId, parentId: null }, [{ title: 'C', content: 'mine' }]);
  const before = drive.writes;

  await expect(c.sync()).rejects.toMatchObject({ name: 'Choose' });
  expect(drive.writes).toBe(before);
  expect(await texts(c)).toEqual(['mine']);

  await c.sync({ isJoining: true });
  await settle(a, c);
  expect(await texts(a)).toEqual(['mine', 'start']);
});

test.each(CLOUDS)(
  '%s: what is here stays when the cloud is used instead, and removing it here deletes nothing there',
  async (kind) => {
    const drive = createDrive(kind);
    const { a, b } = await createPair(drive);
    await b.db.clearWorkspace(false);
    await settle(b, a);
    expect(await texts(a)).toEqual(['start']);
    expect(await texts(b)).toEqual(['start']);
  }
);

test.each(CLOUDS)('%s: goes on where it stopped when the connection is lost', async (kind) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const drive = createDrive(kind);
  const { a, b, spaceId } = await createPair(drive);
  const pages = Array.from({ length: 60 }, (_, i) => ({ title: `t${i}`, content: 'x' }));
  await a.db.createPages({ spaceId, parentId: null }, pages);
  let left = 30;
  const loseConnection = () => {
    if (left-- <= 0) throw new TypeError('Failed to fetch');
    return undefined;
  };

  drive.answer = loseConnection;
  expect((await a.sync()).problem).toMatchObject({ name: 'Offline' });
  drive.answer = undefined;
  await a.sync();
  left = 30;
  drive.answer = loseConnection;
  const { problem, change } = await b.sync();
  expect(problem).toMatchObject({ name: 'Offline' });
  expect(change!.pages!.length).toBeGreaterThan(0);
  await expect(b.sync()).rejects.toMatchObject({ name: 'Offline' });
  drive.answer = undefined;
  await settle(a, b);
  expect(await texts(b)).toHaveLength(61);
  vi.restoreAllMocks();
});

const toGoogleError = (reason: string) => ({ error: { errors: [{ reason }] } });

test.each([
  ['OneDrive', 'Full', 507, {}],
  ['OneDrive', 'Full', 413, { error: { code: 'quotaLimitReached' } }],
  ['OneDrive', 'SignIn', 401, {}],
  ['OneDrive', 'NoAccess', 403, {}],
  ['Google Drive', 'Full', 403, toGoogleError('storageQuotaExceeded')],
  ['Google Drive', 'SignIn', 401, {}],
  ['Google Drive', 'NoAccess', 403, toGoogleError('appNotAuthorizedToFile')],
] as const)('%s: tells what is wrong (%s, %i)', async (kind, name, status, body) => {
  const drive = createDrive(kind);
  const { a, page } = await createPair(drive);
  await a.edit(page.id, 'two');
  drive.answer = (url) =>
    /\/content$|uploadType/.test(url) ? new Response(JSON.stringify(body), { status }) : undefined;
  expect((await a.sync()).problem).toMatchObject({ name });
  drive.answer = undefined;
  await a.sync();
  expect(await texts(a)).toEqual(['two']);
});

test.each(CLOUDS)('%s: the settings of all devices come together', async (kind) => {
  const drive = createDrive(kind);
  vi.stubGlobal('fetch', drive.fetch);
  const open = await openerOf(kind);
  const { syncSettings } = await import('./syncSettings');
  const a = open(async () => 'good', {});
  const b = open(async () => 'good', {});
  const older = { colorMode: { v: 'light', t: 1 }, lastSpace: { v: 's', t: 9 } };
  const newer = { colorMode: { v: 'dark', t: 5 } };
  const both = { ...older, ...newer };

  expect(await syncSettings(a, await a.list(), older)).toBeUndefined();
  expect(await syncSettings(b, await b.list(), newer)).toEqual(both);
  expect(await syncSettings(a, await a.list(), older)).toEqual(both);
  drive.writes = drive.reads = 0;
  expect(await syncSettings(a, await a.list(), both)).toBeUndefined();
  expect([drive.writes, drive.reads]).toEqual([0, 0]);
});

test.each(CLOUDS.flatMap((kind) => Array.from({ length: 6 }, (_, index) => [kind, index + 1] as const)))(
  '%s: ends up the same everywhere, also when several write at once (%i)',
  async (kind, seed) => {
    const random = createRandom(seed * 7919);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const drive = createDrive(kind, random);
    const computers: Computer[] = [];
    for (const name of ['a', 'b', 'c']) computers.push(await createComputer(name, new Map(), drive));
    const sync = (computer: Computer) => computer.sync({ isJoining: true });

    for (let step = 0; step < 90; step++) {
      await changeSomething(computers[Math.floor(random() * 3)], step, random);
      const syncing = computers.filter(() => random() < 0.25).map(sync);
      // Someone goes on writing in the meantime.
      if (random() < 0.5) await changeSomething(computers[Math.floor(random() * 3)], step, random);
      await Promise.all(syncing);
      if (step % 15 === 0) for (const item of computers) await item.check();
    }

    for (let round = 0; round < 8; round++) for (const computer of computers) await sync(computer);
    drive.writes = 0;
    for (const computer of computers) expect(await sync(computer)).toEqual({ copies: 0, waiting: 0 });
    expect(drive.writes).toBe(0);
    for (const computer of computers) await computer.check();
    const [first, second, third] = await Promise.all(computers.map((computer) => computer.content()));
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    vi.restoreAllMocks();
  }
);

test('Google Drive: puts files with the same name together, and sends a large file', async () => {
  const drive = createDrive('Google Drive');
  const { a, b, page, spaceId } = await createPair(drive);
  const name = `${page.id}.json`;
  const old = [...(drive.items as Map<string, { name: string; created: number }>).values()].find(
    (item) => item.name === name
  )!;
  await a.edit(page.id, 'two');
  await settle(a, b);
  // As when a second device had not seen it yet.
  drive.items.set('copy', { ...old, id: 'copy', created: old.created + 1 } as never);
  await settle(a, b);
  expect([...drive.items.values()].filter((item) => 'name' in item && item.name === name)).toHaveLength(1);
  expect(await texts(a)).toEqual(['two']);

  const data = new Uint8Array(6 * 1024 * 1024).fill(7);
  await a.db.addImages([{ id: 'big', name: 'x.png', type: 'image/png', data, createdAt: 1 }]);
  await a.db.createPages({ spaceId, parentId: null }, [{ title: 'Big', content: '![](#/image/big)' }]);
  await settle(a, b);
  expect((await b.db.readImage('big'))?.data.length).toBe(data.length);
});
