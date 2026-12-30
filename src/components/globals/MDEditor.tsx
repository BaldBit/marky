import { ClipboardEvent, useRef, useState } from 'react';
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
  DiffSourceToggleWrapper,
  // plugin authoring
  addExportVisitor$,
  GenericHTMLNode,
  MDXEditorMethods,
  realmPlugin,
} from '@mdxeditor/editor';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { getImagePreview, storeImageFile } from '@utils/images';
import { count } from '@utils/index';
import { convertCopiedHtml, hasText } from '@utils/richPaste';

import { pageLinkPlugin } from './PageLinkMenu';

import '@mdxeditor/editor/style.css';
import { styled } from '@mui/material';

const codeBlockLanguages = {
  txt: 'Plain text',
  '': 'Plain text',
  bash: 'Bash',
  css: 'CSS',
  html: 'HTML',
  js: 'JavaScript',
  json: 'JSON',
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

type Props = { page: Page; autoFocus: boolean };

/**
 * Markdown Editor component.
 * Renders a markdown editor with various plugins and toolbar options.
 *
 * The editor only reads its markdown when it mounts, so its key has to change with the page, and when the content
 * changes from outside. That also gives each page its own undo history.
 */
export default function MDEditor({ page, autoFocus }: Props) {
  const { workspace } = useStore();
  const [openedContent] = useState(page.content);
  // The editor reports a change when it reformats the markdown it loads. Only changes that follow
  // user input count, so that opening a file does not alter it.
  const hasInput = useRef(false);
  const handleInput = () => {
    hasInput.current = true;
  };
  const editor = useRef<MDXEditorMethods>(null);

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
      onPointerDownCapture={handleInput}
      onKeyDownCapture={handleInput}
      onBeforeInputCapture={handleInput}
      onDropCapture={handleInput}
      onPasteCapture={handlePaste}
    >
      <MDXEditor
        ref={editor}
        markdown={page.content}
        autoFocus={autoFocus}
        onChange={(content) => {
          if (hasInput.current) workspace.editPage(page.id, { content });
        }}
        plugins={[
          headingsPlugin(),
          quotePlugin(),
          listsPlugin(),
          thematicBreakPlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          imagePlugin({ imageUploadHandler: handleImage, imagePreviewHandler: getImagePreview }),
          pageLinkPlugin({ page }),
          tablePlugin(),
          lineBreakPlugin(),
          markdownShortcutPlugin(),
          codeBlockPlugin({
            defaultCodeBlockLanguage: 'txt',
            // Without a fallback, one code block in an unlisted language stops the whole file from opening.
            codeBlockEditorDescriptors: [{ priority: -1, match: () => true, Editor: CodeMirrorEditor }],
          }),
          codeMirrorPlugin({ codeBlockLanguages }),
          diffSourcePlugin({
            diffMarkdown: openedContent,
            viewMode: 'rich-text',
          }),
          toolbarPlugin({
            toolbarContents: () => (
              <DiffSourceToggleWrapper>
                <UndoRedo />
                <BlockTypeSelect />
                <CreateLink />
                <InsertImage />
                <InsertTable />
                <InsertThematicBreak />
                <ListsToggle />
                <BoldItalicUnderlineToggles />
                <InsertCodeBlock />
              </DiffSourceToggleWrapper>
            ),
          }),
        ]}
      />
    </MDContainer>
  );
}

const MDContainer = styled('div')(({ theme }) => ({
  position: 'relative',
  height: '100%',
  '.mdxeditor': {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    flexWrap: 'nowrap',
    alignItems: 'flex-start',
    background: '#cfd8dc',
  },
  '.mdxeditor-toolbar': {
    position: 'relative',
    overflow: 'hidden',
    flexWrap: 'wrap',
    flexShrink: 0,
    width: '100%',
    borderRadius: 0,
    background: theme.palette.common.white,
    zIndex: 1,
  },
  '.mdxeditor-diff-source-wrapper': {
    width: '100%',
    overflow: 'auto',
    flexGrow: 1,
    padding: 32,
    position: 'relative',

    '&:before': {
      content: '""',
      position: 'sticky',
      top: 0,
      left: 0,
      right: 0,
      boxShadow: theme.customShadows.pageShadow,
      transform: 'translateY(-32px)',
      margin: '0 -32px',
      display: 'flex',
      zIndex: 1,
    },
  },
  '.mdxeditor-rich-text-editor, .mdxeditor-diff-editor, .mdxeditor-source-editor': {
    background: theme.palette.common.white,
    borderRadius: 16,
    overflow: 'hidden',
    minHeight: '100%',
    padding: '0 32px',

    // Lets a click below the last line start writing.
    '.mdxeditor-root-contenteditable > [contenteditable]': {
      minHeight: '60vh',
    },
    '& img': {
      maxWidth: '100%',
      height: 'auto',
    },
  },
}));
