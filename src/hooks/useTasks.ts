import { useMemo, useState } from 'react';

import { useStore } from '@store';
import { Note, Space } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { getLiveNotes, getNoteTitle } from '@utils/noteBoard';
import { getLivePages, getPath } from '@utils/pageTree';
import { findTasks, setTaskDone, setTaskDue, Task } from '@utils/tasks';

import { noteUrl, pageUrl } from './useRoute';

/** The page or note that a task is in. */
export type TaskSource = {
  id: string;
  title: string;
  icon?: string;
  url: string;
  /** Says where it is. */
  path: string;
  content: string;
  updatedAt: number;
  /** Set for a note. */
  note?: Note;
};
export type TaskItem = { source: TaskSource; task: Task };
export type TaskScope = 'space' | 'all';

export const getTaskKey = ({ source, task }: TaskItem) => `${source.id}:${task.line}:${task.text}`;

/** The open tasks of a space or of all, and what can be changed about them. That changes their page or note. */
export const useTasks = (scope: TaskScope, space?: Space) => {
  const { spaces, pages, notes, workspace } = useStore();
  // What was ticked here stays in the list, so that a mistake can be undone.
  const [ticked, setTicked] = useState<string[]>([]);

  const items = useMemo(() => {
    const isInScope = ({ spaceId }: { spaceId: string }) => scope === 'all' || spaceId === space?.id;
    const inPages = getLivePages({ spaces, pages })
      // The checkboxes of a template are there to be copied.
      .filter((page) => !page.isTemplate && isInScope(page))
      .map((page): TaskSource => {
        const { id, icon, content, updatedAt } = page;
        const path = scope === 'all' ? getPath({ spaces, pages }, page) : '';
        return { id, title: getTitle(page), icon, url: pageUrl(id), path, content, updatedAt };
      });
    const inNotes = getLiveNotes(notes, spaces)
      .filter(isInScope)
      .map((note): TaskSource => {
        const { id, content, updatedAt } = note;
        const path = `${spaces.find((item) => item.id === note.spaceId)?.name} / Notes`;
        return { id, title: `Note: ${getNoteTitle(note)}`, url: noteUrl(id), path, content, updatedAt, note };
      });

    return [...inPages, ...inNotes]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .flatMap((source) => findTasks(source.content).map((task) => ({ source, task })))
      .filter((item) => !item.task.isDone || ticked.includes(getTaskKey(item)));
  }, [spaces, pages, notes, scope, space?.id, ticked]);

  const change = ({ id, content: base, note }: TaskSource, content: string) => {
    if (note) workspace.saveNote({ ...note, content }, base);
    else workspace.editPage(id, { content });
  };

  const setDone = (item: TaskItem, isDone: boolean) => {
    const content = setTaskDone(item.source.content, item.task, isDone);
    if (content === undefined) return;
    if (isDone) setTicked([...ticked, getTaskKey(item)]);
    change(item.source, content);
  };

  const setDue = ({ source, task }: TaskItem, day: string) => {
    const content = setTaskDue(source.content, task, day);
    if (content !== undefined) change(source, content);
  };

  return { items, setDone, setDue };
};
