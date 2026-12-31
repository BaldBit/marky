import { useMemo, useState } from 'react';
import {
  addComposerChild$,
  applyListType$,
  convertSelectionToNode$,
  insertCodeBlock$,
  insertMarkdown$,
  insertTable$,
  insertThematicBreak$,
  openNewImageDialog$,
  realmPlugin,
  usePublisher,
} from '@mdxeditor/editor';
import { SvgIconComponent } from '@mui/icons-material';
import BulletsIcon from '@mui/icons-material/FormatListBulletedRounded';
import CautionIcon from '@mui/icons-material/ReportOutlined';
import CalendarIcon from '@mui/icons-material/EventRounded';
import CodeIcon from '@mui/icons-material/CodeRounded';
import DiagramIcon from '@mui/icons-material/AccountTreeOutlined';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import LineIcon from '@mui/icons-material/HorizontalRuleRounded';
import LinkIcon from '@mui/icons-material/LinkRounded';
import NumbersIcon from '@mui/icons-material/FormatListNumberedRounded';
import PageListIcon from '@mui/icons-material/FolderCopyOutlined';
import QuoteIcon from '@mui/icons-material/FormatQuoteRounded';
import SectionIcon from '@mui/icons-material/ExpandCircleDownOutlined';
import TableIcon from '@mui/icons-material/TableChartOutlined';
import TasksIcon from '@mui/icons-material/ChecklistRounded';
import TemplateIcon from '@mui/icons-material/DashboardCustomizeOutlined';
import TipIcon from '@mui/icons-material/LightbulbOutlined';
import TitleIcon from '@mui/icons-material/TitleRounded';
import WarningIcon from '@mui/icons-material/WarningAmberRounded';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import { $createTextNode, TextNode } from 'lexical';

import { useTemplates } from '@hooks/useTemplates';
import { DIAGRAM_LANGUAGE, SAMPLE_DIAGRAM } from '@utils/diagrams';
import { PAGE_LIST_LANGUAGE } from '@utils/pageLists';
import { prepareSections } from '@utils/sections';
import { getDay, toDueMark } from '@utils/tasks';

import { $setNote } from './NotePlugin';
import { $insertSection } from './SectionPlugin';
import TypeaheadMenu, { TypeaheadOption } from './TypeaheadMenu';

/** Matches a "/" at the start of a line or after a space, and what is typed after it. */
const findTrigger = (text: string) => {
  const match = /(^|\s)(\/((?:\w[\w -]{0,30})?))$/.exec(text);
  return match && { leadOffset: match.index + match[1].length, matchingString: match[3], replaceableString: match[2] };
};

export type Choice = {
  /** Whether it changes the selected text. Others are put after it. */
  isFormat?: boolean;
  /** Whether it goes in the text, and not on a line of its own. */
  isInline?: boolean;
  title: string;
  detail?: string;
  /** Other words that find it. */
  words?: string;
  Icon: SvgIconComponent;
  /** Changes the text in the same step that removes what was typed. */
  $change?: (typed: TextNode | null) => void;
  /** Runs after that. */
  run?: () => void;
};

class InsertOption extends TypeaheadOption {
  constructor(readonly choice: Choice) {
    super(choice.title, choice.title, choice.detail, <choice.Icon fontSize="small" />);
  }
}

/** Puts the mark for a day where the menu was opened. */
const $insertDue = (typed: TextNode | null, fromNow: number) => {
  const text = $createTextNode(toDueMark(getDay(fromNow)));
  typed?.insertBefore(text);
  text.selectEnd();
};

/** Everything that can be put in a page. */
export const useInsertChoices = (): Choice[] => {
  const templates = useTemplates();
  const convertTo = usePublisher(convertSelectionToNode$);
  const applyList = usePublisher(applyListType$);
  const insertTable = usePublisher(insertTable$);
  const insertLine = usePublisher(insertThematicBreak$);
  const insertCode = usePublisher(insertCodeBlock$);
  const insertMarkdown = usePublisher(insertMarkdown$);
  const openImageDialog = usePublisher(openNewImageDialog$);

  return useMemo(
    () => [
      {
        title: 'Heading 1',
        isFormat: true,
        words: 'title h1',
        Icon: TitleIcon,
        run: () => convertTo(() => $createHeadingNode('h1')),
      },
      {
        title: 'Heading 2',
        isFormat: true,
        words: 'title h2',
        Icon: TitleIcon,
        run: () => convertTo(() => $createHeadingNode('h2')),
      },
      {
        title: 'Heading 3',
        isFormat: true,
        words: 'title h3',
        Icon: TitleIcon,
        run: () => convertTo(() => $createHeadingNode('h3')),
      },
      { title: 'Bulleted list', isFormat: true, Icon: BulletsIcon, run: () => applyList('bullet') },
      { title: 'Numbered list', isFormat: true, Icon: NumbersIcon, run: () => applyList('number') },
      { title: 'Task list', isFormat: true, words: 'todo checkbox', Icon: TasksIcon, run: () => applyList('check') },
      ...[
        { title: 'Due today', fromNow: 0 },
        { title: 'Due tomorrow', fromNow: 1 },
        { title: 'Due in a week', fromNow: 7 },
      ].map(({ title, fromNow }) => ({
        title,
        detail: 'For a task',
        isInline: true,
        words: 'date deadline',
        Icon: CalendarIcon,
        $change: (typed: TextNode | null) => $insertDue(typed, fromNow),
      })),
      { title: 'Collapsible section', words: 'toggle details fold', Icon: SectionIcon, $change: $insertSection },
      { title: 'Table', Icon: TableIcon, run: () => insertTable({ rows: 3, columns: 3 }) },
      { title: 'Image', words: 'picture photo', Icon: ImageIcon, run: () => openImageDialog() },
      { title: 'Info note', words: 'panel box', Icon: InfoIcon, $change: () => $setNote('note') },
      { title: 'Tip note', words: 'panel box', Icon: TipIcon, $change: () => $setNote('tip') },
      { title: 'Warning note', words: 'panel box', Icon: WarningIcon, $change: () => $setNote('warning') },
      { title: 'Danger note', words: 'panel box caution', Icon: CautionIcon, $change: () => $setNote('caution') },
      {
        title: 'Diagram',
        words: 'flowchart mermaid',
        Icon: DiagramIcon,
        run: () => insertCode({ language: DIAGRAM_LANGUAGE, code: SAMPLE_DIAGRAM }),
      },
      {
        title: 'Page list',
        detail: 'Updates itself',
        words: 'index contents children tag status recent',
        Icon: PageListIcon,
        run: () => insertCode({ language: PAGE_LIST_LANGUAGE, code: '' }),
      },
      {
        title: 'Link to a page',
        isInline: true,
        Icon: LinkIcon,
        // Opens the menu that lists the pages.
        $change: (typed) => {
          const text = $createTextNode('[[');
          typed?.insertBefore(text);
          text.selectEnd();
        },
      },
      { title: 'Quote', isFormat: true, Icon: QuoteIcon, run: () => convertTo(() => $createQuoteNode()) },
      { title: 'Code', words: 'block', Icon: CodeIcon, run: () => insertCode({ language: 'txt' }) },
      { title: 'Line', words: 'divider rule', Icon: LineIcon, run: () => insertLine() },
      ...templates.map(({ label, create }) => ({
        title: label,
        detail: 'Template',
        Icon: TemplateIcon,
        run: () => insertMarkdown(prepareSections(create().content)),
      })),
    ],
    [templates, convertTo, applyList, insertTable, openImageDialog, insertCode, insertLine, insertMarkdown]
  );
};

/** A menu that opens after "/" is typed, and puts something in the page. */
function InsertMenu({ isNote }: { isNote: boolean }) {
  const [query, setQuery] = useState<string | null>(null);
  const all = useInsertChoices();
  // A page list is about the page that it is in.
  const choices = useMemo(() => (isNote ? all.filter(({ title }) => title !== 'Page list') : all), [all, isNote]);

  const options = useMemo(() => {
    if (query === null) return [];

    const search = query.trim().toLowerCase();
    return choices
      .filter(({ title, detail = '', words = '' }) => `${title} ${detail} ${words}`.toLowerCase().includes(search))
      .map((choice, index) => {
        const option = new InsertOption(choice);
        // Two templates can have the same name.
        option.key = `${index}-${choice.title}`;
        return option;
      });
  }, [query, choices]);

  const handleOnSelect = ({ choice }: InsertOption, typed: TextNode | null, closeMenu: () => void) => {
    choice.$change?.(typed);
    typed?.remove();
    closeMenu();
    // The other changes start from the text without what was typed.
    if (choice.run) setTimeout(choice.run);
  };

  return (
    <TypeaheadMenu
      label="Insert"
      options={options}
      findTrigger={findTrigger}
      onQueryChange={setQuery}
      onSelect={handleOnSelect}
    />
  );
}

export const insertMenuPlugin = realmPlugin<{ isNote: boolean }>({
  init: (realm, params) => realm.pub(addComposerChild$, () => <InsertMenu {...params!} />),
});
