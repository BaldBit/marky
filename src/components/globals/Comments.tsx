import { useCallback, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, GlobalStyles, Stack, TextField, Typography } from '@mui/material';
import CommentIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import uuid from 'short-uuid';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { useEditorView } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import { Comment } from '@type/workspace.types';
import { findRanges, toAnchor } from '@utils/comments';
import ActionMenu from '@ui/ActionMenu';
import Glide from '@ui/Glide';
import { dropIn, tint } from '@ui/theme';

import SidePanel from './SidePanel';

/** Waits for the editor to show what was typed. */
const FIND_DELAY = 150;

/** Newer than what TypeScript knows. */
const { CSS: css, Highlight } = window as unknown as {
  CSS: { highlights?: Map<string, unknown> };
  Highlight: new (...ranges: Range[]) => unknown;
};

/** What each open page has marked. */
const marked = new Map<string, Map<object, Range[]>>();

/** Marks text without touching the document. Browsers that cannot do it only miss the color. */
const highlight = (name: string, owner: object, ranges: Range[]) => {
  const byOwner = marked.get(name) ?? new Map<object, Range[]>();
  marked.set(name, byOwner.set(owner, ranges));
  const all = [...byOwner.values()].flat();
  if (all.length) css.highlights?.set(name, new Highlight(...all));
  else css.highlights?.delete(name);
};

type Draft = Pick<Comment, 'quote' | 'before'>;

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

type Props = { page: OpenPage };

/** Notes about a page, beside its text. They are not part of the text, so exports leave them out. */
export default function Comments({ page }: Props) {
  const { workspace } = useStore();
  const { root, isRendered, hasComments, setHasComments, setOpenComments } = useEditorView();
  const findContent = useCallback(
    () => root.current?.querySelector<HTMLElement>('.marky-content, .marky-preview') ?? null,
    [root]
  );
  const { isFocused } = useFocusMode();
  const comments = useMemo(() => page.comments ?? [], [page.comments]);
  const [ranges, setRanges] = useState(new Map<string, Range>());
  const [selection, setSelection] = useState<{ range: Range; top: number; left: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editedId, setEditedId] = useState<string | null>(null);
  const [showsResolved, setShowsResolved] = useState(false);

  useEffect(() => {
    if (!isRendered) {
      setRanges(new Map());
      return;
    }
    let timeout: ReturnType<typeof setTimeout>;
    const observer = new MutationObserver(() => plan());
    const find = () => {
      const content = findContent();
      // The editor may still be loading.
      if (!content) return plan();
      setRanges(findRanges(content, comments));
      observer.observe(content, { childList: true, characterData: true, subtree: true });
    };
    const plan = () => {
      clearTimeout(timeout);
      timeout = setTimeout(find, FIND_DELAY);
    };
    if (comments.length) plan();
    else setRanges(new Map());
    return () => {
      clearTimeout(timeout);
      observer.disconnect();
    };
  }, [comments, page.loads, isRendered, findContent]);

  // One goes with its words. It is kept, so that it is back when they are, as after an undo or from the history.
  // Where the text cannot be searched, all of them count.
  const present = comments.filter(({ id, quote }) => !isRendered || !quote || ranges.has(id));
  const openCount = present.filter((comment) => !comment.isResolved).length;
  useEffect(() => {
    setOpenComments(openCount);
    return () => setOpenComments(0);
  }, [openCount, setOpenComments]);

  useEffect(() => {
    const open = comments.filter((comment) => !comment.isResolved);
    const active = open.some(({ id }) => id === activeId) ? ranges.get(activeId!) : undefined;
    highlight(
      'comments',
      root,
      open.flatMap(({ id }) => ranges.get(id) ?? [])
    );
    highlight('active-comment', root, active ? [active] : []);
  }, [comments, ranges, activeId, root]);
  useEffect(
    () => () => {
      highlight('comments', root, []);
      highlight('active-comment', root, []);
    },
    [root]
  );

  // Offers to comment on what is selected.
  useEffect(() => {
    if (!isRendered) return;
    let timeout: ReturnType<typeof setTimeout>;
    const handleSelection = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        const selected = window.getSelection();
        const range = selected?.rangeCount && !selected.isCollapsed ? selected.getRangeAt(0) : null;
        const isInText =
          !!range &&
          !!findContent()?.contains(range.commonAncestorContainer) &&
          !document.activeElement?.closest('.cm-editor, input, textarea') &&
          !!range.toString().trim();
        const box = isInText && Array.from(range.getClientRects()).at(-1);
        setSelection(box ? { range: range!.cloneRange(), top: box.bottom + 8, left: box.right } : null);
      }, 200);
    };
    const handleScroll = () => setSelection(null);

    document.addEventListener('selectionchange', handleSelection);
    document.addEventListener('scroll', handleScroll, true);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('selectionchange', handleSelection);
      document.removeEventListener('scroll', handleScroll, true);
      setSelection(null);
    };
  }, [isRendered, findContent]);

  // A click on marked text shows its comment.
  const list = useRef<HTMLDivElement>(null);
  const latest = useRef({ ranges, comments });
  latest.current = { ranges, comments };
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!findContent()?.contains(event.target as Element) || !window.getSelection()?.isCollapsed) return;
      const clicked = latest.current.comments.find(
        ({ id, isResolved }) =>
          !isResolved &&
          Array.from(latest.current.ranges.get(id)?.getClientRects() ?? []).some(
            ({ left, right, top, bottom }) =>
              event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom
          )
      );
      setActiveId(clicked?.id ?? null);
      if (clicked) setHasComments(true);
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [setHasComments, findContent]);

  const handleOnStart = () => {
    const content = findContent();
    const anchor = content && selection && toAnchor(content, selection.range);
    setSelection(null);
    if (!anchor) return;
    setDraft(anchor);
    setHasComments(true);
  };

  const handleOnAdd = (text: string) => {
    const comment = { id: uuid.generate(), text, quote: '', before: '', createdAt: Date.now(), ...draft };
    workspace.setComments(page.id, [...comments, comment]);
    setDraft(null);
    setActiveId(comment.id);
  };

  const change = (id: string, changes: Partial<Comment>) =>
    workspace.setComments(
      page.id,
      comments.map((comment) => (comment.id === id ? { ...comment, ...changes } : comment))
    );

  const handleOnShow = ({ id }: Comment) => {
    setActiveId(id);
    const element = ranges.get(id)?.startContainer.parentElement;
    element?.closest('[data-section]:not([data-open])')?.setAttribute('data-open', '');
    element?.scrollIntoView({ block: 'center' });
  };

  const resolved = present.filter((comment) => comment.isResolved);
  // In the order of the text. What is about the whole page comes first.
  const shown = present
    .filter((comment) => showsResolved || !comment.isResolved)
    .sort((a, b) => {
      const [first, second] = [ranges.get(a.id), ranges.get(b.id)];
      if (first && second)
        return first.compareBoundaryPoints(Range.START_TO_START, second) || a.createdAt - b.createdAt;
      return Number(!!first) - Number(!!second) || a.createdAt - b.createdAt;
    });

  return (
    <>
      <GlobalStyles
        styles={{
          '::highlight(comments)': { backgroundColor: 'rgba(255, 193, 7, 0.3)' },
          '::highlight(active-comment)': { backgroundColor: 'rgba(255, 193, 7, 0.65)' },
        }}
      />
      {selection && (
        <Button
          size="small"
          startIcon={<CommentIcon />}
          // Keeps the text selected.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleOnStart}
          sx={{
            position: 'fixed',
            top: Math.min(selection.top, window.innerHeight - 48),
            left: Math.max(8, Math.min(selection.left - 60, window.innerWidth - 130)),
            zIndex: 'modal',
            boxShadow: 6,
            animation: dropIn,
          }}
        >
          Comment
        </Button>
      )}
      {/* Out of the way in focus mode, except to write one. */}
      <SidePanel
        side="right"
        title="Comments"
        isShown={hasComments && (!isFocused || !!draft)}
        onHide={() => setHasComments(false)}
      >
        <CommentForm
          // Starts anew for other words.
          key={draft?.quote ?? ''}
          quote={draft?.quote}
          label={draft ? 'Your comment' : 'Comment on the whole page'}
          confirmLabel="Add"
          autoFocus={!!draft}
          onConfirm={handleOnAdd}
          onCancel={draft ? () => setDraft(null) : undefined}
        />
        {!draft && (
          <Typography variant="body2" color="text.secondary" mt={1}>
            To comment on some words, select them in the page.
          </Typography>
        )}
        <div ref={list}>
          <Glide root={list}>
            {shown.map((comment) => (
              <Box
                key={comment.id}
                component="article"
                data-glide
                onClick={() => setActiveId(comment.id)}
                sx={{
                  mt: 1.5,
                  p: 1.5,
                  borderRadius: 1,
                  transition: 'background-color 0.2s, opacity 0.2s',
                  bgcolor: tint(comment.id === activeId ? 10 : 4),
                  opacity: comment.isResolved ? 0.7 : 1,
                }}
              >
                {editedId === comment.id ? (
                  <CommentForm
                    label="Your comment"
                    confirmLabel="Save"
                    initialText={comment.text}
                    autoFocus
                    onConfirm={(text) => {
                      change(comment.id, { text });
                      setEditedId(null);
                    }}
                    onCancel={() => setEditedId(null)}
                  />
                ) : (
                  <>
                    <Stack direction="row" alignItems="center">
                      <Typography variant="body2" color="text.secondary" flexGrow={1}>
                        {formatTime(comment.createdAt)}
                        {comment.isResolved && ', resolved'}
                      </Typography>
                      <ActionMenu
                        label="Actions for this comment"
                        actions={[
                          { label: 'Edit', onClick: () => setEditedId(comment.id) },
                          {
                            label: comment.isResolved ? 'Open again' : 'Resolve',
                            onClick: () => change(comment.id, { isResolved: !comment.isResolved }),
                            divider: true,
                          },
                          {
                            label: 'Delete',
                            isDanger: true,
                            onClick: () =>
                              workspace.setComments(
                                page.id,
                                comments.filter(({ id }) => id !== comment.id)
                              ),
                          },
                        ]}
                      />
                    </Stack>
                    {comment.quote && <Quote text={comment.quote} />}
                    <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comment.text}</Typography>
                    {comment.quote && (
                      <Button variant="text" size="small" onClick={() => handleOnShow(comment)} sx={{ px: 0 }}>
                        Show in the text
                      </Button>
                    )}
                  </>
                )}
              </Box>
            ))}
          </Glide>
        </div>
        {!!resolved.length && (
          <Button
            variant="text"
            size="small"
            color="inherit"
            onClick={() => setShowsResolved(!showsResolved)}
            sx={{ mt: 1.5, px: 1 }}
          >
            {showsResolved ? 'Hide resolved' : `Show resolved (${resolved.length})`}
          </Button>
        )}
      </SidePanel>
    </>
  );
}

function Quote({ text }: { text: string }) {
  return (
    <Typography
      component="blockquote"
      variant="body2"
      color="text.secondary"
      sx={{
        m: 0,
        my: 0.75,
        pl: 1,
        borderLeft: '3px solid #ffc107',
        overflow: 'hidden',
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: 3,
      }}
    >
      {text}
    </Typography>
  );
}

type FormProps = {
  label: string;
  confirmLabel: string;
  quote?: string;
  initialText?: string;
  autoFocus?: boolean;
  onConfirm: (text: string) => void;
  onCancel?: () => void;
};

function CommentForm({ label, confirmLabel, quote, initialText = '', autoFocus, onConfirm, onCancel }: FormProps) {
  const [text, setText] = useState(initialText);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    onConfirm(text.trim());
    setText('');
  };

  return (
    <Box component="form" onSubmit={handleSubmit} pt={1}>
      {quote && <Quote text={quote} />}
      <TextField
        label={label}
        fullWidth
        multiline
        maxRows={8}
        autoFocus={autoFocus}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {(text.trim() || onCancel) && (
        <Stack direction="row" spacing={1} mt={1}>
          <Button type="submit" size="small" disabled={!text.trim()}>
            {confirmLabel}
          </Button>
          {onCancel && (
            <Button size="small" variant="outlined" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </Stack>
      )}
    </Box>
  );
}
