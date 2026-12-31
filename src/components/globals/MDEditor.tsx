import { ClipboardEvent, useRef } from 'react';
import {
  // plugins
  MDXEditor,
  headingsPlugin,
  quotePlugin,
  listsPlugin,
  thematicBreakPlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  tablePlugin,
  toolbarPlugin,
  diffSourcePlugin,
  markdownShortcutPlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  CodeMirrorEditor,
  // components
  UndoRedo,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  CreateLink,
  InsertImage,
  InsertTable,
  InsertThematicBreak,
  ListsToggle,
  InsertCodeBlock,
  // plugin authoring
  addExportVisitor$,
  GenericHTMLNode,
  MDXEditorMethods,
  realmPlugin,
} from '@mdxeditor/editor';

import { useStore } from '@store';
import { DIAGRAM_LANGUAGE } from '@utils/diagrams';
import { getImagePreview, storeImageFile } from '@utils/images';
import { count } from '@utils/index';
import { EASE_OUT } from '@utils/motion';
import { convertCopiedHtml, hasText } from '@utils/richPaste';
import { PAGE_LIST_LANGUAGE } from '@utils/pageLists';
import { prepareSections } from '@utils/sections';

import { documentStyles, readingColumn } from '@ui/theme';
import { codeMirrorTheme } from '@ui/theme/codeMirror';

import { blockHandlePlugin } from './BlockHandle';
import DiagramEditor from './DiagramEditor';
import { editorCommandsPlugin } from './EditorCommands';
import EditorToolbar from './EditorToolbar';
import { insertMenuPlugin } from './InsertMenu';
import { listItemPlugin } from './ListItemPlugin';
import { notePlugin } from './NotePlugin';
import PageListEditor from './PageListEditor';
import { pageLinkPlugin } from './PageLinkMenu';
import { sectionPlugin } from './SectionPlugin';

import '@mdxeditor/editor/style.css';
import { GlobalStyles, styled, useTheme } from '@mui/material';

const codeBlockLanguages = {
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

/** The editor writes line breaks as plain new lines, which markdown joins into one line. This keeps them. */
const lineBreakPlugin = realmPlugin({
  init: (realm) =>
    realm.pub(addExportVisitor$, {
      priority: 1,
      // A break needs text after it. At the end of a paragraph it would show up as a backslash.
      testLexicalNode: (node): node is typeof node =>
        node.getType() === 'linebreak' && node.getNextSiblings().some((sibling) => sibling.getType() !== 'linebreak'),
      visitLexicalNode: ({ mdastParent, actions }) => actions.appendToParent(mdastParent, { type: 'break' }),
    }),
});

/**
 * HTML in markdown is shown as real elements. These would act on the whole app rather than on the page, for example
 * redirect it, so they are shown as plain text. Scripts and frames are blocked by the content security policy.
 */
const createElement = GenericHTMLNode.prototype.createDOM;
GenericHTMLNode.prototype.createDOM = function createDOM() {
  return ['base', 'link', 'meta', 'style'].includes(this.getTag().toLowerCase())
    ? document.createElement('span')
    : createElement.call(this);
};

type Props = {
  content: string;
  autoFocus: boolean;
  spaceId: string;
  /** Left out for a note, which has fewer tools, and is as high as its text. */
  pageId?: string;
  onChange: (content: string) => void;
};

/**
 * Markdown Editor component.
 * Renders a markdown editor with various plugins and toolbar options.
 *
 * The editor only reads its markdown when it mounts, so its key has to change with the page, and when the content
 * changes from outside. That also gives each page its own undo history.
 */
export default function MDEditor({ content, autoFocus, spaceId, pageId, onChange }: Props) {
  const { workspace } = useStore();
  const { palette } = useTheme();
  // The editor reports a change when it reformats the markdown it loads. Only changes that follow
  // user input count, so that opening a file does not alter it.
  const hasInput = useRef(false);
  const handleInput = () => {
    hasInput.current = true;
  };
  const editor = useRef<MDXEditorMethods>(null);
  // The editor keeps the function that it was given first.
  const latestOnChange = useRef(onChange);
  latestOnChange.current = onChange;
  const isNote = !pageId;

  /** Converts copied web pages and documents. Other content is left to the editor. */
  const handlePaste = async (event: ClipboardEvent) => {
    handleInput();
    const { types, files } = event.clipboardData;
    const html = event.clipboardData.getData('text/html');
    const target = event.target as Element;

    if (
      !html ||
      // Copied in this editor, which has a better format for itself.
      types.includes('application/x-lexical-editor') ||
      // Code, the markdown source, and table cells, which only take text.
      !target.closest('.mdxeditor-root-contenteditable') ||
      target.closest('.cm-editor, input, textarea, td, th') ||
      // A copied image comes as a file, with HTML that only refers to it.
      (files.length && !hasText(html))
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    try {
      const { markdown, online, missing } = await convertCopiedHtml(html);
      if (markdown) editor.current?.insertMarkdown(markdown);

      const problems = [
        ...(online ? [`${count(online, 'image')} could not be downloaded and will only show online.`] : []),
        ...(missing ? [`${count(missing, 'image')} could not be read. Copy and paste them one by one.`] : []),
      ];
      if (problems.length) workspace.notify('warning', problems.join(' '));
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'Could not paste: the browser storage is full or blocked.');
    }
  };

  const handleImage = async (file: File) => {
    try {
      return await storeImageFile(file);
    } catch (error) {
      workspace.notify('error', 'Could not add the image: the browser storage is full or blocked.');
      throw error;
    }
  };

  return (
    <MDContainer
      data-note={isNote || undefined}
      onPointerDownCapture={handleInput}
      onKeyDownCapture={handleInput}
      onBeforeInputCapture={handleInput}
      onDropCapture={handleInput}
      onPasteCapture={handlePaste}
    >
      {editorStyles}
      <MDXEditor
        ref={editor}
        className={`marky-editor ${palette.mode === 'dark' ? 'dark-theme' : ''}`}
        contentEditableClassName="marky-content"
        markdown={prepareSections(content)}
        autoFocus={autoFocus}
        placeholder="Write, or type / to insert a heading, table, note…"
        onChange={(changed) => {
          if (hasInput.current) latestOnChange.current(changed);
        }}
        plugins={[
          headingsPlugin(),
          quotePlugin(),
          listsPlugin(),
          thematicBreakPlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          imagePlugin({ imageUploadHandler: handleImage, imagePreviewHandler: getImagePreview }),
          listItemPlugin(),
          notePlugin(),
          sectionPlugin(),
          // A note is in a dialog, where the search does not open, and it has no margin for the handles.
          ...(isNote ? [] : [blockHandlePlugin(), editorCommandsPlugin({ onInput: handleInput })]),
          insertMenuPlugin({ isNote }),
          pageLinkPlugin({ spaceId, pageId }),
          tablePlugin(),
          lineBreakPlugin(),
          markdownShortcutPlugin(),
          codeBlockPlugin({
            defaultCodeBlockLanguage: 'txt',
            // Without a fallback, one code block in an unlisted language stops the whole file from opening.
            codeBlockEditorDescriptors: [
              { priority: -1, match: () => true, Editor: CodeMirrorEditor },
              { priority: 1, match: (language) => language === DIAGRAM_LANGUAGE, Editor: DiagramEditor },
              { priority: 1, match: (language) => language === PAGE_LIST_LANGUAGE, Editor: PageListEditor },
            ],
          }),
          codeMirrorPlugin({ codeBlockLanguages, codeMirrorExtensions: codeMirrorTheme }),
          diffSourcePlugin({ viewMode: 'rich-text', codeMirrorExtensions: codeMirrorTheme }),
          toolbarPlugin({
            toolbarContents: () =>
              isNote ? (
                <>
                  <UndoRedo />
                  <BoldItalicUnderlineToggles />
                  <ListsToggle />
                  <CreateLink />
                  <InsertImage />
                </>
              ) : (
                <EditorToolbar>
                  <UndoRedo />
                  <BlockTypeSelect />
                  <BoldItalicUnderlineToggles />
                  <ListsToggle />
                  <CreateLink />
                  <InsertImage />
                  <InsertTable />
                  <InsertThematicBreak />
                  <InsertCodeBlock />
                </EditorToolbar>
              ),
          }),
        ]}
      />
    </MDContainer>
  );
}

/** The editor's own colors. They are global because its menus and dialogs are outside of it. */
const editorStyles = (
  <GlobalStyles
    styles={({ palette, typography }) => {
      const accent = (percent: number) => `color-mix(in srgb, ${palette.primary.main} ${percent}%, transparent)`;
      const base = (percent: number) =>
        `color-mix(in srgb, ${palette.text.primary} ${percent}%, ${palette.background.paper})`;

      return {
        // Twice, to win from the class that sets the defaults.
        '.marky-editor.marky-editor': {
          fontFamily: typography.fontFamily,
          color: palette.text.primary,
          '& button, & input, & select': { fontFamily: 'inherit' },
          '& [class*="PopoverContent"]': { border: `1px solid ${palette.divider}` },
          '--accentBgSubtle': accent(8),
          '--accentBg': accent(12),
          '--accentBgHover': accent(18),
          '--accentBgActive': accent(24),
          '--accentLine': accent(35),
          '--accentBorder': accent(50),
          '--accentBorderHover': accent(70),
          '--accentSolid': palette.primary.main,
          '--accentSolidHover': palette.primary.dark,
          '--accentText': palette.primary.main,
          '--accentTextContrast': palette.primary.main,
          '--basePageBg': palette.background.paper,
          '--baseBase': palette.background.paper,
          '--baseBgSubtle': base(3),
          '--baseBg': base(6),
          '--baseBgHover': base(9),
          '--baseBgActive': base(12),
          '--baseLine': base(14),
          '--baseBorder': base(20),
          '--baseBorderHover': base(38),
          '--baseSolid': base(50),
          '--baseSolidHover': base(58),
          '--baseText': palette.text.secondary,
          '--baseTextContrast': palette.text.primary,
        },
      };
    }}
  />
);

const MDContainer = styled('div')(({ theme }) => ({
  '.mdxeditor-toolbar': {
    top: 0,
    zIndex: 2,
    width: '100%',
    borderRadius: 0,
    padding: `6px max(12px, calc(50% - 388px))`,
    borderBlock: `1px solid ${theme.palette.divider}`,
    background: theme.palette.background.paper,
    // One row, that scrolls sideways when it does not fit.
    scrollbarWidth: 'none',
    '& > *': { flexShrink: 0 },
    '& button': {
      borderRadius: 6,
      '@media (pointer: coarse)': { padding: 7 },
    },
  },
  '.marky-content': {
    // Lets a click below the last line start writing.
    minHeight: '60vh',
    // The page sets the room that the cards beside the text need, where the margins are too small for them.
    padding: `24px max(${readingColumn}, var(--room-right, 0px)) 96px max(${readingColumn}, var(--room-left, 0px))`,
    // Makes room for the cards beside the text.
    transition: `padding 0.28s ${EASE_OUT}`,
    ...documentStyles(theme),
    // Lines the checkboxes up with their text.
    '[role="checkbox"]::before, [role="checkbox"]::after': { translate: '0 0.35em' },
    '[class*="codeMirrorWrapper"]': {
      backgroundColor: 'var(--code-background)',
      // Keeps the language menu, which is over the code, off the first line.
      [theme.breakpoints.down('sm')]: { paddingTop: 48 },
    },
  },
  '&[data-note]': {
    '.mdxeditor-toolbar': { padding: '4px 16px', borderTop: 0, background: 'var(--note-paper)' },
    '.marky-content': { minHeight: 180, padding: '16px 24px 24px' },
  },
  '.mdxeditor-source-editor, .mdxeditor-diff-editor': {
    minHeight: '60vh',
    padding: '16px 12px 64px',
  },
}));
