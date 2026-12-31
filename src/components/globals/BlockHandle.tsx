import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, ButtonBase, ListItemIcon, Menu, MenuItem } from '@mui/material';
import DeleteIcon from '@mui/icons-material/DeleteOutlineRounded';
import DownIcon from '@mui/icons-material/ArrowDownwardRounded';
import DragIcon from '@mui/icons-material/DragIndicatorRounded';
import UpIcon from '@mui/icons-material/ArrowUpwardRounded';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { addComposerChild$, realmPlugin } from '@mdxeditor/editor';
import { $getNodeByKey, $getRoot, $getSelection, $isRangeSelection, LexicalEditor } from 'lexical';

import { EASE_OUT, getPlaces, glide } from '@utils/motion';

const WIDTH = 24;
const DRAG_START = 4;
/** Near the edge of the page, it scrolls while a block is dragged. */
const SCROLL_EDGE = 72;
const SCROLL_STEP = 10;

/** Moves a block of the page in front of the one at the index, or to the end. */
const moveBlock = (editor: LexicalEditor, key: string, getIndex: (from: number) => number) => {
  const root = editor.getRootElement();
  const before = getPlaces(root?.children ?? []);
  editor.update(
    () => {
      const blocks = $getRoot().getChildren();
      const from = blocks.findIndex((block) => block.getKey() === key);
      const to = getIndex(from);
      if (from === -1 || to < 0 || to > blocks.length || to === from || to === from + 1) return;
      if (to === blocks.length) blocks[to - 1].insertAfter(blocks[from]);
      else blocks[to].insertBefore(blocks[from]);
    },
    { onUpdate: () => glide(before, root?.children ?? []) }
  );
};

const moveUp = (from: number) => from - 1;
const moveDown = (from: number) => from + 2;

/** The block of the page that holds the cursor. */
const $getCurrentKey = () => {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return undefined;
  const node = selection.anchor.getNode();
  const root = $getRoot().getKey();
  return [node, ...node.getParents()].find((item) => item.getParent()?.getKey() === root)?.getKey();
};

type Place = { key: string; top: number; left: number };

/** A handle beside the block with the pointer or, on a touch screen, with the cursor. */
function BlockHandle() {
  const [editor] = useLexicalComposerContext();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [lineTop, setLineTop] = useState<number | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  // What is behind the menu says that the pointer left.
  const isMenuOpen = useRef(false);
  isMenuOpen.current = !!menuAnchor;
  const drag = useRef<{ key: string; y: number; isMoving: boolean; index: number; fade?: Animation } | null>(null);
  const container = root?.parentElement;

  useEffect(() => editor.registerRootListener(setRoot), [editor]);

  useEffect(() => {
    if (!root || !container) return;

    const showAt = (key: string | undefined, element: Element | null | undefined) => {
      if (drag.current || isMenuOpen.current) return;
      if (!key || !element) {
        setPlace(null);
        return;
      }
      const box = container.getBoundingClientRect();
      const { top, left } = element.getBoundingClientRect();
      const next = { key, top: top - box.top, left: Math.max(0, left - box.left - WIDTH - 6) };
      setPlace((current) =>
        current?.key === key && current.top === next.top && current.left === next.left ? current : next
      );
    };
    const showCurrent = () => {
      const key = editor.getEditorState().read($getCurrentKey);
      showAt(key, key ? editor.getElementByKey(key) : null);
    };
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      // The pointer is often in the margin, so look in the middle of the text at the same height.
      const { left, width } = root.getBoundingClientRect();
      const element = document
        .elementsFromPoint(left + width / 2, event.clientY)
        .map((item) => item.closest('.marky-content > *'))
        .find((item) => item?.parentElement === root);
      if (!element) return;
      const key = editor.getEditorState().read(() =>
        $getRoot()
          .getChildrenKeys()
          .find((item) => editor.getElementByKey(item) === element)
      );
      showAt(key, element);
    };
    const handleLeave = (event: PointerEvent) => event.pointerType === 'mouse' && showAt(undefined, null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || !event.shiftKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const key = editor.getEditorState().read($getCurrentKey);
      if (!key) return;
      event.preventDefault();
      event.stopPropagation();
      moveBlock(editor, key, event.key === 'ArrowUp' ? moveUp : moveDown);
    };

    container.addEventListener('pointermove', handleMove);
    container.addEventListener('pointerleave', handleLeave);
    root.addEventListener('keydown', handleKeyDown, true);
    const isTouch = window.matchMedia('(hover: none)').matches;
    const stopListening = isTouch
      ? editor.registerUpdateListener(showCurrent)
      : editor.registerUpdateListener(() => showAt(undefined, null));
    return () => {
      container.removeEventListener('pointermove', handleMove);
      container.removeEventListener('pointerleave', handleLeave);
      root.removeEventListener('keydown', handleKeyDown, true);
      stopListening();
    };
  }, [editor, root, container]);

  if (!root || !container || !place) return null;

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { key: place.key, y: event.clientY, isMoving: false, index: -1 };
  };

  const handlePointerMove = (event: ReactPointerEvent) => {
    const current = drag.current;
    if (!current || (!current.isMoving && Math.abs(event.clientY - current.y) < DRAG_START)) return;
    current.isMoving = true;
    current.fade ??= editor
      .getElementByKey(current.key)
      ?.animate({ opacity: 0.35 }, { duration: 150, fill: 'forwards' });

    const scroller = root.closest<HTMLElement>('[data-page-scroller]');
    if (scroller) {
      const { top, bottom } = scroller.getBoundingClientRect();
      if (event.clientY < top + SCROLL_EDGE) scroller.scrollTop -= SCROLL_STEP;
      if (event.clientY > bottom - SCROLL_EDGE) scroller.scrollTop += SCROLL_STEP;
    }

    const boxes = Array.from(root.children, (child) => child.getBoundingClientRect());
    const index = boxes.findIndex(({ top, height }) => event.clientY < top + height / 2);
    current.index = index === -1 ? boxes.length : index;
    const edge = index === -1 ? boxes.at(-1)!.bottom : boxes[index].top;
    setLineTop(edge - container.getBoundingClientRect().top - 4);
  };

  const stop = () => {
    drag.current?.fade?.cancel();
    drag.current = null;
    setLineTop(null);
  };

  const handlePointerUp = () => {
    const current = drag.current;
    stop();
    if (!current?.isMoving) return;
    moveBlock(editor, current.key, () => current.index);
    setPlace(null);
  };

  const run = (action: () => void) => () => {
    setMenuAnchor(null);
    action();
  };

  return createPortal(
    <>
      <ButtonBase
        aria-label="Move or delete this block"
        aria-haspopup="menu"
        title="Drag to move, or click for more"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={stop}
        // After a drag, the button is no longer under the pointer.
        onClick={(event) => lineTop === null && setMenuAnchor(event.currentTarget)}
        sx={{
          position: 'absolute',
          top: place.top,
          left: place.left,
          width: WIDTH,
          height: 28,
          borderRadius: 1,
          color: 'text.secondary',
          cursor: lineTop === null ? 'grab' : 'grabbing',
          touchAction: 'none',
          transition: 'background-color 0.15s',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <DragIcon fontSize="small" />
      </ButtonBase>
      {lineTop !== null && (
        <Box
          sx={{
            position: 'absolute',
            top: lineTop,
            left: place.left + WIDTH + 6,
            right: getComputedStyle(root).paddingRight,
            height: 3,
            borderRadius: 3,
            bgcolor: 'primary.main',
            pointerEvents: 'none',
            transition: `top 0.15s ${EASE_OUT}`,
          }}
        />
      )}
      <Menu
        anchorEl={menuAnchor}
        open={!!menuAnchor}
        onClose={() => setMenuAnchor(null)}
        MenuListProps={{ 'aria-label': 'This block' }}
      >
        <MenuItem onClick={run(() => moveBlock(editor, place.key, moveUp))}>
          <ListItemIcon>
            <UpIcon fontSize="small" />
          </ListItemIcon>
          Move up
        </MenuItem>
        <MenuItem divider onClick={run(() => moveBlock(editor, place.key, moveDown))}>
          <ListItemIcon>
            <DownIcon fontSize="small" />
          </ListItemIcon>
          Move down
        </MenuItem>
        <MenuItem
          onClick={run(() => editor.update(() => $getNodeByKey(place.key)?.remove()))}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <DeleteIcon fontSize="small" />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>
    </>,
    container
  );
}

export const blockHandlePlugin = realmPlugin({
  init: (realm) => realm.pub(addComposerChild$, BlockHandle),
});
