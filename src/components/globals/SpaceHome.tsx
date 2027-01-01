import { ReactNode, useMemo } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import BookmarkIcon from '@mui/icons-material/BookmarkAddRounded';

import { useStore } from '@store';
import { useNotes } from '@hooks/useNotes';
import { navigate, NOTES_URL, noteUrl, TASKS_URL } from '@hooks/useRoute';
import { getTaskKey, useTasks } from '@hooks/useTasks';
import { Page, Space } from '@type/workspace.types';
import { getLiveNotes, getNoteTitle, sortNotes } from '@utils/noteBoard';
import { getLivePages } from '@utils/pageTree';
import { getDueGroup } from '@utils/tasks';
import { tint } from '@ui/theme';

import NewPageOptions, { ImportOption } from './NewPageOptions';
import NoteCard, { paperSx } from './NoteCard';
import PageCard from './PageCard';
import PageLinks from './PageLinks';
import QuickNote from './QuickNote';
import SpaceMenu from './SpaceMenu';
import TaskRow from './TaskRow';
import Welcome from './Welcome';

const MAX_PAGES = 6;
const MAX_TASKS = 5;
const MAX_NOTES = 4;

type SectionProps = { id: string; title: string; action?: ReactNode; isBox?: boolean; children: ReactNode };

function Section({ id, title, action, isBox, children }: SectionProps) {
  return (
    <Box
      component="section"
      aria-labelledby={id}
      minWidth={0}
      sx={isBox ? { p: 2.5, borderRadius: 2, bgcolor: tint(4) } : undefined}
    >
      <Stack direction="row" flexWrap="wrap" alignItems="center" minHeight={36} mb={1}>
        <Typography id={id} component="h2" fontWeight={700} fontSize="1.125rem" flexGrow={1}>
          {title}
        </Typography>
        <Box ml="auto">{action}</Box>
      </Stack>
      {children}
    </Box>
  );
}

type Props = {
  space?: Space;
  isEmpty: boolean;
  recentPages: Page[];
  favourites: Page[];
  importOptions: ImportOption[];
  onNewPage: () => void;
  onSaveFromWeb?: () => void;
};

/** What a space shows while none of its pages is open: what is due, what was open last, and room for a note. */
export default function SpaceHome({
  space,
  isEmpty,
  recentPages,
  favourites,
  importOptions,
  onNewPage,
  onSaveFromWeb,
}: Props) {
  const { spaces, pages, notes: allNotes } = useStore();
  const { notes, add, setTask } = useNotes(space);
  const { items, setDone, setDue } = useTasks('space', space);

  // Those that were opened, and then those that changed last.
  const shownPages = useMemo(() => {
    const inSpace = getLivePages({ spaces, pages })
      .filter((page) => page.spaceId === space?.id && !page.isTemplate)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return [...new Set([...recentPages.filter((page) => inSpace.some(({ id }) => id === page.id)), ...inSpace])].slice(
      0,
      MAX_PAGES
    );
  }, [spaces, pages, recentPages, space?.id]);

  if (!space) {
    return (
      <Box p={{ xs: 2.5, md: 5 }}>
        <Typography variant="h1">There are no spaces yet</Typography>
        <Typography color="text.secondary" mt={1}>
          A space holds pages about one subject. Open the space list in the sidebar to create one.
        </Typography>
      </Box>
    );
  }

  const isFirstVisit = !getLivePages({ spaces, pages }).length && !getLiveNotes(allNotes, spaces).length;
  const dueItems = items.filter(({ task }) => ['Overdue', 'Today'].includes(getDueGroup(task)));
  const pinned = sortNotes(notes.filter(({ isPinned }) => isPinned)).slice(0, MAX_NOTES);
  const ownFavourites = favourites.filter((page) => page.spaceId === space.id);

  let content: ReactNode;
  if (isFirstVisit) content = <Welcome spaceId={space.id} importOptions={importOptions} />;
  else {
    content = (
      <>
        <Stack direction="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1} mb={3}>
          <Typography variant="h1" minWidth={0} sx={{ overflowWrap: 'anywhere' }}>
            {space.name}
          </Typography>
          <SpaceMenu key={space.id} space={space} />
        </Stack>
        <Stack gap={4}>
          <Box display="grid" gap={2} gridTemplateColumns={{ md: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
            <Section
              isBox
              id="quick-note"
              title="Quick note"
              action={
                <Button href={NOTES_URL} variant="text" size="small">
                  All notes
                </Button>
              }
            >
              <QuickNote onAdd={add} />
            </Section>
            <Section
              isBox
              id="due-tasks"
              title="To do today"
              action={
                <Button href={TASKS_URL} variant="text" size="small">
                  All tasks
                </Button>
              }
            >
              {dueItems.slice(0, MAX_TASKS).map((item) => (
                <TaskRow key={getTaskKey(item)} item={item} hasPage onDone={setDone} onDue={setDue} />
              ))}
              {dueItems.length > MAX_TASKS && (
                <Typography variant="body2" color="text.secondary" mt={1}>
                  {dueItems.length - MAX_TASKS} more under All tasks
                </Typography>
              )}
              {!dueItems.length && (
                <Typography color="text.secondary">
                  Nothing is due. A checkbox with a due date, in any page or note, shows up here on its day.
                </Typography>
              )}
            </Section>
          </Box>
          {!!pinned.length && (
            <Section id="pinned-notes" title="Pinned notes">
              <Box display="grid" gap={1.5} gridTemplateColumns="repeat(auto-fill, minmax(min(100%, 220px), 1fr))">
                {pinned.map((note) => (
                  <Box
                    key={note.id}
                    role="group"
                    tabIndex={0}
                    aria-label={`Note: ${getNoteTitle(note)}`}
                    onClick={(event) => {
                      if (!(event.target as Element).closest('a, input, summary')) navigate(noteUrl(note.id));
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && event.target === event.currentTarget) navigate(noteUrl(note.id));
                    }}
                    sx={[
                      {
                        position: 'relative',
                        maxHeight: 200,
                        overflow: 'hidden',
                        p: 1.75,
                        border: 1,
                        borderRadius: 1.5,
                        cursor: 'pointer',
                        overflowWrap: 'anywhere',
                        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                      },
                      paperSx(note.color),
                    ]}
                  >
                    <NoteCard note={note} onTask={setTask} />
                  </Box>
                ))}
              </Box>
            </Section>
          )}
          {isEmpty ? (
            <Section id="first-page" title="Make the first page of this space">
              <NewPageOptions spaceId={space.id} importOptions={importOptions} />
            </Section>
          ) : (
            <Section
              id="recent-pages"
              title="Recent pages"
              action={
                <>
                  {onSaveFromWeb && (
                    <Button variant="text" size="small" startIcon={<BookmarkIcon />} onClick={onSaveFromWeb}>
                      Save from a website
                    </Button>
                  )}
                  <Button variant="text" size="small" startIcon={<AddIcon />} onClick={onNewPage}>
                    New page
                  </Button>
                </>
              }
            >
              <Box display="grid" gap={1.5} gridTemplateColumns="repeat(auto-fill, minmax(min(100%, 250px), 1fr))">
                {shownPages.map((page) => (
                  <PageCard key={page.id} page={page} />
                ))}
              </Box>
            </Section>
          )}
          {!!ownFavourites.length && (
            <Box mx={-1.5}>
              <PageLinks title="Favourites" pages={ownFavourites} />
            </Box>
          )}
        </Stack>
      </>
    );
  }

  return (
    <Box height="100%" overflow="auto" px={{ xs: 2, sm: 3, md: 5 }} py={{ xs: 3, md: 5 }}>
      <Box maxWidth={1080} mx="auto">
        {content}
      </Box>
    </Box>
  );
}
