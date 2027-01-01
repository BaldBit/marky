import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { MAX_SAVE_DELAY, SAVE_DELAY, SAVE_RETRY_DELAY, UNUSED_IMAGE_AGE } from '@constants/index';
import * as db from '@db/index';
import { navigate } from '@hooks/useRoute';
import {
  BackupData,
  Change,
  Comment,
  NewPage,
  Note,
  NoteGroup,
  Page,
  PageDetails,
  PageLocation,
  Patch,
  StoredImage,
} from '@type/workspace.types';
import { toCopies } from '@utils/copyPages';
import { readLegacyFiles } from '@utils/legacyFiles';
import { findImageIds, pageLink } from '@utils/links';
import { createLockKey, LockKey, seal, unseal } from '@utils/lock';
import { getChildren } from '@utils/pageTree';

import reducer, { Action, initialState, isModified, Notice, OpenPage, State } from './reducer';

type TabMessage = { change: Change } | { reload: true };

/**
 * Holds the state of this tab. Structural changes are stored first and then shown. Edits to a title or content
 * are shown first, and stored when typing pauses. Other tabs are told about everything that was stored.
 */
class Workspace {
  private state = initialState;
  private saving: Promise<void> | null = null;
  private channel: BroadcastChannel | null = null;
  private hasRequestedPersistence = false;
  /** The keys of the pages that are unlocked. They are only ever here, and gone when the tab closes. */
  private keys = new Map<string, LockKey>();

  constructor(private onChange: (state: State) => void) {}

  private dispatch(action: Action) {
    this.state = reducer(this.state, action);
    this.onChange(this.state);
  }

  private broadcast(message: TabMessage) {
    this.channel?.postMessage(message);
  }

  /** Asks the browser not to clear the pages when it runs low on space. Some browsers ask the user, so do it once. */
  private requestPersistence() {
    if (this.hasRequestedPersistence) return;
    this.hasRequestedPersistence = true;
    navigator.storage?.persist?.().catch(console.error);
  }

  /** Shows a stored change here and in the other tabs. */
  private publish(change: Change) {
    this.dispatch({ type: 'APPLIED', change });
    this.broadcast({ change });
  }

  /** Runs a database operation and tells the user if it fails. Resolves to whether it worked. */
  private async run(operation: () => Promise<Change>): Promise<Change | null> {
    try {
      const change = await operation();
      this.publish(change);
      this.requestPersistence();
      return change;
    } catch (error) {
      console.error(error);
      this.notify('error', `Nothing was changed. ${error instanceof Error ? error.message : ''}`.trim());
      return null;
    }
  }

  private load = async () => {
    try {
      this.dispatch({ type: 'LOADED', data: await db.loadWorkspace() });
    } catch (error) {
      console.error(error);
      if (this.state.status === 'loading') this.dispatch({ type: 'LOAD_FAILED' });
    }
  };

  /** Starts loading and listening to other tabs. Returns a function that stops listening. */
  start() {
    const channel = new BroadcastChannel('marky');
    channel.onmessage = ({ data }: MessageEvent<TabMessage>) => {
      if ('reload' in data) this.load();
      else this.dispatch({ type: 'APPLIED', change: data.change });
    };
    this.channel = channel;

    const handleVisibility = () => {
      // Browsers freeze hidden tabs, so messages may have been missed by the time a tab is shown again.
      if (document.visibilityState === 'visible') this.load();
      else this.save();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    db.initWorkspace(readLegacyFiles()).then(
      async () => {
        await this.load();
        await db.removeUnusedImages(Date.now() - UNUSED_IMAGE_AGE).catch(console.error);
      },
      (error) => {
        console.error(error);
        this.dispatch({ type: 'LOAD_FAILED' });
      }
    );

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      channel.close();
      this.channel = null;
    };
  }

  notify = (severity: Notice['severity'], message: string) =>
    this.dispatch({ type: 'NOTICE', notice: { severity, message } });

  clearNotice = () => this.dispatch({ type: 'NOTICE', notice: null });

  editPage = (id: string, changes: { title?: string; content?: string }) =>
    this.dispatch({ type: 'EDITED', id, changes });

  /** Stores every unsaved title and content. Resolves to whether all of it is stored. */
  save = async () => {
    // Saves run one after another, because each needs the revision that the one before it stored.
    while (this.saving) await this.saving;
    this.saving = this.saveModified();
    await this.saving;
    this.saving = null;

    return !this.state.pages.some(isModified);
  };

  /** What is stored of a page. The text of a locked one is encrypted first. */
  private async toStored({ saved: _saved, loads: _loads, isUnlocked, ...page }: OpenPage): Promise<Page> {
    if (!isUnlocked) return page;

    const key = this.keys.get(page.id);
    if (!key) throw new Error('The key of a locked page is gone');
    const { content, comments } = page;
    return {
      ...page,
      content: '',
      comments: undefined,
      lock: await seal({ content, comments }, key, findImageIds(content)),
    };
  }

  private async saveModified() {
    try {
      for (const sent of this.state.pages.filter(isModified)) {
        const { change, copy } = await db.savePage(await this.toStored(sent));

        if (copy) {
          const key = this.keys.get(sent.id);
          if (key && copy.lock) this.keys.set(copy.id, key);
          this.dispatch({ type: 'CONFLICTED', sent, copy, change });
          // It can also be one of two that are side by side.
          if (window.location.hash.split('/').includes(sent.id)) {
            navigate(window.location.hash.replace(sent.id, copy.id));
          }
          this.notify('warning', `This page was changed in another tab. Your version was kept as “${copy.title}”.`);
        } else {
          this.dispatch({ type: 'SAVED', sent, stored: change.pages![0] });
        }
        this.broadcast({ change });
      }
      if (this.state.isSaveFailing) this.dispatch({ type: 'SAVE_FAILING', isFailing: false });
    } catch (error) {
      console.error(error);
      if (this.state.isSaveFailing) return;
      this.dispatch({ type: 'SAVE_FAILING', isFailing: true });
      this.notify(
        'error',
        'Could not save: the browser storage is full or blocked. Copy or export your page to keep it.'
      );
    }
  }

  createPages = async (location: PageLocation, pages: NewPage[], images?: StoredImage[]) =>
    (await this.run(() => db.createPages(location, pages, images)))?.pages ?? [];

  updateDetails = (id: string, details: PageDetails) => this.run(() => db.updateDetails(id, details));

  /** Comments on a locked page are encrypted with its text, so they are saved like it. */
  setComments = (id: string, comments: Comment[]) => {
    if (!this.find(id)?.isUnlocked) return this.updateDetails(id, { comments });
    this.dispatch({ type: 'EDITED', id, changes: { comments } });
    return this.save();
  };

  updateStatuses = (spaceId: string, statuses: string[], renamed?: { from: string; to?: string }) =>
    this.run(() => db.updateStatuses(spaceId, statuses, renamed));

  private find(id: string) {
    return this.state.pages.find((page) => page.id === id);
  }

  /** Encrypts a page with a password. After this it has to be unlocked to be read. */
  addPassword = async (id: string, password: string) => {
    const key = await createLockKey(password);
    return this.run(async () => {
      if (!(await this.save())) throw new Error('There are unsaved changes that could not be saved');
      const page = this.find(id);
      if (!page || page.lock) throw new Error('This page was changed in another tab');
      const { content, comments, revision } = page;
      const lock = await seal({ content, comments }, key, findImageIds(content));
      return db.setLock(id, revision, { content: '', comments: undefined, lock });
    });
  };

  /** Decrypts a page in this tab, until it is locked again or the tab closes. Fails when the password is wrong. */
  unlock = async (id: string, password: string) => {
    const page = this.find(id);
    if (!page?.lock || page.isUnlocked) return;
    const { content, comments, key } = await unseal(page.lock, password);
    // It may have been saved in another tab in the meantime.
    if (this.find(id)?.lock !== page.lock) throw new Error('This page was changed in another tab. Try again.');
    this.keys.set(id, key);
    this.dispatch({ type: 'UNLOCKED', id, content, comments });
  };

  lockAgain = async (id: string) => {
    if (!(await this.save())) return this.notify('error', 'Not locked yet, because the page could not be saved');
    this.keys.delete(id);
    this.dispatch({ type: 'LOCKED', id });
  };

  /** Stores an unlocked page as readable again. */
  removePassword = (id: string) =>
    this.run(async () => {
      if (!(await this.save())) throw new Error('There are unsaved changes that could not be saved');
      const page = this.find(id);
      if (!page?.isUnlocked) throw new Error('The page is locked');
      const { content, comments, revision } = page;
      const change = await db.setLock(id, revision, { content, comments, lock: undefined });
      this.keys.delete(id);
      return change;
    });

  /** What is typed is stored first, so that it becomes a version too. */
  restoreVersion = async (id: string, createdAt: number) =>
    (await this.save()) ? this.run(() => db.restoreVersion(id, createdAt)) : null;

  movePages = (ids: string[], target: PageLocation, beforeId: string | null) =>
    this.run(() => db.movePages(ids, target, beforeId));

  trashPages = (ids: string[]) => this.run(() => db.trashPages(ids));

  addTags = (ids: string[], tags: string[]) => this.run(() => db.addTags(ids, tags));

  /** Changes the text of pages from outside the editor. The function gets each page as it is once all is saved. */
  rewritePages = (ids: string[], rewrite: (content: string) => string) =>
    this.run(async () => {
      if (!(await this.save())) throw new Error('There are unsaved changes that could not be saved');
      const pages = this.state.pages.filter((page) => ids.includes(page.id) && !page.lock);
      return db.rewritePages(
        pages
          .map(({ id, revision, content }) => ({ id, revision, content: rewrite(content) }))
          .filter(({ content }, index) => content !== pages[index].content)
      );
    });

  /** Copies a page to right after it. */
  duplicatePage = async (id: string, withSubpages: boolean) => {
    if (!(await this.save())) return this.notify('error', 'Not copied, because the page could not be saved');
    const page = this.find(id);
    if (!page) return;
    const { spaceId } = page;
    const siblings = [...getChildren(this.state.pages, spaceId).values()].find((level) => level.includes(page)) ?? [];
    const parentId = siblings.length && this.find(page.parentId ?? '') ? page.parentId : null;
    const next = siblings[siblings.indexOf(page) + 1];
    const [copy] = await this.createPages({ spaceId, parentId }, toCopies(this.state.pages, page, withSubpages));
    if (copy && next) await this.movePages([copy.id], { spaceId, parentId }, next.id);
    return copy;
  };

  addNotes = (notes: Note[], groups?: NoteGroup[]) => this.run(() => db.addNotes(notes, groups));

  updateNotes = (notes: Patch<Note>[], groups?: Patch<NoteGroup>[]) => this.run(() => db.updateNotes(notes, groups));

  /** Stores the text of a note, which was `base` before. Resolves to the note that has it, or nothing if that failed. */
  saveNote = async (note: Note, base: string | null) => {
    const stored = (await this.run(() => db.saveNote(note, base)))?.notes?.[0];
    if (stored && stored.id !== note.id) {
      this.notify('warning', 'This note was changed in another tab. Your version was kept as a new note.');
    }
    return stored;
  };

  removeNoteGroup = (id: string) => this.run(() => db.removeNoteGroup(id));

  restorePage = (id: string) => this.run(() => db.restorePage(id));

  createSpace = async (name: string) => (await this.run(() => db.createSpace(name)))?.spaces?.[0];

  renameSpace = (id: string, name: string) => this.run(() => db.updateSpace(id, { name }));

  trashSpace = (id: string) => this.run(() => db.updateSpace(id, { deletedAt: Date.now() }));

  restoreSpace = (id: string) => this.run(() => db.updateSpace(id, { deletedAt: undefined }));

  purge = (ids: string[]) => this.run(() => db.purge(ids));

  restoreBackup = async (data: BackupData, replace: boolean) => {
    // What is unsaved now belongs to the data that is replaced, and must not come back afterwards.
    if (replace && !(await this.save())) throw new Error('There are unsaved changes that could not be saved');
    await db.writeBackupData(data, replace);
    await this.load();
    this.broadcast({ reload: true });
  };

  /** Removes everything from this browser, and nothing from the cloud. Can stop using the cloud along with it. */
  removeAll = async (isLeavingCloud: boolean) => {
    if (!(await this.save())) throw new Error('There are unsaved changes that could not be saved');
    await db.clearWorkspace(isLeavingCloud);
    navigate('#/');
    await this.load();
    this.broadcast({ reload: true });
  };

  /** Adds a space with something to try for every feature, and opens it. */
  addExampleSpace = async () => {
    try {
      // Loaded only when it is asked for, because few people need it more than once.
      const [{ createExampleSpace }, { withNewIds }] = await Promise.all([
        import('@utils/exampleSpace'),
        import('@utils/backup'),
      ]);
      const data = withNewIds(await createExampleSpace());
      await this.restoreBackup(data, false);
      navigate(pageLink(data.pages[0].id));
      this.notify('success', 'Example space added');
    } catch (error) {
      console.error(error);
      this.notify('error', `Nothing was added. ${error instanceof Error ? error.message : ''}`.trim());
    }
  };
}

const StoreContext = createContext<(State & { workspace: Workspace }) | null>(null);

/** Saves when typing pauses, and asks for confirmation before the page closes with unsaved changes. */
const useAutoSave = ({ pages, isSaveFailing }: State, workspace: Workspace) => {
  const hasChanges = pages.some(isModified);
  const unsavedSince = useRef<number | null>(null);

  useEffect(() => {
    if (!hasChanges) {
      unsavedSince.current = null;
      return;
    }

    unsavedSince.current ??= Date.now();
    const timeLeft = unsavedSince.current + MAX_SAVE_DELAY - Date.now();
    const save = () => {
      unsavedSince.current = null;
      workspace.save();
    };

    if (isSaveFailing) {
      const interval = setInterval(save, SAVE_RETRY_DELAY);
      return () => clearInterval(interval);
    }
    const timeout = setTimeout(save, Math.max(0, Math.min(SAVE_DELAY, timeLeft)));
    return () => clearTimeout(timeout);
  }, [pages, hasChanges, isSaveFailing, workspace]);

  useEffect(() => {
    if (!hasChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      workspace.save();
      event.preventDefault();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasChanges, workspace]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') {
        return;
      }

      event.preventDefault();
      workspace.save();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [workspace]);
};

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState(initialState);
  const [workspace] = useState(() => new Workspace(setState));

  useEffect(() => workspace.start(), [workspace]);
  useAutoSave(state, workspace);

  const value = useMemo(() => ({ ...state, workspace }), [state, workspace]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
