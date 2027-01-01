import { DIAGRAM_LANGUAGE } from './diagrams';
import { PAGE_LIST_LANGUAGE } from './pageLists';

/** The languages that are offered for a block of code. Others can be typed, and are kept. */
export const CODE_LANGUAGES: Record<string, string> = {
  txt: 'Plain text',
  '': 'Plain text',
  bash: 'Bash',
  css: 'CSS',
  html: 'HTML',
  js: 'JavaScript',
  json: 'JSON',
  [DIAGRAM_LANGUAGE]: 'Diagram',
  [PAGE_LIST_LANGUAGE]: 'Page list',
  python: 'Python',
  ts: 'TypeScript',
};
