import { useEffect, useRef, useState, memo } from 'react';
import { Box, Checkbox, Collapse, IconButton, Link, Stack, styled, Typography, useMediaQuery } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import LockIcon from '@mui/icons-material/LockOutlined';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { EXPANDED_PAGES_KEY } from '@constants/index';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { pageUrl } from '@hooks/useRoute';
import { getAncestors, getChildren, getDescendants } from '@utils/pageTree';
import { getTitle } from '@utils/index';
import Glide from '@ui/Glide';
import PageIcon from '@ui/PageIcon';
import { tint, turn } from '@ui/theme';

import PageMenu from './PageMenu';

type Place = 'before' | 'inside' | 'after';
type DropTarget = { id: string; place: Place };

const INDENT = 16;

/** How long a finger rests on a page before it is picked up, and how far it can slip in the meantime. */
const HOLD_TIME = 350;
const HOLD_SLIP = 8;
/** Near the edge of the list, it scrolls while a page is dragged. */
const SCROLL_EDGE = 48;
const SCROLL_STEP = 8;

const getPlace = (row: Element, y: number): Place => {
  const { top, height } = row.getBoundingClientRect();
  const ratio = (y - top) / height;

  if (ratio < 0.25) return 'before';
  return ratio > 0.75 ? 'after' : 'inside';
};

type Props = {
  spaceId: string;
  currentPageId?: string;
  /** The pages that are picked, or null when pages open instead. */
  selectedIds: string[] | null;
  onSelect: (ids: string[]) => void;
};

/** Lists the pages of a space. Pages can be dragged between, or into, other pages. */
function PageTree({ spaceId, currentPageId, selectedIds, onSelect }: Props) {
  const { pages, workspace } = useStore();
  const [expandedIds, setExpandedIds] = useLocalStorage<string[]>(EXPANDED_PAGES_KEY, []);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const hasMouse = useMediaQuery('(hover: hover)', { noSsr: true });
  const children = getChildren(pages, spaceId);

  const currentPage = pages.find((page) => page.id === currentPageId);
  const ancestorIds = currentPage ? getAncestors(pages, currentPage).map((page) => page.id) : [];
  const ancestorPath = ancestorIds.join();

  // Opens the way to the current page when it changes or moves. Its parents can still be collapsed afterwards.
  useEffect(() => {
    if (ancestorPath) setExpandedIds([...new Set([...expandedIds, ...ancestorPath.split(',')])]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPageId, ancestorPath]);

  const setExpanded = (id: string, isExpanded: boolean) =>
    setExpandedIds(isExpanded ? [...new Set([...expandedIds, id])] : expandedIds.filter((item) => item !== id));

  const canDrop = (movedId: string | null, page: OpenPage) =>
    !!movedId && page.id !== movedId && !getDescendants(pages, movedId).some((descendant) => descendant.id === page.id);

  const handleOnDrop = (movedId: string | null, page: OpenPage, place: Place) => {
    if (!movedId || !canDrop(movedId, page)) return;

    if (place === 'inside') {
      workspace.movePages([movedId], { spaceId, parentId: page.id }, null);
      setExpanded(page.id, true);
      return;
    }

    const siblings = [...children.values()].find((level) => level.includes(page)) ?? [];
    const others = siblings.filter((sibling) => sibling.id !== movedId);
    const before = place === 'before' ? page : others[others.indexOf(page) + 1];
    const parentId = page.parentId && pages.some((item) => item.id === page.parentId) ? page.parentId : null;
    workspace.movePages([movedId], { spaceId, parentId }, before?.id ?? null);
  };

  // The browser's own dragging needs a mouse. With a finger, a page is picked up by holding it.
  const nav = useRef<HTMLElement>(null);
  const isSelecting = !!selectedIds;
  const touch = useRef({ pages, canDrop, handleOnDrop, isSelecting });
  touch.current = { pages, canDrop, handleOnDrop, isSelecting };

  useEffect(() => {
    const list = nav.current!;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let start = { x: 0, y: 0 };
    let movedId: string | null = null;
    let target: DropTarget | null = null;

    const stop = () => {
      clearTimeout(hold);
      movedId = null;
      target = null;
      setDraggedId(null);
      setDropTarget(null);
    };
    const handleStart = (event: TouchEvent) => {
      stop();
      const row = (event.target as Element).closest<HTMLElement>('[data-page-id]');
      if (touch.current.isSelecting || event.touches.length > 1 || !row || (event.target as Element).closest('button'))
        return;

      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      hold = setTimeout(() => {
        movedId = row.dataset.pageId!;
        setDraggedId(movedId);
        navigator.vibrate?.(20);
      }, HOLD_TIME);
    };
    const handleMove = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      if (!movedId) {
        // The finger scrolls the list.
        if (Math.hypot(x - start.x, y - start.y) > HOLD_SLIP) clearTimeout(hold);
        return;
      }

      event.preventDefault();
      const scroller = list.parentElement!;
      const { top, bottom } = scroller.getBoundingClientRect();
      if (y < top + SCROLL_EDGE) scroller.scrollTop -= SCROLL_STEP;
      if (y > bottom - SCROLL_EDGE) scroller.scrollTop += SCROLL_STEP;

      const row = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-page-id]');
      const page = row && touch.current.pages.find((item) => item.id === row.dataset.pageId);
      target =
        page && list.contains(row) && touch.current.canDrop(movedId, page)
          ? { id: page.id, place: getPlace(row, y) }
          : null;
      setDropTarget(target);
    };
    const handleEnd = (event: TouchEvent) => {
      if (movedId) {
        // Otherwise the page would open.
        event.preventDefault();
        const { id, place } = target ?? {};
        const page = touch.current.pages.find((item) => item.id === id);
        if (page && place) touch.current.handleOnDrop(movedId, page, place);
      }
      stop();
    };
    // Holding a link opens the browser's menu for it.
    const handleContextMenu = (event: Event) => movedId && event.preventDefault();

    list.addEventListener('touchstart', handleStart, { passive: true });
    list.addEventListener('touchmove', handleMove, { passive: false });
    list.addEventListener('touchend', handleEnd);
    list.addEventListener('touchcancel', stop);
    list.addEventListener('contextmenu', handleContextMenu);
    return () => {
      clearTimeout(hold);
      list.removeEventListener('touchstart', handleStart);
      list.removeEventListener('touchmove', handleMove);
      list.removeEventListener('touchend', handleEnd);
      list.removeEventListener('touchcancel', stop);
      list.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  const renderPages = (parentId: string | null, depth: number) => {
    const siblings = children.get(parentId);
    if (!siblings) return null;

    return (
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {siblings.map((page) => {
          const hasChildren = children.has(page.id);
          const isExpanded = hasChildren && expandedIds.includes(page.id);

          return (
            <li key={page.id}>
              <Row
                data-page-id={page.id}
                data-glide
                // Some phones have a dragging of their own, which would get in the way.
                draggable={hasMouse && !isSelecting}
                isCurrent={page.id === currentPageId}
                dropPlace={dropTarget?.id === page.id ? dropTarget.place : undefined}
                sx={{ pl: `${depth * INDENT + 4}px`, opacity: page.id === draggedId ? 0.4 : 1 }}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', getTitle(page));
                  setDraggedId(page.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDropTarget(null);
                }}
                onDragOver={(event) => {
                  if (!canDrop(draggedId, page)) return;
                  event.preventDefault();
                  const place = getPlace(event.currentTarget, event.clientY);
                  if (dropTarget?.id !== page.id || dropTarget.place !== place) setDropTarget({ id: page.id, place });
                }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={(event) => {
                  event.preventDefault();
                  handleOnDrop(draggedId, page, getPlace(event.currentTarget, event.clientY));
                  setDropTarget(null);
                }}
              >
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${getTitle(page)}`}
                  aria-expanded={isExpanded}
                  onClick={() => setExpanded(page.id, !isExpanded)}
                  sx={{ p: 0.25, visibility: hasChildren ? 'visible' : 'hidden' }}
                >
                  <ChevronRightIcon fontSize="small" sx={turn(isExpanded ? 90 : 0)} />
                </IconButton>
                {selectedIds && (
                  <Stack
                    component="label"
                    direction="row"
                    alignItems="center"
                    flexGrow={1}
                    minWidth={0}
                    sx={{ cursor: 'pointer', '@media (pointer: coarse)': { minHeight: 44 } }}
                  >
                    <Checkbox
                      size="small"
                      color="default"
                      checked={selectedIds.includes(page.id)}
                      onChange={(event) =>
                        onSelect(
                          event.target.checked
                            ? [...selectedIds, page.id]
                            : selectedIds.filter((selectedId) => selectedId !== page.id)
                        )
                      }
                      sx={{ p: 0.5, color: 'inherit', '&.Mui-checked': { color: 'inherit' } }}
                    />
                    <Typography component="span" noWrap sx={{ font: 'inherit', fontWeight: 600 }}>
                      <PageIcon icon={page.icon} />
                      {getTitle(page)}
                    </Typography>
                  </Stack>
                )}
                {!isSelecting && (
                  <Link
                    href={pageUrl(page.id)}
                    draggable={false}
                    color="inherit"
                    underline="none"
                    noWrap
                    title={getTitle(page)}
                    aria-current={page.id === currentPageId ? 'page' : undefined}
                    sx={{ flexGrow: 1, py: 0.75, font: 'inherit', fontWeight: 600 }}
                  >
                    <PageIcon icon={page.icon} />
                    {getTitle(page)}
                  </Link>
                )}
                {page.lock && (
                  <LockIcon
                    titleAccess={page.isUnlocked ? 'Unlocked for now' : 'Locked'}
                    sx={{ fontSize: 16, opacity: 0.8 }}
                  />
                )}
                {!isSelecting && <PageMenu page={page} />}
              </Row>
              {hasChildren && (
                <Collapse in={isExpanded} unmountOnExit>
                  {renderPages(page.id, depth + 1)}
                </Collapse>
              )}
            </li>
          );
        })}
      </Box>
    );
  };

  return (
    <nav ref={nav} aria-label="Pages">
      <Glide root={nav}>{renderPages(null, 0)}</Glide>
    </nav>
  );
}

const Row = styled('div', { shouldForwardProp: (prop) => prop !== 'isCurrent' && prop !== 'dropPlace' })<{
  isCurrent: boolean;
  dropPlace?: Place;
}>(({ theme, isCurrent, dropPlace }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  minHeight: 36,
  paddingRight: 6,
  borderRadius: 999,
  // Holding a page picks it up, instead of selecting its name or previewing the link.
  '@media (hover: none)': { userSelect: 'none', WebkitTouchCallout: 'none' },
  fontSize: '0.9375rem',
  // The current page takes the color of the sheet it is on.
  color: isCurrent ? theme.palette.text.primary : 'inherit',
  backgroundColor: isCurrent ? theme.palette.background.paper : 'transparent',
  boxShadow:
    dropPlace &&
    {
      before: `0 -2px 0 ${theme.palette.primary.light}`,
      after: `0 2px 0 ${theme.palette.primary.light}`,
      inside: `inset 0 0 0 2px ${theme.palette.primary.light}`,
    }[dropPlace],
  transition: 'background-color 0.15s, color 0.15s, box-shadow 0.15s, opacity 0.2s',
  '&:hover': {
    backgroundColor: isCurrent ? theme.palette.background.paper : tint(10),
  },
  // With a pointer, the actions show on the row that it is on.
  '@media (hover: hover)': {
    '&:not(:hover, :focus-within) > a ~ button': { display: isCurrent ? undefined : 'none' },
  },
}));

/** Drawing thousands of pages takes long, so this only happens when something about them changed. */
export default memo(PageTree);
