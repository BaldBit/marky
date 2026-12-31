import { Change, Comment, Note, NoteGroup, NotesData, Page, Space, WorkspaceData } from '@type/workspace.types';

/** What is stored for a page whose title or content may have unsaved changes. */
export type OpenPage = Page & {
  saved: { title: string; content: string; comments?: Comment[] };
  /** Goes up when the content changes from outside the editor, which then has to load it again. */
  loads: number;
  /** Whether the password of a locked page was given, so that its text is here. It is never stored like that. */
  isUnlocked?: boolean;
};

export type Notice = { severity: 'success' | 'info' | 'warning' | 'error'; message: string };

export type State = {
  status: 'loading' | 'ready' | 'failed';
  spaces: Space[];
  pages: OpenPage[];
  notes: Note[];
  noteGroups: NoteGroup[];
  isSaveFailing: boolean;
  notice: Notice | null;
};

export type Action =
  | { type: 'LOADED'; data: WorkspaceData & NotesData }
  | { type: 'LOAD_FAILED' }
  | { type: 'APPLIED'; change: Change }
  | { type: 'EDITED'; id: string; changes: { title?: string; content?: string; comments?: Comment[] } }
  /** A save finished. `sent` is the page as it was when the save started. */
  | { type: 'SAVED'; sent: Page; stored: Page }
  | { type: 'UNLOCKED'; id: string; content: string; comments?: Comment[] }
  | { type: 'LOCKED'; id: string }
  | { type: 'CONFLICTED'; sent: OpenPage; copy: Page; change: Change }
  | { type: 'SAVE_FAILING'; isFailing: boolean }
  | { type: 'NOTICE'; notice: Notice | null };

export const initialState: State = {
  status: 'loading',
  spaces: [],
  pages: [],
  notes: [],
  noteGroups: [],
  isSaveFailing: false,
  notice: null,
};

export const isModified = ({ title, content, comments, isUnlocked, saved }: OpenPage) =>
  saved.title !== title ||
  saved.content !== content ||
  // Comments are stored at once, except for those that have to be encrypted with the text.
  (!!isUnlocked && saved.comments !== comments);

const open = (page: Page, loads = 0): OpenPage => ({
  ...page,
  saved: { title: page.title, content: page.content, comments: page.comments },
  loads,
});

/** Takes over a stored page, except for the title and content when the ones here are unsaved or newer. */
const merge = (current: OpenPage | undefined, stored: Page): OpenPage => {
  if (!current) return open(stored);

  if (isModified(current) || current.revision > stored.revision) {
    const { title, content, revision, updatedAt, saved, loads, lock, isUnlocked } = current;
    const comments = isUnlocked ? current.comments : stored.comments;
    return { ...stored, title, content, comments, revision, updatedAt, saved, loads, lock, isUnlocked };
  }
  // The stored one has no text to show, but it is still the same.
  if (current.isUnlocked && current.revision === stored.revision) {
    const { content, comments, saved, loads, isUnlocked } = current;
    return { ...stored, content, comments, saved, loads, isUnlocked };
  }

  return open(stored, current.loads + (current.content === stored.content ? 0 : 1));
};

const upsert = <T extends { id: string }>(items: T[], changed: T[]) => {
  const byId = new Map(items.map((item) => [item.id, item]));
  changed.forEach((item) => byId.set(item.id, item));
  return [...byId.values()];
};

const apply = (
  state: State,
  { spaces = [], pages = [], notes = [], noteGroups = [], removedIds = [] }: Change
): State => {
  const removed = new Set(removedIds);
  const current = new Map(state.pages.map((page) => [page.id, page]));

  return {
    ...state,
    spaces: upsert(state.spaces, spaces).filter((space) => !removed.has(space.id)),
    notes: upsert(state.notes, notes).filter((note) => !removed.has(note.id)),
    noteGroups: upsert(state.noteGroups, noteGroups).filter((group) => !removed.has(group.id)),
    pages: upsert(
      state.pages,
      pages.map((page) => merge(current.get(page.id), page))
    )
      // Unsaved changes to a page that was deleted in another tab are kept, and the next save stores them again.
      .filter((page) => !removed.has(page.id) || isModified(page)),
  };
};

const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'LOADED': {
      const { spaces, pages, notes, noteGroups } = action.data;
      const ids = new Set([...spaces, ...pages, ...notes, ...noteGroups].map((item) => item.id));
      const removedIds = [...state.spaces, ...state.pages, ...state.notes, ...state.noteGroups]
        .map((item) => item.id)
        .filter((id) => !ids.has(id));

      return { ...apply(state, { spaces, pages, notes, noteGroups, removedIds }), status: 'ready' };
    }
    case 'LOAD_FAILED':
      return { ...state, status: 'failed' };
    case 'APPLIED':
      return apply(state, action.change);
    case 'EDITED':
      return {
        ...state,
        pages: state.pages.map((page) => (page.id === action.id ? { ...page, ...action.changes } : page)),
      };
    case 'UNLOCKED':
      return {
        ...state,
        pages: state.pages.map((page) => {
          if (page.id !== action.id) return page;
          const { content, comments } = action;
          const saved = { title: page.saved.title, content, comments };
          return { ...page, content, comments, saved, isUnlocked: true, loads: page.loads + 1 };
        }),
      };
    case 'LOCKED':
      return {
        ...state,
        pages: state.pages.map((page) => {
          if (page.id !== action.id) return page;
          const saved = { title: page.saved.title, content: '' };
          return { ...page, content: '', comments: undefined, saved, isUnlocked: false };
        }),
      };
    case 'SAVED': {
      const { sent, stored } = action;

      return {
        ...state,
        pages: state.pages.map((page) =>
          page.id === stored.id
            ? {
                ...page,
                lock: stored.lock,
                revision: stored.revision,
                updatedAt: stored.updatedAt,
                // What was sent, not what is here now, so that edits made during the save still count as unsaved.
                saved: { title: sent.title, content: sent.content, comments: sent.comments },
              }
            : page
        ),
      };
    }
    case 'CONFLICTED': {
      const { sent, copy, change } = action;
      const latest = state.pages.find((page) => page.id === sent.id) ?? sent;
      const next = apply({ ...state, pages: state.pages.filter((page) => page.id !== sent.id) }, change);

      return {
        ...next,
        pages: next.pages.map((page) => {
          // Edits made during the save belong to the version that became the copy.
          if (page.id === copy.id) {
            const { content, comments, isUnlocked } = latest;
            const saved = { ...page.saved, content: sent.content, comments: sent.comments };
            return isUnlocked ? { ...page, content, comments, saved, isUnlocked } : { ...page, content };
          }
          return page.id === sent.id ? { ...page, loads: latest.loads + 1 } : page;
        }),
      };
    }
    case 'SAVE_FAILING':
      return { ...state, isSaveFailing: action.isFailing };
    case 'NOTICE':
      return { ...state, notice: action.notice };
  }
};

export default reducer;
