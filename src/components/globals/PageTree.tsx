import { DragEvent, useEffect, useState } from 'react';
import { Box, IconButton, Link, styled } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { EXPANDED_PAGES_KEY } from '@constants/index';
import { useCreatePage } from '@hooks/useCreatePage';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { pageUrl } from '@hooks/useRoute';
import { getAncestors, getChildren, getDescendants } from '@utils/pageTree';
import { getTitle } from '@utils/index';

import PageMenu from './PageMenu';

type Place = 'before' | 'inside' | 'after';
type DropTarget = { id: string; place: Place };

const INDENT = 18;

const getPlace = (event: DragEvent<HTMLElement>): Place => {
  const { top, height } = event.currentTarget.getBoundingClientRect();
  const ratio = (event.clientY - top) / height;

  if (ratio < 0.25) return 'before';
  return ratio > 0.75 ? 'after' : 'inside';
};

type Props = { spaceId: string; currentPageId?: string };

/** Lists the pages of a space. Pages can be dragged between, or into, other pages. */
export default function PageTree({ spaceId, currentPageId }: Props) {
  const { pages, workspace } = useStore();
  const createPage = useCreatePage();
  const [expandedIds, setExpandedIds] = useLocalStorage<string[]>(EXPANDED_PAGES_KEY, []);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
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

  const canDrop = (page: OpenPage) =>
    !!draggedId &&
    page.id !== draggedId &&
    !getDescendants(pages, draggedId).some((descendant) => descendant.id === page.id);

  const handleOnDrop = (page: OpenPage, siblings: OpenPage[], place: Place) => {
    if (!draggedId || !canDrop(page)) return;

    if (place === 'inside') {
      workspace.movePage(draggedId, { spaceId, parentId: page.id }, null);
      setExpanded(page.id, true);
      return;
    }

    const others = siblings.filter((sibling) => sibling.id !== draggedId);
    const before = place === 'before' ? page : others[others.indexOf(page) + 1];
    const parentId = page.parentId && pages.some((item) => item.id === page.parentId) ? page.parentId : null;
    workspace.movePage(draggedId, { spaceId, parentId }, before?.id ?? null);
  };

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
                draggable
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
                  if (!canDrop(page)) return;
                  event.preventDefault();
                  const place = getPlace(event);
                  if (dropTarget?.id !== page.id || dropTarget.place !== place) setDropTarget({ id: page.id, place });
                }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={(event) => {
                  event.preventDefault();
                  handleOnDrop(page, siblings, getPlace(event));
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
                  <ChevronRightIcon
                    fontSize="small"
                    sx={{ transform: isExpanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}
                  />
                </IconButton>
                <Link
                  href={pageUrl(page.id)}
                  draggable={false}
                  color="inherit"
                  underline="none"
                  noWrap
                  title={getTitle(page)}
                  aria-current={page.id === currentPageId ? 'page' : undefined}
                  sx={{ flexGrow: 1, py: 0.75, fontWeight: 600 }}
                >
                  {getTitle(page)}
                </Link>
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label={`Add a page inside ${getTitle(page)}`}
                  onClick={() => createPage({ spaceId, parentId: page.id })}
                >
                  <AddIcon fontSize="small" />
                </IconButton>
                <PageMenu page={page} />
              </Row>
              {isExpanded && renderPages(page.id, depth + 1)}
            </li>
          );
        })}
      </Box>
    );
  };

  return <nav aria-label="Pages">{renderPages(null, 0)}</nav>;
}

const Row = styled('div', { shouldForwardProp: (prop) => prop !== 'isCurrent' && prop !== 'dropPlace' })<{
  isCurrent: boolean;
  dropPlace?: Place;
}>(({ theme, isCurrent, dropPlace }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  paddingRight: 4,
  borderRadius: 8,
  color: isCurrent ? theme.palette.common.white : theme.palette.text.primary,
  backgroundColor: isCurrent ? theme.palette.primary.dark : 'transparent',
  boxShadow:
    dropPlace &&
    {
      before: `0 -2px 0 ${theme.palette.secondary.main}`,
      after: `0 2px 0 ${theme.palette.secondary.main}`,
      inside: `inset 0 0 0 2px ${theme.palette.secondary.main}`,
    }[dropPlace],
  '&:hover': {
    backgroundColor: isCurrent ? theme.palette.primary.darker : theme.palette.primary.light,
  },
}));
