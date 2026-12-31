import { createCodeTracker } from './code';

/** Writes a title so that it reads the same as HTML and as Markdown, which apps disagree about inside HTML. */
export const toSummary = (title: string) => title.replace(/[&<>*_`[\]{}\\~]/g, (char) => `&#${char.charCodeAt(0)};`);

/** The editor can only read a summary that is on a line of its own. */
export const prepareSections = (markdown: string) => {
  const isCode = createCodeTracker();
  return markdown
    .split('\n')
    .map((line) => (isCode(line) ? line : line.replace(/^([ \t]*<details\b[^>]*>)[ \t]*(?=<summary\b)/i, '$1\n')))
    .join('\n');
};
