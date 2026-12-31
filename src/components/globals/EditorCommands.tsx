import {
  activeEditor$,
  addComposerChild$,
  applyFormat$,
  convertSelectionToNode$,
  openLinkEditDialog$,
  realmPlugin,
  useCellValue,
  usePublisher,
} from '@mdxeditor/editor';
import BoldIcon from '@mui/icons-material/FormatBoldRounded';
import CodeIcon from '@mui/icons-material/CodeRounded';
import ItalicIcon from '@mui/icons-material/FormatItalicRounded';
import LinkIcon from '@mui/icons-material/LinkRounded';
import RedoIcon from '@mui/icons-material/RedoRounded';
import TextIcon from '@mui/icons-material/NotesRounded';
import UnderlineIcon from '@mui/icons-material/FormatUnderlinedRounded';
import UndoIcon from '@mui/icons-material/UndoRounded';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  REDO_COMMAND,
  UNDO_COMMAND,
} from 'lexical';

import { useCommands } from '@hooks/useCommands';
import { useEditorView } from '@hooks/useEditorView';

import { Choice, useInsertChoices } from './InsertMenu';

/** Does what the "/" menu does, but after the text that is selected. */
const $insertChoice = ({ $change, isFormat, isInline }: Choice) => {
  const current = $getSelection();
  const selection = $isRangeSelection(current) ? current : $getRoot().selectEnd();
  if (!isFormat) {
    const { key, offset, type } = selection.isBackward() ? selection.anchor : selection.focus;
    selection.anchor.set(key, offset, type);
    selection.focus.set(key, offset, type);
  }
  if (!$change) return;

  // Takes the place of the "/" that the menu replaces.
  const typed = $createTextNode(' ');
  selection.insertNodes([typed]);
  const before = typed.getPreviousSibling()?.getTextContent() ?? '';
  if (isInline && /\S$/.test(before)) typed.insertBefore($createTextNode(' '));
  $change(typed);
  typed.remove();
};

type Props = { onInput: () => void };

/** Offers the formats, and everything that can be put in a page, in the search. */
function EditorCommands({ onInput }: Props) {
  const { isMarkdown } = useEditorView();
  const choices = useInsertChoices();
  const editor = useCellValue(activeEditor$);
  const applyFormat = usePublisher(applyFormat$);
  const convertTo = usePublisher(convertSelectionToNode$);
  const editLink = usePublisher(openLinkEditDialog$);

  /** The search had the keyboard until now. */
  const inEditor = (change: () => void) => () => {
    onInput();
    editor?.focus(change);
  };

  useCommands(
    isMarkdown || !editor
      ? []
      : [
          ...[
            { title: 'Bold', shortcut: 'B', Icon: BoldIcon, change: () => applyFormat('bold') },
            { title: 'Italic', shortcut: 'I', Icon: ItalicIcon, change: () => applyFormat('italic') },
            { title: 'Underline', shortcut: 'U', Icon: UnderlineIcon, change: () => applyFormat('underline') },
            { title: 'Code in the text', Icon: CodeIcon, change: () => applyFormat('code') },
            { title: 'Link to an address', shortcut: 'K', Icon: LinkIcon, change: () => editLink() },
            { title: 'Normal text', Icon: TextIcon, change: () => convertTo(() => $createParagraphNode()) },
            {
              title: 'Undo',
              shortcut: 'Z',
              Icon: UndoIcon,
              change: () => editor.dispatchCommand(UNDO_COMMAND, undefined),
            },
            { title: 'Redo', Icon: RedoIcon, change: () => editor.dispatchCommand(REDO_COMMAND, undefined) },
          ].map(({ Icon, change, ...command }) => ({
            ...command,
            group: 'Format',
            icon: <Icon fontSize="small" />,
            run: inEditor(change),
          })),
          ...choices.map((choice) => ({
            title: choice.title,
            group: choice.isFormat ? 'Format' : 'Insert',
            words: `${choice.detail ?? ''} ${choice.words ?? ''}`,
            icon: <choice.Icon fontSize="small" />,
            run: inEditor(() => {
              editor.update(() => $insertChoice(choice));
              // The others start from what this did.
              if (choice.run) setTimeout(choice.run);
            }),
          })),
        ]
  );

  return null;
}

/** `onInput` is called before a change, as there is no key or click in the editor that tells about it. */
export const editorCommandsPlugin = realmPlugin<Props>({
  init: (realm, params) => realm.pub(addComposerChild$, () => <EditorCommands onInput={params!.onInput} />),
});
