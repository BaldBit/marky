import { createCodeTracker } from './code';
import { toPlainText } from './search';

export type Task = {
  line: number;
  /** As it is in the page. */
  written: string;
  text: string;
  isDone: boolean;
  /** A day, such as "2026-01-31". */
  due?: string;
};

const TASK = /^([\s>]*(?:[*+-]|\d+[.)])\s+\[)([ xX])(\]\s+)(\S.*)$/;
/** Written the way that other apps for Markdown tasks do it. */
const DUE = /\s*📅\uFE0F?\s*(\d{4}-\d{2}-\d{2})/u;

/** Calls back for every line with a checkbox. Code can have text that only looks like one. */
const visitTasks = (lines: string[], visit: (match: RegExpExecArray, line: number) => void) => {
  const isCode = createCodeTracker();
  lines.forEach((line, index) => {
    const match = isCode(line) ? null : TASK.exec(line);
    if (match) visit(match, index);
  });
};

export const findTasks = (markdown: string): Task[] => {
  const tasks: Task[] = [];
  visitTasks(markdown.split('\n'), ([, , mark, , written], line) => {
    const due = DUE.exec(written)?.[1];
    tasks.push({
      line,
      written,
      text: toPlainText(written.replace(DUE, '')),
      isDone: mark !== ' ',
      // Something like the 31st of June is no day.
      due: due && !Number.isNaN(Date.parse(due)) ? due : undefined,
    });
  });
  return tasks;
};

/** Changes a task. Returns nothing when it is no longer at its line. */
const changeTask = (
  markdown: string,
  task: Task,
  change: (mark: string, written: string) => [mark: string, written: string]
): string | undefined => {
  const lines = markdown.split('\n');
  let result: string | undefined;
  visitTasks(lines, ([, start, mark, end, written], index) => {
    if (index !== task.line || written !== task.written) return;
    const [newMark, newWritten] = change(mark, written);
    lines[index] = start + newMark + end + newWritten;
    result = lines.join('\n');
  });
  return result;
};

export const setTaskDone = (markdown: string, task: Task, isDone: boolean) =>
  changeTask(markdown, task, (_, written) => [isDone ? 'x' : ' ', written]);

/** The mark for a day, which goes in the text of a task. */
export const toDueMark = (day: string) => `📅 ${day}`;

export const setTaskDue = (markdown: string, task: Task, day: string) =>
  changeTask(markdown, task, (mark, written) => {
    const rest = written.replace(DUE, '');
    return [mark, day ? `${rest.trimEnd()} ${toDueMark(day)}` : rest];
  });

/** A day in the time zone of this device, some days from now. */
export const getDay = (fromNow = 0, now = new Date()) => {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + fromNow);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
};

export type DueGroup = 'Overdue' | 'Today' | 'Next 7 days' | 'Later' | 'No date';

export const DUE_GROUPS: DueGroup[] = ['Overdue', 'Today', 'Next 7 days', 'Later', 'No date'];

export const getDueGroup = ({ due }: Pick<Task, 'due'>, now?: Date): DueGroup => {
  if (!due) return 'No date';
  const today = getDay(0, now);
  if (due < today) return 'Overdue';
  if (due === today) return 'Today';
  return due <= getDay(7, now) ? 'Next 7 days' : 'Later';
};
