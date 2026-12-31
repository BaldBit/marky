import { createContext, useContext, useMemo } from 'react';

import { useStore } from '@store';
import { Note, NoteGroup, Space } from '@type/workspace.types';
import { readClipboard, toCopiedContent } from '@utils/clipboard';
import { count } from '@utils/index';
import { findFreeSpot, getLiveNotes, moveToGroup, newNote, toBox, toPage } from '@utils/noteBoard';
import { findTasks, setTaskDone } from '@utils/tasks';

import { navigate, pageUrl } from './useRoute';

/** Opens the editor for a new note, over whatever is on the screen. */
export const NewNoteContext = createContext<(values?: Partial<Note>) => void>(() => undefined);

export const useNewNote = () => useContext(NewNoteContext);

/** The notes and groups of a space, and what can be done with them. */
export const useNotes = (space?: Pick<Space, 'id'>) => {
  const { spaces, notes: allNotes, noteGroups, workspace } = useStore();
  const spaceId = space?.id;
  const notes = useMemo(
    () => getLiveNotes(allNotes, spaces).filter((note) => note.spaceId === spaceId),
    [allNotes, spaces, spaceId]
  );
  const groups = useMemo(() => noteGroups.filter((group) => group.spaceId === spaceId), [noteGroups, spaceId]);

  /** A note that is not stored yet, at a free place unless one is given. */
  const create = (values: Partial<Note> = {}) => {
    const note = newNote(spaceId!, values);
    if (values.x !== undefined) return note;
    const group = groups.find(({ id }) => id === values.groupId);
    if (!group) return { ...note, ...findFreeSpot(toBox(note), notes, groups) };
    const moved = moveToGroup(note, group, notes, groups);
    if (moved.groups.length) workspace.updateNotes([], moved.groups);
    return { ...note, ...moved.note };
  };

  const add = async (content: string, values?: Partial<Note>) => {
    const isAdded = await workspace.addNotes([create({ ...values, content })]);
    if (isAdded) workspace.notify('success', 'Note added');
    return !!isAdded;
  };

  const trash = async (ids: string[]) => {
    const deletedAt = Date.now();
    if (!(await workspace.updateNotes(ids.map((id) => ({ id, deletedAt }))))) return false;
    workspace.notify('success', `${count(ids.length, 'note')} moved to the trash`);
    return true;
  };

  /** Puts notes in a group one by one, so that each finds a place beside those before it. */
  const setGroup = (ids: string[], groupId: string | null) => {
    let current = notes;
    let group = groups.find(({ id }) => id === groupId);
    ids.forEach((id) => {
      const note = current.find((item) => item.id === id);
      if (!note || (note.groupId ?? null) === (group?.id ?? null)) return;
      const moved = moveToGroup(note, group, current, groups);
      current = current.map((item) => (item === note ? { ...item, ...moved.note } : item));
      if (group) group = { ...group, ...(moved.groups[0] as NoteGroup | undefined) };
    });
    return workspace.updateNotes(
      current
        .filter((note) => !notes.includes(note))
        .map(({ id, x, y, groupId, raisedAt }) => ({ id, x, y, groupId, raisedAt })),
      group ? [{ id: group.id, width: group.width, height: group.height }] : []
    );
  };

  /** Makes a page of notes and opens it. The notes go to the trash, as the page has their text now. */
  const makePage = async (chosen: Note[], name?: string) => {
    const [page] = await workspace.createPages({ spaceId: spaceId!, parentId: null }, [toPage(chosen, name)]);
    if (!page) return;
    const deletedAt = Date.now();
    await workspace.updateNotes(chosen.map(({ id }) => ({ id, deletedAt })));
    navigate(pageUrl(page.id));
    workspace.notify('success', `Page made. ${chosen.length === 1 ? 'The note is' : 'The notes are'} in the trash.`);
  };

  /** Makes a note of what was copied last, in any app. */
  const addCopied = async () => {
    try {
      const content = await toCopiedContent(await readClipboard());
      if (content) await add(content);
      else workspace.notify('info', 'There is no text or image to paste');
    } catch (error) {
      console.error(error);
      workspace.notify(
        'error',
        'The browser did not allow reading what was copied. Paste it on the Notes screen instead.'
      );
    }
  };

  const setTask = (note: Note, index: number, isDone: boolean) => {
    const task = findTasks(note.content)[index];
    const content = task && setTaskDone(note.content, task, isDone);
    if (content !== undefined) workspace.saveNote({ ...note, content }, note.content);
  };

  return { notes, groups, create, add, addCopied, trash, setGroup, makePage, setTask };
};

export type Notes = ReturnType<typeof useNotes>;
