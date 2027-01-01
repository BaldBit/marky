import { ChangeEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  closeCompletion,
  completionKeymap,
  completionStatus,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { closeSearchPanel, search, searchKeymap } from '@codemirror/search';
import { EditorSelection, EditorState, Prec } from '@codemirror/state';
import {
  drawSelection,
  dropCursor,
  EditorView,
  keymap,
  placeholder,
  rectangularSelection,
  tooltips,
} from '@codemirror/view';
import { Box, Divider, IconButton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import BesideIcon from '@mui/icons-material/VerticalSplitOutlined';
import PreviewIcon from '@mui/icons-material/VisibilityOutlined';
import WriteIcon from '@mui/icons-material/EditOutlined';
import uuid from 'short-uuid';

import { PREVIEW_BESIDE_KEY } from '@constants/index';
import { useAddedContent } from '@hooks/useAddedContent';
import { useCommands } from '@hooks/useCommands';
import { useEditorView } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { useTemplates } from '@hooks/useTemplates';
import { useStore } from '@store';
import { followScroll } from '@utils/followScroll';
import { getFileNameAndExtension, getTitle } from '@utils/index';
import { formatShortcut } from '@utils/keyboard';
import { pageLink } from '@utils/links';
import { indentList, insertLink, isAddress, isInCode } from '@utils/markdownEdit';
import { moveInTable } from '@utils/markdownTable';
import { writeOutLists } from '@utils/pageLists';
import { findLinkTargets, getPath } from '@utils/pageTree';
import { hasText } from '@utils/richPaste';
import { findTasks, setTaskDone } from '@utils/tasks';
import MarkdownPreview from '@ui/MarkdownPreview';
import { readingColumn, TOOLBAR_HEIGHT } from '@ui/theme';
import { codeMirrorTheme, markdownTheme } from '@ui/theme/codeMirror';

import { createMarkdownCompletions, LinkTarget } from './markdownCompletions';
import { getMarkdownTools, insertText, MarkdownTool, undoTools } from './markdownTools';

/** With less room, the Markdown and its preview are shown in turn. */
const MIN_WIDTH_BESIDE = 760;
/** The preview waits for a pause in typing. */
const PREVIEW_DELAY = 150;
/** What can be typed over selected words to put it around them. */
const SURROUND = ['*', '_', '`', '~'];

type Layout = 'write' | 'beside' | 'preview';

const LAYOUTS = [
  { value: 'write', label: 'Only the Markdown', Icon: WriteIcon },
  { value: 'beside', label: 'Preview beside it', Icon: BesideIcon },
  { value: 'preview', label: 'Only the preview', Icon: PreviewIcon },
] as const;

const toShortcut = (key: string) => formatShortcut(key.replace('Mod-', '').replace('-', '+').toUpperCase());

type Props = {
  content: string;
  autoFocus: boolean;
  spaceId: string;
  /** Left out for a note. */
  pageId?: string;
  /** Goes at the end of the toolbar. */
  action?: ReactNode;
  onChange: (content: string) => void;
};

/**
 * Edits Markdown as it is written, with a preview. Nothing but what is typed changes. Like the other editor it only
 * reads its content when it mounts.
 */
export default function MarkdownEditor({ content, autoFocus, spaceId, pageId, action, onChange }: Props) {
  const data = useStore();
  const { spaces, pages, workspace } = data;
  const templates = useTemplates();
  const { convertHtml, storeImage } = useAddedContent();
  const { hasComments, setHasComments, setIsRendered } = useEditorView();
  const { isFocused } = useFocusMode();

  const host = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<EditorView | null>(null);
  const [text, setText] = useState(content);

  const [isBesideWanted, setIsBesideWanted] = useLocalStorage(PREVIEW_BESIDE_KEY, true);
  // Every page opens to be written.
  const [isPreviewWanted, setIsPreviewWanted] = useState(false);
  const [canBeBeside, setCanBeBeside] = useState(false);
  const textLayout: Layout = canBeBeside ? 'beside' : 'preview';
  const wanted: Layout = isPreviewWanted ? 'preview' : isBesideWanted && canBeBeside ? 'beside' : 'write';
  // Comments are about the words as they read, so those have to be there.
  const layout = wanted === 'write' && hasComments && !isFocused ? textLayout : wanted;

  const pickLayout = (picked: Layout) => {
    setIsPreviewWanted(picked === 'preview');
    if (picked !== 'preview' && canBeBeside) setIsBesideWanted(picked === 'beside');
    if (picked === 'write') setHasComments(false);
  };

  useLayoutEffect(() => {
    const measure = () => setCanBeBeside(room.current!.getBoundingClientRect().width >= MIN_WIDTH_BESIDE);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(room.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setIsRendered(layout !== 'write');
    return () => setIsRendered(false);
  }, [layout, setIsRendered]);

  const addImages = async (editor: EditorView, files: File[]) => {
    for (const file of files) {
      const address = await storeImage(file).catch(() => null);
      // It can be closed by now.
      if (!address || !editor.dom.isConnected) return;
      const name = getFileNameAndExtension(file.name).name.replace(/[\\[\]]/g, '');
      insertText(editor, `![${name}](${address})`);
    }
  };

  const handlePaste = (event: ClipboardEvent, editor: EditorView) => {
    const { clipboardData } = event;
    if (!clipboardData) return false;
    const html = clipboardData.getData('text/html');
    const plain = clipboardData.getData('text/plain');
    const { main } = editor.state.selection;

    // A copied picture comes with HTML that only refers to it, and copied text can come with a picture of itself.
    const images = Array.from(clipboardData.files).filter(({ type }) => type.startsWith('image/'));
    if (images.length && !hasText(html)) {
      addImages(editor, images);
    } else if (isInCode(editor.state, main.head)) {
      return false;
    } else if (!main.empty && isAddress(plain) && !isAddress(editor.state.sliceDoc(main.from, main.to))) {
      editor.dispatch(insertLink(editor.state, plain.trim()));
    } else if (html && !clipboardData.types.includes('vscode-editor-data')) {
      convertHtml(html).then((converted) => {
        if (converted && editor.dom.isConnected) insertText(editor, converted);
      });
    } else {
      return false;
    }
    event.preventDefault();
    return true;
  };

  const handleDrop = (event: DragEvent, editor: EditorView) => {
    const images = Array.from(event.dataTransfer?.files ?? []).filter(({ type }) => type.startsWith('image/'));
    if (!images.length) return false;
    event.preventDefault();
    const place = editor.posAtCoords({ x: event.clientX, y: event.clientY });
    if (place !== null) editor.dispatch({ selection: { anchor: place } });
    editor.focus();
    addImages(editor, images);
    return true;
  };

  const tools = useMemo(
    () => getMarkdownTools({ isNote: !pageId, templates, onPickImage: () => imageInput.current!.click() }),
    [pageId, templates]
  );

  const getLinkTargets = (query: string): LinkTarget[] => {
    const title = query.trim();
    const found = findLinkTargets({ spaces, pages }, query, { spaceId, pageId }).map((page) => ({
      title: getTitle(page),
      path: getPath({ spaces, pages }, page),
      getAddress: () => pageLink(page.id),
    }));
    const getNewAddress = () => {
      const id = uuid.generate();
      workspace.createPages({ spaceId, parentId: pageId ?? null }, [{ id, title, content: '' }]);
      return pageLink(id);
    };
    return title
      ? [...found, { title, path: pageId ? 'Create a subpage' : 'Create a page', getAddress: getNewAddress }]
      : found;
  };

  // The editor is made once, and keeps the functions that it was given then.
  const latest = useRef({ tools, getLinkTargets, handlePaste, handleDrop, onChange });
  latest.current = { tools, getLinkTargets, handlePaste, handleDrop, onChange };

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const runIf = (getChange: (state: EditorState) => ReturnType<typeof indentList>) => (editor: EditorView) => {
      const change = getChange(editor.state);
      if (change) editor.dispatch(change);
      return !!change;
    };

    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: content,
        extensions: [
          // Otherwise Escape would also close the dialog that a note is in.
          Prec.highest(
            keymap.of([
              {
                key: 'Escape',
                // While it only looks for something to offer, there is no menu to close.
                run: (target) => completionStatus(target.state) === 'active' && closeCompletion(target),
                stopPropagation: true,
              },
              ...completionKeymap.filter(({ key }) => key !== 'Escape'),
              { key: 'Escape', run: closeSearchPanel, scope: 'editor search-panel', stopPropagation: true },
            ])
          ),
          Prec.high(
            keymap.of([
              ...latest.current.tools.flatMap(({ shortcut, run }) =>
                shortcut
                  ? [
                      {
                        key: shortcut,
                        run: (target: EditorView) => {
                          run(target);
                          return true;
                        },
                      },
                    ]
                  : []
              ),
              // Elsewhere Tab goes on to the next button, as it does for who cannot use a mouse.
              {
                key: 'Tab',
                run: runIf((state) => moveInTable(state, 1) ?? indentList(state, true)),
                shift: runIf((state) => moveInTable(state, -1) ?? indentList(state, false)),
              },
            ])
          ),
          history(),
          drawSelection(),
          dropCursor(),
          rectangularSelection(),
          EditorState.allowMultipleSelections.of(true),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-label': 'Markdown',
            spellcheck: 'true',
            autocorrect: 'on',
            autocapitalize: 'sentences',
          }),
          placeholder('Write Markdown, or type / for a heading, table, note…'),
          markdown({ base: markdownLanguage, codeLanguages: languages, completeHTMLTags: false }),
          markdownLanguage.data.of({ closeBrackets: { brackets: ['(', '['] } }),
          closeBrackets(),
          search({ top: true }),
          // Inside the dialog of a note, the menu would be cut off at its edge.
          tooltips({ parent: document.body }),
          autocompletion({
            icons: false,
            defaultKeymap: false,
            override: [
              createMarkdownCompletions({
                getTools: () => latest.current.tools,
                getLinkTargets: (query) => latest.current.getLinkTargets(query),
              }),
            ],
          }),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap]),
          EditorView.inputHandler.of((target, from, to, typed) => {
            if (from === to || !SURROUND.includes(typed) || target.composing) return false;
            target.dispatch({
              ...target.state.changeByRange((range) => ({
                changes: [
                  { from: range.from, insert: typed },
                  { from: range.to, insert: typed },
                ],
                range: EditorSelection.range(range.anchor + 1, range.head + 1),
              })),
              userEvent: 'input.type',
            });
            return true;
          }),
          EditorView.domEventHandlers({
            paste: (event, target) => latest.current.handlePaste(event, target),
            drop: (event, target) => latest.current.handleDrop(event, target),
          }),
          EditorView.updateListener.of(({ docChanged, state }) => {
            if (!docChanged) return;
            const changed = state.doc.toString();
            latest.current.onChange(changed);
            clearTimeout(timeout);
            timeout = setTimeout(() => setText(changed), PREVIEW_DELAY);
          }),
          codeMirrorTheme,
          markdownTheme,
        ],
      }),
    });
    setView(editor);
    if (autoFocus) editor.contentDOM.focus({ preventScroll: true });
    return () => {
      clearTimeout(timeout);
      editor.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keeps the preview at the same place.
  const follower = useRef<ReturnType<typeof followScroll>>();
  useEffect(() => {
    const scroller = host.current!.closest<HTMLElement>('[data-page-scroller]');
    if (layout !== 'beside' || !view || !scroller) return;
    const started = followScroll(view, scroller, preview.current!);
    follower.current = started;
    return () => {
      started.stop();
      follower.current = undefined;
    };
  }, [layout, view]);
  useEffect(() => follower.current?.showCursor(), [text]);

  /** The buttons and the search had the keyboard until now. */
  const runTool = ({ run }: MarkdownTool) => {
    if (!view) return;
    if (layout === 'preview') pickLayout('write');
    // What was hidden can only get the keyboard once it is shown.
    setTimeout(() => {
      view.focus();
      run(view);
    });
  };

  useCommands(
    [...undoTools, ...tools].map((tool) => ({
      title: tool.title,
      group: tool.isFormat ? 'Format' : 'Insert',
      words: `${tool.syntax} ${tool.words ?? ''}`,
      // Only those with one key can be shown.
      shortcut: /^Mod-(\w)$/.exec(tool.shortcut ?? '')?.[1].toUpperCase(),
      icon: <tool.Icon fontSize="small" />,
      run: () => runTool(tool),
    }))
  );

  const handleOnPickImage = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(target.files ?? []);
    // Lets the same file be picked again.
    target.value = '';
    if (!view) return;
    view.focus();
    addImages(view, files);
  };

  const handleOnTask = (index: number, isDone: boolean) => {
    const written = view!.state.doc.toString();
    const task = findTasks(written)[index];
    const changed = task && setTaskDone(written, task, isDone);
    if (!changed) return;
    const line = view!.state.doc.line(task.line + 1);
    view!.dispatch({
      changes: { from: line.from, to: line.to, insert: changed.split('\n')[task.line] },
      userEvent: 'input',
    });
  };

  const renderTool = (tool: MarkdownTool) => {
    const hint = [tool.title, tool.syntax.trim(), tool.shortcut && toShortcut(tool.shortcut)].filter(Boolean);
    return (
      <IconButton
        key={tool.title}
        size="small"
        color="inherit"
        aria-label={tool.title}
        title={hint.join('   ')}
        // Keeps the text selected.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => runTool(tool)}
        sx={{ borderRadius: 1, width: 32, height: 32 }}
      >
        {tool.title.startsWith('Heading') ? (
          <Typography component="span" variant="body2" fontWeight={700}>
            H{tool.title.at(-1)}
          </Typography>
        ) : (
          <tool.Icon sx={{ fontSize: 20 }} />
        )}
      </IconButton>
    );
  };

  const isNote = !pageId;
  const sidePadding = (side: 'left' | 'right') =>
    `max(${isNote ? '24px' : layout === 'beside' ? '20px' : readingColumn}, var(--room-${side}, 0px))`;
  const shownText = pageId && layout !== 'write' ? writeOutLists(text, { id: pageId, spaceId }, data) : text;

  return (
    <Box className="marky-source">
      <Stack
        className="marky-toolbar"
        direction="row"
        alignItems="center"
        role="toolbar"
        aria-label="Markdown"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 2,
          height: TOOLBAR_HEIGHT,
          px: isNote ? 2 : layout === 'beside' ? 1.5 : 'max(12px, calc(50% - 424px))',
          borderBottom: 1,
          borderTop: isNote ? 0 : 1,
          borderColor: 'divider',
          bgcolor: isNote ? 'var(--note-paper)' : 'background.paper',
        }}
      >
        {/* One row, that scrolls sideways when it does not fit. */}
        <Stack
          direction="row"
          alignItems="center"
          flexGrow={1}
          minWidth={0}
          overflow="auto"
          sx={{ scrollbarWidth: 'none', '& > *': { flexShrink: 0 } }}
        >
          {undoTools.map(renderTool)}
          {(['text', 'lines', 'blocks'] as const).map((bar) => [
            <Divider key={bar} orientation="vertical" flexItem sx={{ mx: 0.75, my: 0.5 }} />,
            ...tools.filter((tool) => tool.bar === bar).map(renderTool),
          ])}
        </Stack>
        <ToggleButtonGroup
          exclusive
          size="small"
          aria-label="What is shown"
          value={layout}
          onChange={(_, picked: Layout | null) => picked && pickLayout(picked)}
          sx={{ flexShrink: 0, ml: 1, '& .MuiToggleButton-root': { width: 36, height: 30, color: 'inherit' } }}
        >
          {LAYOUTS.filter(({ value }) => value !== 'beside' || canBeBeside).map(({ value, label, Icon }) => (
            <ToggleButton key={value} value={value} aria-label={label} title={label}>
              <Icon sx={{ fontSize: 18 }} />
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {action}
      </Stack>
      {/* As wide as what is left between the cards beside the text. */}
      <Box sx={{ pl: 'var(--room-left, 0px)', pr: 'var(--room-right, 0px)' }}>
        <div ref={room} />
      </Box>
      <input ref={imageInput} type="file" accept="image/*" multiple hidden onChange={handleOnPickImage} />

      <Stack direction="row" sx={{ pl: sidePadding('left'), pr: sidePadding('right') }}>
        <Box
          ref={host}
          sx={{
            flex: '1 1 0',
            minWidth: 0,
            display: layout === 'preview' ? 'none' : undefined,
            '& .cm-content': { ...(isNote && { minHeight: '180px !important', pb: '24px !important' }) },
          }}
        />
        {layout !== 'write' && (
          <Box
            ref={preview}
            className="marky-preview"
            role="region"
            aria-label="Preview"
            data-beside={layout === 'beside' || undefined}
            sx={{
              flex: '1 1 0',
              minWidth: 0,
              py: 3,
              ...(layout === 'beside' && {
                position: 'sticky',
                top: TOOLBAR_HEIGHT,
                height: `calc(100vh - ${68 + TOOLBAR_HEIGHT}px)`,
                overflow: 'auto',
                ml: 2.5,
                pl: 2.5,
                pb: 12,
                borderLeft: 1,
                borderColor: 'divider',
              }),
            }}
          >
            {!text.trim() && <Typography color="text.secondary">What you write shows here.</Typography>}
            <MarkdownPreview markdown={shownText} onTask={handleOnTask} />
          </Box>
        )}
      </Stack>
    </Box>
  );
}
