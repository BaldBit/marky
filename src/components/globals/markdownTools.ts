import { startCompletion } from '@codemirror/autocomplete';
import { redo, undo } from '@codemirror/commands';
import { EditorState, TransactionSpec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { SvgIconComponent } from '@mui/icons-material';
import BoldIcon from '@mui/icons-material/FormatBoldRounded';
import BulletsIcon from '@mui/icons-material/FormatListBulletedRounded';
import CalendarIcon from '@mui/icons-material/EventRounded';
import CautionIcon from '@mui/icons-material/ReportOutlined';
import CodeBlockIcon from '@mui/icons-material/DataObjectRounded';
import CodeIcon from '@mui/icons-material/CodeRounded';
import DiagramIcon from '@mui/icons-material/AccountTreeOutlined';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import ItalicIcon from '@mui/icons-material/FormatItalicRounded';
import LineIcon from '@mui/icons-material/HorizontalRuleRounded';
import LinkIcon from '@mui/icons-material/LinkRounded';
import NumbersIcon from '@mui/icons-material/FormatListNumberedRounded';
import PageLinkIcon from '@mui/icons-material/ArticleOutlined';
import PageListIcon from '@mui/icons-material/FolderCopyOutlined';
import QuoteIcon from '@mui/icons-material/FormatQuoteRounded';
import RedoIcon from '@mui/icons-material/RedoRounded';
import SectionIcon from '@mui/icons-material/ExpandCircleDownOutlined';
import StrikeIcon from '@mui/icons-material/StrikethroughSRounded';
import TableIcon from '@mui/icons-material/TableChartOutlined';
import TasksIcon from '@mui/icons-material/ChecklistRounded';
import TemplateIcon from '@mui/icons-material/DashboardCustomizeOutlined';
import TipIcon from '@mui/icons-material/LightbulbOutlined';
import TitleIcon from '@mui/icons-material/TitleRounded';
import UndoIcon from '@mui/icons-material/UndoRounded';
import WarningIcon from '@mui/icons-material/WarningAmberRounded';

import { DIAGRAM_LANGUAGE, SAMPLE_DIAGRAM } from '@utils/diagrams';
import {
  Block,
  BlockKind,
  FormatMarker,
  insertBlock,
  insertLink,
  toggleBlock,
  toggleFormat,
} from '@utils/markdownEdit';
import { NoteType, toNoteMarker } from '@utils/notes';
import { PAGE_LIST_LANGUAGE, parseRule, writeRule } from '@utils/pageLists';
import { getDay, toDueMark } from '@utils/tasks';
import { Template } from '@utils/templates';

export type MarkdownTool = {
  title: string;
  /** How it is written, which the menu shows so that it can be typed the next time. */
  syntax: string;
  /** Other words that find it. */
  words?: string;
  Icon: SvgIconComponent;
  /** Changes the selected text. Others add something. */
  isFormat?: boolean;
  /** The key for it, together with Cmd or Ctrl, as CodeMirror writes it. */
  shortcut?: string;
  /** In which part of the toolbar it is. The others are in the menu that "/" opens. */
  bar?: 'text' | 'lines' | 'blocks';
  run: (view: EditorView) => void;
};

const change = (getChange: (state: EditorState) => TransactionSpec) => (view: EditorView) =>
  view.dispatch(getChange(view.state));

export const insertText = (view: EditorView, text: string) =>
  view.dispatch({ ...view.state.replaceSelection(text), scrollIntoView: true, userEvent: 'input' });

const format = (marker: FormatMarker) => change((state) => toggleFormat(state, marker));
const block = (kind: BlockKind) => change((state) => toggleBlock(state, kind));
const insert = (added: Block) => change((state) => insertBlock(state, added));

const note = (type: NoteType) => insert({ text: `> ${toNoteMarker(type)}\n> Text`, select: 'Text' });

export const undoTools: MarkdownTool[] = [
  { title: 'Undo', syntax: '', shortcut: 'Mod-z', Icon: UndoIcon, isFormat: true, run: undo },
  { title: 'Redo', syntax: '', Icon: RedoIcon, isFormat: true, run: redo },
];

/** Formats for words, which are on keys and in the toolbar. */
const textTools: MarkdownTool[] = [
  { title: 'Bold', syntax: '**text**', shortcut: 'Mod-b', Icon: BoldIcon, run: format('**') },
  { title: 'Italic', syntax: '*text*', shortcut: 'Mod-i', Icon: ItalicIcon, run: format('*') },
  { title: 'Strikethrough', syntax: '~~text~~', shortcut: 'Mod-Shift-x', Icon: StrikeIcon, run: format('~~') },
  { title: 'Code in the text', syntax: '`code`', shortcut: 'Mod-e', Icon: CodeIcon, run: format('`') },
  {
    title: 'Link to an address',
    syntax: '[text](address)',
    shortcut: 'Mod-k',
    Icon: LinkIcon,
    run: change((state) => insertLink(state)),
  },
].map((tool) => ({ ...tool, isFormat: true, bar: 'text' as const }));

const lineTools: MarkdownTool[] = [
  {
    title: 'Heading 1',
    syntax: '# ',
    words: 'title h1',
    shortcut: 'Mod-Alt-1',
    Icon: TitleIcon,
    run: block('heading1'),
  },
  {
    title: 'Heading 2',
    syntax: '## ',
    words: 'title h2',
    shortcut: 'Mod-Alt-2',
    Icon: TitleIcon,
    run: block('heading2'),
  },
  {
    title: 'Heading 3',
    syntax: '### ',
    words: 'title h3',
    shortcut: 'Mod-Alt-3',
    Icon: TitleIcon,
    run: block('heading3'),
  },
  { title: 'Bulleted list', syntax: '- ', shortcut: 'Mod-Shift-8', Icon: BulletsIcon, run: block('bullet') },
  { title: 'Numbered list', syntax: '1. ', shortcut: 'Mod-Shift-7', Icon: NumbersIcon, run: block('number') },
  {
    title: 'Task list',
    syntax: '- [ ] ',
    words: 'todo checkbox',
    shortcut: 'Mod-Shift-9',
    Icon: TasksIcon,
    run: block('task'),
  },
  { title: 'Quote', syntax: '> ', Icon: QuoteIcon, run: block('quote') },
].map((tool) => ({ ...tool, isFormat: true, bar: 'lines' as const }));

type Options = {
  /** A note has no list of pages. */
  isNote: boolean;
  templates: Template[];
  onPickImage: () => void;
};

/** Everything that can be done with Markdown, for the toolbar, the "/" menu, the keys and the search. */
export const getMarkdownTools = ({ isNote, templates, onPickImage }: Options): MarkdownTool[] => [
  ...textTools,
  ...lineTools,
  {
    title: 'Image',
    syntax: '![text](address)',
    words: 'picture photo',
    Icon: ImageIcon,
    bar: 'blocks',
    run: onPickImage,
  },
  {
    title: 'Table',
    syntax: '| a | b |',
    Icon: TableIcon,
    bar: 'blocks',
    run: insert({
      text: '| Column 1 | Column 2 | Column 3 |\n| -------- | -------- | -------- |\n|          |          |          |',
      select: 'Column 1',
    }),
  },
  {
    title: 'Code',
    syntax: '```',
    words: 'block',
    Icon: CodeBlockIcon,
    bar: 'blocks',
    run: insert({ text: '```\ncode\n```', select: 'code' }),
  },
  {
    title: 'Line',
    syntax: '---',
    words: 'divider rule',
    Icon: LineIcon,
    bar: 'blocks',
    run: insert({ text: '---\n' }),
  },
  {
    title: 'Link to a page',
    syntax: '[[',
    Icon: PageLinkIcon,
    bar: 'blocks',
    run: (view) => {
      insertText(view, '[[');
      startCompletion(view);
    },
  },
  ...[
    { title: 'Due today', fromNow: 0 },
    { title: 'Due tomorrow', fromNow: 1 },
    { title: 'Due in a week', fromNow: 7 },
  ].map(({ title, fromNow }) => ({
    title,
    syntax: toDueMark(getDay(fromNow)),
    words: 'date deadline task',
    Icon: CalendarIcon,
    run: (view: EditorView) => insertText(view, toDueMark(getDay(fromNow))),
  })),
  { title: 'Info note', syntax: '> [!NOTE]', words: 'panel box', Icon: InfoIcon, run: note('note') },
  { title: 'Tip note', syntax: '> [!TIP]', words: 'panel box', Icon: TipIcon, run: note('tip') },
  { title: 'Warning note', syntax: '> [!WARNING]', words: 'panel box', Icon: WarningIcon, run: note('warning') },
  { title: 'Danger note', syntax: '> [!CAUTION]', words: 'panel box', Icon: CautionIcon, run: note('caution') },
  {
    title: 'Collapsible section',
    syntax: '<details>',
    words: 'toggle fold',
    Icon: SectionIcon,
    run: insert({ text: '<details>\n<summary>Title</summary>\n\nText\n\n</details>', select: 'Title' }),
  },
  {
    title: 'Diagram',
    syntax: `\`\`\`${DIAGRAM_LANGUAGE}`,
    words: 'flowchart',
    Icon: DiagramIcon,
    run: insert({ text: `\`\`\`${DIAGRAM_LANGUAGE}\n${SAMPLE_DIAGRAM}\n\`\`\`` }),
  },
  ...(isNote
    ? []
    : [
        {
          title: 'Page list',
          syntax: `\`\`\`${PAGE_LIST_LANGUAGE}`,
          words: 'index contents children tag status recent',
          Icon: PageListIcon,
          run: insert({
            text: `\`\`\`${PAGE_LIST_LANGUAGE}\n${writeRule(parseRule(''))}\n\`\`\``,
            select: 'this space',
          }),
        },
      ]),
  ...templates.map(({ label, create }) => ({
    title: label,
    syntax: 'Template',
    Icon: TemplateIcon,
    run: (view: EditorView) => view.dispatch(insertBlock(view.state, { text: create().content })),
  })),
];
