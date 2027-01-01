import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Link,
  Menu,
  MenuItem,
  Stack,
  Theme,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import PageIcon from '@mui/icons-material/ArticleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditIcon from '@mui/icons-material/EditOutlined';
import GroupIcon from '@mui/icons-material/HighlightAltRounded';
import RemoveGroupIcon from '@mui/icons-material/LayersClearOutlined';
import PinIcon from '@mui/icons-material/PushPinOutlined';

import { useStore } from '@store';
import { NOTES_LAYOUT_KEY } from '@constants/index';
import { useCommands } from '@hooks/useCommands';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { useNewNote, useNotes } from '@hooks/useNotes';
import { navigate, noteUrl } from '@hooks/useRoute';
import { Note, NoteGroup, Space } from '@type/workspace.types';
import { fromPaste, toCopiedContent } from '@utils/clipboard';
import { count } from '@utils/index';
import {
  Box as Area,
  contains,
  findFreeSpot,
  findGroupAt,
  getNoteTitle,
  getPaper,
  GROUP_SIZE,
  newNote,
  NOTE_WIDTH,
  Point,
  sortNotes,
  toBox,
} from '@utils/noteBoard';
import { toPlainText } from '@utils/search';
import ActionMenu, { Action } from '@ui/ActionMenu';
import EmptyState from '@ui/EmptyState';
import Glide from '@ui/Glide';
import NameDialog from '@ui/NameDialog';
import { dropIn, tint } from '@ui/theme';

import NoteCard, { paperSx } from './NoteCard';
import NoteColors from './NoteColors';
import NotesCanvas from './NotesCanvas';

const LAYOUTS = { canvas: 'Canvas', grid: 'Grid', list: 'List' };
type Layout = keyof typeof LAYOUTS;

/** How far a new note stays below others. */
const GAP = 16;

type Props = { space?: Space };

/** The notes of a space: anywhere on a canvas, as cards, or as rows. */
export default function NotesView({ space }: Props) {
  const { workspace } = useStore();
  const { notes, groups, add, trash, setGroup, makePage, setTask } = useNotes(space);
  const openNewNote = useNewNote();
  const isSmall = useMediaQuery<Theme>((theme) => theme.breakpoints.down('md'), { noSsr: true });
  // Until one is picked, small screens start with the layout that needs no dragging.
  const [picked, setPicked] = useLocalStorage<Layout | null>(NOTES_LAYOUT_KEY, null);
  const layout = picked ?? (isSmall ? 'grid' : 'canvas');
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  // The group that gets a name and color. Without an id it is a new one.
  const [edited, setEdited] = useState<Partial<NoteGroup> | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [groupMenu, setGroupMenu] = useState<HTMLElement | null>(null);
  const center = useRef<(() => Point) | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // Some may have been deleted since they were picked.
  const chosen = notes.filter(({ id }) => selectedIds?.includes(id));

  /** Where a note goes that is made here: in the middle of the canvas, or anywhere that is free. */
  const getPlace = (at?: Point): Partial<Note> => {
    const middle = at ?? center.current?.();
    if (!middle) return {};
    const x = Math.round(middle.x - NOTE_WIDTH / 2);
    let y = Math.round(middle.y - 40);
    // Below what is there already, unless the place was picked.
    const boxes = at ? [] : notes.map(toBox).filter((box) => box.x < x + NOTE_WIDTH && x < box.x + box.width);
    boxes
      .sort((a, b) => a.y - b.y)
      .forEach((box) => {
        if (box.y < y + 80 && y < box.y + box.height) y = Math.round(box.y + box.height) + GAP;
      });
    return { x, y, groupId: findGroupAt({ x: middle.x, y: y + 40 }, groups)?.id ?? null };
  };

  const handleOnNewGroup = () => (layout === 'canvas' ? setIsDrawing(true) : setEdited({}));

  useCommands(
    space
      ? [
          { group: 'Notes', title: 'New group', icon: <GroupIcon fontSize="small" />, run: handleOnNewGroup },
          ...(Object.keys(LAYOUTS) as Layout[])
            .filter((name) => name !== layout)
            .map((name) => ({
              group: 'Notes',
              title: `Show notes as a ${LAYOUTS[name].toLowerCase()}`,
              words: 'layout view',
              run: () => setPicked(name),
            })),
        ]
      : []
  );

  const latestPaste = useRef<(event: ClipboardEvent) => void>(() => undefined);
  latestPaste.current = async (event) => {
    if ((event.target as Element).closest?.('input, textarea, [contenteditable="true"]')) return;
    if (!space || document.querySelector('.MuiDialog-root')) return;
    event.preventDefault();
    try {
      const content = await toCopiedContent(fromPaste(event));
      if (content) await add(content, getPlace());
      else workspace.notify('info', 'There is no text or image to paste');
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'Could not paste: the browser storage is full or blocked.');
    }
  };
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => latestPaste.current(event);
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  useEffect(() => {
    if (!isDrawing) return;
    const handleKeyDown = ({ key }: globalThis.KeyboardEvent) => key === 'Escape' && setIsDrawing(false);
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawing]);

  if (!space) {
    return (
      <Typography p={3} color="text.secondary">
        There are no spaces yet. Open the space list in the sidebar to create one.
      </Typography>
    );
  }

  const handleOnPress = ({ id }: Note) => {
    if (!selectedIds) navigate(noteUrl(id));
    else setSelectedIds(selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]);
  };

  const handleOnNameGroup = async (name: string) => {
    const { id, color, ...box } = edited!;
    if (id) {
      workspace.updateNotes([], [{ id, name, color }]);
      return;
    }
    const area = { ...GROUP_SIZE, ...findFreeSpot(GROUP_SIZE, notes, groups), ...box };
    const group: NoteGroup = { id: newNote(space.id).id, spaceId: space.id, name, color, ...area };
    // It takes in the notes that it was drawn around.
    const inside = notes
      .filter((note) => {
        const { x, y, width, height } = toBox(note);
        return (
          !groups.some((item) => item.id === note.groupId) && contains(area, { x: x + width / 2, y: y + height / 2 })
        );
      })
      .map(({ id: noteId }) => ({ id: noteId, groupId: group.id }));
    if (await workspace.addNotes([], [group])) await workspace.updateNotes(inside);
  };

  const handleOnDraw = (box: Area | null) => {
    setIsDrawing(false);
    const at = center.current?.() ?? { x: 0, y: 0 };
    const usual = { x: at.x - GROUP_SIZE.width / 2, y: at.y - GROUP_SIZE.height / 2, ...GROUP_SIZE };
    const { x, y, width, height } = box ?? usual;
    setEdited({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) });
  };

  const renderGroupMenu = (group: NoteGroup) => {
    const inGroup = sortNotes(notes.filter(({ groupId }) => groupId === group.id));
    return (
      <ActionMenu
        label={`Actions for the group ${group.name}`}
        actions={[
          { label: 'Name and color…', icon: <EditIcon fontSize="small" />, onClick: () => setEdited(group) },
          ...(inGroup.length
            ? [
                {
                  label: 'Turn into a page',
                  icon: <PageIcon fontSize="small" />,
                  onClick: () => makePage(inGroup, group.name),
                },
              ]
            : []),
          {
            label: 'Remove the group, keep its notes',
            icon: <RemoveGroupIcon fontSize="small" />,
            onClick: () => workspace.removeNoteGroup(group.id),
          },
        ]}
      />
    );
  };

  const getActions = (note: Note): Action[] => [
    { label: 'Open', icon: <EditIcon fontSize="small" />, onClick: () => navigate(noteUrl(note.id)) },
    {
      label: note.isPinned ? 'Unpin' : 'Pin to the top',
      icon: <PinIcon fontSize="small" />,
      onClick: () => workspace.updateNotes([{ id: note.id, isPinned: !note.isPinned }]),
    },
    { label: 'Turn into a page', icon: <PageIcon fontSize="small" />, onClick: () => makePage([note]), divider: true },
    {
      label: 'Move to trash',
      icon: <DeleteOutlineIcon fontSize="small" />,
      onClick: () => trash([note.id]),
      isDanger: true,
    },
  ];

  const dragProps = (note: Note) => ({
    'data-glide': true,
    draggable: !selectedIds,
    onDragStart: (event: React.DragEvent) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', getNoteTitle(note));
      setDraggedId(note.id);
    },
    onDragEnd: () => {
      setDraggedId(null);
      setDropId(null);
    },
  });

  const renderCard = (note: Note) => {
    const isSelected = selectedIds ? selectedIds.includes(note.id) : undefined;
    return (
      <Box
        key={note.id}
        {...dragProps(note)}
        role="group"
        tabIndex={0}
        aria-label={`Note: ${getNoteTitle(note)}`}
        onClick={(event) => {
          if (!(event.target as Element).closest('a, input, summary')) handleOnPress(note);
        }}
        onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && handleOnPress(note)}
        sx={[
          {
            position: 'relative',
            breakInside: 'avoid',
            mb: 1.5,
            p: 1.75,
            border: 1,
            borderRadius: 1.5,
            cursor: 'pointer',
            overflowWrap: 'anywhere',
            opacity: note.id === draggedId ? 0.4 : 1,
            transition: 'box-shadow 0.2s, opacity 0.2s',
            '@media (hover: hover)': { '&:hover': { boxShadow: '0 6px 16px rgba(0, 0, 0, 0.12)' } },
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
          },
          paperSx(note.color),
          !!isSelected && { outline: '2px solid', outlineColor: 'primary.main' },
        ]}
      >
        {/* A long note only shows its start. */}
        <Box sx={{ maxHeight: 320, overflow: 'hidden' }}>
          <NoteCard note={note} isSelected={isSelected} onTask={setTask} />
        </Box>
        {!selectedIds && (
          <Box
            onClick={(event) => event.stopPropagation()}
            sx={{ display: 'flex', justifyContent: 'flex-end', mb: -1, mr: -1 }}
          >
            <ActionMenu label={`Actions for ${getNoteTitle(note)}`} actions={getActions(note)} />
          </Box>
        )}
      </Box>
    );
  };

  const renderRow = (note: Note) => {
    const title = getNoteTitle(note);
    const rest = toPlainText(note.content).slice(title.length).trim();
    return (
      <Stack
        key={note.id}
        {...dragProps(note)}
        direction="row"
        alignItems="center"
        gap={1.5}
        px={1.5}
        sx={{
          minHeight: 56,
          opacity: note.id === draggedId ? 0.4 : 1,
          '&:hover': { bgcolor: tint(5) },
          '& + &': { borderTop: 1, borderColor: 'divider' },
        }}
      >
        <Box
          aria-hidden
          sx={[{ width: 14, height: 14, flexShrink: 0, border: 1, borderRadius: 999 }, paperSx(note.color, 70)]}
        />
        <Link
          href={noteUrl(note.id)}
          draggable={false}
          color="inherit"
          underline="none"
          aria-pressed={selectedIds ? selectedIds.includes(note.id) : undefined}
          onClick={(event) => {
            if (!selectedIds) return;
            event.preventDefault();
            handleOnPress(note);
          }}
          sx={{ flexGrow: 1, minWidth: 0, py: 1 }}
        >
          <Typography noWrap fontWeight={600} color={selectedIds?.includes(note.id) ? 'primary' : undefined}>
            {note.isPinned && <PinIcon titleAccess="Pinned" sx={{ fontSize: 16, mr: 0.5, verticalAlign: '-0.15em' }} />}
            {selectedIds?.includes(note.id) && '✓ '}
            {title}
          </Typography>
          {rest && (
            <Typography noWrap variant="body2" color="text.secondary">
              {rest.slice(0, 160)}
            </Typography>
          )}
        </Link>
        <Typography variant="body2" color="text.secondary" flexShrink={0} display={{ xs: 'none', sm: 'block' }}>
          {new Date(note.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
        </Typography>
        <ActionMenu label={`Actions for ${title}`} actions={getActions(note)} />
      </Stack>
    );
  };

  /** Notes under the name of their group. One can be dragged to another. */
  const renderSection = (group: NoteGroup | null) => {
    const groupIds = new Set(groups.map(({ id }) => id));
    const inSection = sortNotes(
      notes.filter(({ groupId }) => (group ? groupId === group.id : !groupId || !groupIds.has(groupId)))
    );
    const id = group?.id ?? '';
    if (!group && !inSection.length && !draggedId) return null;

    return (
      <Box
        key={id}
        component="section"
        aria-label={group?.name ?? 'Notes without a group'}
        onDragOver={(event) => {
          if (!draggedId) return;
          event.preventDefault();
          if (dropId !== id) setDropId(id);
        }}
        onDrop={(event) => {
          event.preventDefault();
          if (draggedId) setGroup([draggedId], group?.id ?? null);
          setDraggedId(null);
          setDropId(null);
        }}
        sx={{
          mb: 2,
          p: 1.5,
          borderRadius: 2,
          '--note-base': ({ palette }) => palette.background.paper,
          bgcolor: group ? getPaper(group.color, 9) ?? tint(4) : undefined,
          boxShadow: ({ palette }) => (draggedId && dropId === id ? `inset 0 0 0 2px ${palette.primary.main}` : 'none'),
          transition: 'box-shadow 0.15s',
        }}
      >
        {(group || !!groups.length) && (
          <Stack data-glide direction="row" alignItems="center" minHeight={40} pl={0.5} mb={0.5}>
            <Typography component="h2" fontWeight={700} noWrap flexGrow={1}>
              {group?.name ?? 'Without a group'}
            </Typography>
            {group && (
              <Button
                variant="text"
                size="small"
                color="inherit"
                startIcon={<AddIcon />}
                aria-label={`Add a note to ${group.name}`}
                onClick={() => openNewNote({ groupId: group.id })}
              >
                Add note
              </Button>
            )}
            {group && renderGroupMenu(group)}
          </Stack>
        )}
        {!inSection.length && (
          <Typography variant="body2" color="text.secondary" pl={0.5} pb={1}>
            No notes yet
          </Typography>
        )}
        {layout === 'grid' ? (
          <Box sx={{ columnWidth: 230, columnGap: 1.5 }}>{inSection.map(renderCard)}</Box>
        ) : (
          inSection.map(renderRow)
        )}
      </Box>
    );
  };

  const isEmpty = !notes.length && !groups.length;
  const barButton = { variant: 'text', size: 'small', color: 'inherit', disabled: !chosen.length } as const;

  let content: ReactNode;
  if (isEmpty) {
    content = (
      <Box height="100%" overflow="auto">
        <EmptyState
          drawing="notes"
          title="Jot something down"
          action={
            <Button startIcon={<AddIcon />} onClick={() => openNewNote()}>
              Write a note
            </Button>
          }
        >
          Notes are for what is too small for a page. Paste text, a link or an image here and it becomes a note.
        </EmptyState>
      </Box>
    );
  } else if (layout === 'canvas') {
    content = (
      <NotesCanvas
        key={space.id}
        notes={notes}
        groups={groups}
        selectedIds={selectedIds}
        isDrawing={isDrawing}
        centerRef={center}
        renderGroupMenu={renderGroupMenu}
        onPress={handleOnPress}
        onAdd={(place) => openNewNote(getPlace(place))}
        onDraw={handleOnDraw}
        onTrash={trash}
        onTask={setTask}
      />
    );
  } else {
    content = (
      <Box ref={list} height="100%" overflow="auto" px={{ xs: 1, sm: 2.5 }} pb={10}>
        <Glide root={list}>
          {[...groups].sort((a, b) => a.name.localeCompare(b.name)).map(renderSection)}
          {renderSection(null)}
        </Glide>
      </Box>
    );
  }

  return (
    <Stack height="100%" position="relative">
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        gap={1}
        px={{ xs: 2, sm: 4 }}
        pt={{ xs: 2.5, md: 4 }}
        pb={1.5}
        borderBottom={layout === 'canvas' && !isEmpty ? 1 : 0}
        borderColor="divider"
      >
        <Typography variant="h1" flexGrow={1}>
          Notes
        </Typography>
        {!isEmpty && (
          <>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              aria-label="How to show the notes"
              value={layout}
              onChange={(_, value: Layout | null) => {
                if (!value) return;
                setIsDrawing(false);
                setPicked(value);
              }}
            >
              {Object.entries(LAYOUTS).map(([value, label]) => (
                <ToggleButton key={value} value={value}>
                  {label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            {!selectedIds && (
              <Button variant="text" size="small" color="inherit" onClick={() => setSelectedIds([])}>
                Select
              </Button>
            )}
            <Button variant="outlined" onClick={handleOnNewGroup}>
              New group
            </Button>
            <Button startIcon={<AddIcon />} onClick={() => openNewNote(getPlace())}>
              New note
            </Button>
          </>
        )}
      </Stack>
      <Box flexGrow={1} minHeight={0}>
        {content}
      </Box>

      {(isDrawing || selectedIds) && (
        <Stack
          role="group"
          aria-label={isDrawing ? 'New group' : 'Selected notes'}
          direction="row"
          flexWrap="wrap"
          alignItems="center"
          justifyContent="center"
          columnGap={0.5}
          sx={{
            position: 'absolute',
            left: '50%',
            translate: '-50% 0',
            // Above the messages and the buttons that zoom.
            bottom: 76,
            width: 'max-content',
            maxWidth: 'calc(100% - 24px)',
            p: 1,
            pl: 2,
            borderRadius: 3,
            zIndex: 3,
            color: 'common.white',
            bgcolor: 'background.default',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.3)',
            animation: dropIn,
            '& .Mui-disabled': { color: 'inherit !important', opacity: 0.5 },
          }}
        >
          <Typography role="status" variant="body2" fontWeight={700} mr={1}>
            {isDrawing && 'Drag to draw the group, or press for one of the usual size'}
            {!isDrawing && (chosen.length ? `${chosen.length} selected` : 'Pick some notes')}
          </Typography>
          {isDrawing ? (
            <Button variant="text" size="small" color="inherit" onClick={() => setIsDrawing(false)}>
              Cancel
            </Button>
          ) : (
            <>
              <Button
                {...barButton}
                startIcon={<PageIcon />}
                onClick={() => makePage(chosen, chosen.length > 1 ? '' : undefined)}
              >
                Turn into a page
              </Button>
              {!!groups.length && (
                <Button {...barButton} startIcon={<GroupIcon />} onClick={(event) => setGroupMenu(event.currentTarget)}>
                  Group
                </Button>
              )}
              <Button
                {...barButton}
                startIcon={<DeleteOutlineIcon />}
                onClick={async () => (await trash(chosen.map(({ id }) => id))) && setSelectedIds(null)}
              >
                Trash
              </Button>
              <Button variant="text" size="small" color="inherit" onClick={() => setSelectedIds(null)}>
                Done
              </Button>
            </>
          )}
        </Stack>
      )}
      <Menu
        anchorEl={groupMenu}
        open={!!groupMenu}
        onClose={() => setGroupMenu(null)}
        MenuListProps={{ 'aria-label': `Move ${count(chosen.length, 'note')} to` }}
      >
        {[...groups, null].map((group) => (
          <MenuItem
            key={group?.id ?? ''}
            onClick={() => {
              setGroupMenu(null);
              setGroup(
                chosen.map(({ id }) => id),
                group?.id ?? null
              );
              setSelectedIds(null);
            }}
          >
            {group?.name ?? 'No group'}
          </MenuItem>
        ))}
      </Menu>
      {edited && (
        <NameDialog
          title={edited.id ? 'Name and color' : 'New group'}
          confirmLabel={edited.id ? 'Save' : 'Create'}
          initialName={edited.name}
          onConfirm={handleOnNameGroup}
          onClose={() => setEdited(null)}
        >
          <Box mb={2} ml={-0.75}>
            <NoteColors color={edited.color} onChange={(color) => setEdited({ ...edited, color })} />
          </Box>
        </NameDialog>
      )}
    </Stack>
  );
}
