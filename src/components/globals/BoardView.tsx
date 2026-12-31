import { useMemo, useRef, useState } from 'react';
import { Box, Button, Chip, Collapse, Link, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { useCreatePage } from '@hooks/useCreatePage';
import { pageUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { getStatuses } from '@utils/board';
import { getTitle } from '@utils/index';
import { EASE_OUT } from '@utils/motion';
import { getAncestors, getLivePages, getPath } from '@utils/pageTree';
import ActionMenu from '@ui/ActionMenu';
import EmptyState from '@ui/EmptyState';
import Glide from '@ui/Glide';
import NameDialog from '@ui/NameDialog';
import PageIcon from '@ui/PageIcon';
import { tint } from '@ui/theme';

import StatusMenu from './StatusMenu';

/** The column for pages without a status. */
const NONE = '';

type Props = { space?: Space };

/** Shows the pages of a space as cards, in a column for each status. */
export default function BoardView({ space }: Props) {
  const { spaces, pages, workspace } = useStore();
  const createPage = useCreatePage();
  const [parentId, setParentId] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  // The column to rename, or null for a new one.
  const [named, setNamed] = useState<{ status: string | null } | null>(null);

  const inSpace = useMemo(
    () =>
      getLivePages({ spaces, pages })
        .filter((page) => page.spaceId === space?.id && !page.isTemplate)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [spaces, pages, space?.id]
  );

  if (!space) {
    return (
      <Typography p={3} color="text.secondary">
        There are no spaces yet. Open the space list in the sidebar to create one.
      </Typography>
    );
  }

  if (!inSpace.length) {
    return (
      <Box height="100%" overflow="auto" px={{ xs: 2.5, md: 4 }} pt={{ xs: 3, md: 4 }}>
        <Typography variant="h1">Board</Typography>
        <EmptyState
          drawing="board"
          title="See how far each page is"
          action={
            <Button startIcon={<AddIcon />} onClick={() => createPage({ spaceId: space.id, parentId: null })}>
              Add a page
            </Button>
          }
        >
          Pages are cards here. Drag them from column to column, such as from To do to Done.
        </EmptyState>
      </Box>
    );
  }

  const parents = inSpace
    .filter((page) => inSpace.some((item) => item.parentId === page.id))
    .sort((a, b) => getTitle(a).localeCompare(getTitle(b)));
  // The page that was picked can be gone.
  const parent = parents.find((page) => page.id === parentId);
  const cards = parent
    ? inSpace.filter((page) => getAncestors(pages, page).some(({ id }) => id === parent.id))
    : inSpace;
  const statuses = getStatuses(space, inSpace);

  const handleOnName = (name: string) => {
    const status = named!.status;
    if (name === status) return;
    if (statuses.includes(name)) {
      workspace.notify('error', `There is already a column named “${name}”`);
      return;
    }
    if (status === null) workspace.updateStatuses(space.id, [...statuses, name]);
    else {
      workspace.updateStatuses(
        space.id,
        statuses.map((item) => (item === status ? name : item)),
        { from: status, to: name }
      );
    }
  };

  const handleOnMove = (status: string, by: number) => {
    const others = statuses.filter((item) => item !== status);
    others.splice(statuses.indexOf(status) + by, 0, status);
    workspace.updateStatuses(space.id, others);
  };

  const handleOnRemove = (status: string) =>
    workspace.updateStatuses(
      space.id,
      statuses.filter((item) => item !== status),
      { from: status }
    );

  const handleOnDrop = (column: string) => {
    const page = pages.find(({ id }) => id === draggedId);
    setDraggedId(null);
    setDropColumn(null);
    if (page && (page.status ?? NONE) !== column) workspace.updateDetails(page.id, { status: column || undefined });
  };

  const draggedPage = pages.find(({ id }) => id === draggedId);
  const isDropTarget = (column: string) =>
    !!draggedPage && dropColumn === column && (draggedPage.status ?? NONE) !== column;

  const renderCard = (page: OpenPage) => (
    <Box
      key={page.id}
      component="li"
      data-glide
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', getTitle(page));
        setDraggedId(page.id);
      }}
      onDragEnd={() => {
        setDraggedId(null);
        setDropColumn(null);
      }}
      sx={{
        p: 1.5,
        pb: 0.5,
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        cursor: 'grab',
        opacity: page.id === draggedId ? 0.4 : 1,
        transform: page.id === draggedId ? 'scale(0.97)' : 'none',
        transition: `transform 0.2s ${EASE_OUT}, box-shadow 0.2s, opacity 0.2s`,
        '@media (hover: hover)': {
          '&:hover': {
            transform: draggedId ? undefined : 'translateY(-2px)',
            boxShadow: '0 6px 16px rgba(0, 0, 0, 0.12)',
          },
        },
      }}
    >
      <Link
        href={pageUrl(page.id)}
        draggable={false}
        color="inherit"
        underline="hover"
        fontWeight={600}
        sx={{ overflowWrap: 'anywhere' }}
      >
        <PageIcon icon={page.icon} />
        {getTitle(page)}
      </Link>
      {page.parentId && (
        <Typography variant="body2" color="text.secondary" noWrap>
          {getPath({ spaces, pages }, page).split(' / ').slice(1).join(' / ')}
        </Typography>
      )}
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5} mt={0.5}>
        {page.tags?.map((tag) => (
          <Chip key={tag} size="small" label={tag} />
        ))}
        <Box flexGrow={1} />
        <StatusMenu page={page} label={`Move ${getTitle(page)} to`} text="Move to" />
      </Stack>
    </Box>
  );

  return (
    <Stack height="100%">
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        gap={1.5}
        px={{ xs: 2.5, md: 4 }}
        pt={{ xs: 3, md: 4 }}
        pb={2}
      >
        <Typography variant="h1" flexGrow={1}>
          Board
        </Typography>
        {!!parents.length && (
          <TextField
            select
            label="Pages"
            value={parent?.id ?? ''}
            onChange={(event) => setParentId(event.target.value)}
            SelectProps={{ displayEmpty: true }}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 220 }}
          >
            <MenuItem value="">All in this space</MenuItem>
            {parents.map((page) => (
              <MenuItem key={page.id} value={page.id}>
                Inside {getTitle(page)}
              </MenuItem>
            ))}
          </TextField>
        )}
        <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setNamed({ status: null })}>
          Add column
        </Button>
      </Stack>
      <Glide root={board}>
        <Stack
          ref={board}
          direction="row"
          flexGrow={1}
          minHeight={0}
          gap={1.5}
          px={{ xs: 2.5, md: 4 }}
          pb={2}
          // One column at a time on a phone, with the next one just showing.
          sx={{ overflowX: 'auto', scrollSnapType: { xs: 'x proximity', md: 'none' }, scrollPaddingInline: 20 }}
        >
          {[NONE, ...statuses].map((column, index) => {
            const inColumn = cards.filter((page) => (page.status ?? NONE) === column);
            const name = column || 'No status';
            const later = draggedPage ? inColumn.findIndex((page) => page.updatedAt < draggedPage.updatedAt) : 0;
            const slot = later === -1 ? inColumn.length : later;

            return (
              <Stack
                key={column}
                component="section"
                aria-label={name}
                onDragOver={(event) => {
                  if (!draggedId) return;
                  event.preventDefault();
                  if (dropColumn !== column) setDropColumn(column);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  handleOnDrop(column);
                }}
                sx={{
                  flex: { xs: '0 0 82%', sm: '0 0 280px' },
                  minHeight: 0,
                  borderRadius: 1.5,
                  bgcolor: tint(5),
                  scrollSnapAlign: 'start',
                  transition: 'box-shadow 0.2s',
                  boxShadow: (theme) =>
                    draggedId && dropColumn === column ? `inset 0 0 0 2px ${theme.palette.primary.main}` : 'none',
                }}
              >
                <Stack direction="row" alignItems="center" spacing={1} pl={2} pr={1} minHeight={48} flexShrink={0}>
                  <Typography component="h2" fontWeight={700} noWrap>
                    {name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" flexGrow={1}>
                    {inColumn.length}
                  </Typography>
                  {column && (
                    <ActionMenu
                      label={`Actions for the column ${name}`}
                      actions={[
                        { label: 'Rename', onClick: () => setNamed({ status: column }) },
                        ...(index > 1 ? [{ label: 'Move left', onClick: () => handleOnMove(column, -1) }] : []),
                        ...(index < statuses.length
                          ? [{ label: 'Move right', onClick: () => handleOnMove(column, 1) }]
                          : []),
                        { label: 'Remove column, keep its pages', onClick: () => handleOnRemove(column) },
                      ]}
                    />
                  )}
                </Stack>
                <Stack component="ul" flexGrow={1} minHeight={0} overflow="auto" gap={1} m={0} px={1} py={0.25}>
                  {inColumn.slice(0, slot).map(renderCard)}
                  {draggedPage && (
                    // Opens where the card will be. Its margin takes back the gap that the list adds.
                    <Collapse component="li" in={isDropTarget(column)} sx={{ flexShrink: 0, mb: -1 }}>
                      <Box mb={1} height={64} border="2px dashed" borderColor="primary.main" borderRadius={1} />
                    </Collapse>
                  )}
                  {inColumn.slice(slot).map(renderCard)}
                </Stack>
                <Button
                  variant="text"
                  color="inherit"
                  startIcon={<AddIcon />}
                  onClick={() =>
                    createPage(
                      { spaceId: space.id, parentId: parent?.id ?? null },
                      { title: '', content: '', status: column || undefined }
                    )
                  }
                  sx={{ m: 0.5, flexShrink: 0, justifyContent: 'flex-start' }}
                >
                  Add a page
                </Button>
              </Stack>
            );
          })}
        </Stack>
      </Glide>
      {named && (
        <NameDialog
          title={named.status === null ? 'New column' : 'Rename column'}
          confirmLabel={named.status === null ? 'Add' : 'Rename'}
          initialName={named.status ?? ''}
          onConfirm={handleOnName}
          onClose={() => setNamed(null)}
        />
      )}
    </Stack>
  );
}
