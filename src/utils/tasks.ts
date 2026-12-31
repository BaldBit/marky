import { toPlainText } from './search';

export type Task = { line: number; text: string; isDone: boolean };

const FENCE = /^[\s>]*(`{3,}|~{3,})/;
const TASK = /^([\s>]*(?:[*+-]|\d+[.)])\s+\[)([ xX])(\]\s+)(\S.*)$/;

/** Calls back for every line with a checkbox. Code can have text that only looks like one. */
const visitTasks = (lines: string[], visit: (match: RegExpExecArray, line: number) => void) => {
  let fence = '';
  lines.forEach((line, index) => {
    const marker = FENCE.exec(line)?.[1];
    if (marker && !fence) fence = marker;
    else if (fence) {
      if (marker?.startsWith(fence)) fence = '';
    } else {
      const match = TASK.exec(line);
      if (match) visit(match, index);
    }
  });
};

export const findTasks = (markdown: string): Task[] => {
  const tasks: Task[] = [];
  visitTasks(markdown.split('\n'), ([, , mark, , text], line) =>
    tasks.push({ line, text: toPlainText(text), isDone: mark !== ' ' })
  );
  return tasks;
};

/** Ticks or clears a checkbox. Returns nothing when the task is no longer at its line. */
export const setTaskDone = (markdown: string, { line, text }: Task, isDone: boolean): string | undefined => {
  const lines = markdown.split('\n');
  let result: string | undefined;
  visitTasks(lines, ([, start, , end, written], index) => {
    if (index !== line || toPlainText(written) !== text) return;
    lines[index] = `${start}${isDone ? 'x' : ' '}${end}${written}`;
    result = lines.join('\n');
  });
  return result;
};
