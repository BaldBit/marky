import { Completion, CompletionContext, CompletionResult, pickedCompletion } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { EditorView } from '@codemirror/view';

import { CODE_LANGUAGES } from '@utils/codeLanguages';
import { isInCode } from '@utils/markdownEdit';

import { MarkdownTool } from './markdownTools';

export type LinkTarget = { title: string; path: string; getAddress: () => string };

type Sources = {
  getTools: () => MarkdownTool[];
  getLinkTargets: (query: string) => LinkTarget[];
};

const languages = Object.entries(CODE_LANGUAGES).filter(([name]) => name);

/** Writes the end of a block of code as well, when it has none yet. */
const startCode = (view: EditorView, completion: Completion, from: number, to: number) => {
  const { state } = view;
  const line = state.doc.lineAt(from);
  const [, indent, fence] = /^(\s*)(`{3,}|~{3,})/.exec(line.text)!;
  const node = syntaxTree(state).resolveInner(line.to, -1);
  const block = node.name === 'FencedCode' ? node : node.parent;
  const hasEnd = (block?.getChildren('CodeMark').length ?? 0) > 1;
  const start = hasEnd ? completion.label : `${completion.label}\n${indent}`;

  view.dispatch({
    changes: { from, to, insert: hasEnd ? start : `${start}\n${indent}${fence}` },
    selection: { anchor: from + start.length },
    annotations: pickedCompletion.of(completion),
    userEvent: 'input.complete',
  });
};

/** What opens while writing: everything that can be added after "/", pages after "[[", and languages after "```". */
export const createMarkdownCompletions =
  ({ getTools, getLinkTargets }: Sources) =>
  (context: CompletionContext): CompletionResult | null => {
    const { state, pos } = context;

    const fence = context.matchBefore(/^\s*(?:`{3,}|~{3,})[\w-]+$/);
    if (fence) {
      const from = pos - /[\w-]+$/.exec(fence.text)![0].length;
      const typed = state.sliceDoc(from, pos).toLowerCase();
      return {
        from,
        filter: false,
        options: languages
          .filter(([name, label]) => name.startsWith(typed) || label.toLowerCase().startsWith(typed))
          .map(([name, label]) => ({ label: name, detail: label, apply: startCode })),
      };
    }
    if (isInCode(state, pos)) return null;

    const link = context.matchBefore(/\[\[[^[\]]{0,75}$/);
    if (link) {
      return {
        from: link.from,
        filter: false,
        options: getLinkTargets(link.text.slice(2)).map(({ title, path, getAddress }) => ({
          label: title,
          detail: path,
          apply: (view, completion, from, to) => {
            const insert = `[${title.replace(/[\\[\]]/g, '\\$&')}](${getAddress()})`;
            // The editor closes brackets by itself.
            const end = to + /^\]{0,2}/.exec(view.state.sliceDoc(to, to + 2))![0].length;
            view.dispatch({
              changes: { from, to: end, insert },
              selection: { anchor: from + insert.length },
              annotations: pickedCompletion.of(completion),
              userEvent: 'input.complete',
            });
          },
        })),
      };
    }

    const command = context.matchBefore(/(?:^|\s)\/(?:\w[\w -]{0,30})?$/);
    if (!command) return null;
    const from = command.from + command.text.indexOf('/');
    const search = state
      .sliceDoc(from + 1, pos)
      .trim()
      .toLowerCase();
    const options = getTools()
      .filter(({ title, syntax, words = '' }) => `${title} ${syntax} ${words}`.toLowerCase().includes(search))
      .map(
        ({ title, syntax, run }): Completion => ({
          label: title,
          detail: syntax,
          apply: (view, completion, start, end) => {
            view.dispatch({
              changes: { from: start, to: end },
              annotations: pickedCompletion.of(completion),
              userEvent: 'input.complete',
            });
            run(view);
          },
        })
      );
    return options.length ? { from, filter: false, options } : null;
  };
