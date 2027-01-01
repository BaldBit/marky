import { MouseEvent, useEffect, useMemo, useState } from 'react';
import {
  Box,
  CircularProgress,
  IconButton,
  Stack,
  Theme,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import SearchIcon from '@mui/icons-material/SearchRounded';

import { useStore } from '@store';
import { LAST_SPACE_KEY, SPLIT_QUERY } from '@constants/index';
import { Command, CommandsContext } from '@hooks/useCommands';
import { FocusModeContext } from '@hooks/useFocusMode';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { useRecentPages } from '@hooks/useRecentPages';
import { NewNoteContext, useNotes } from '@hooks/useNotes';
import { besideUrl, navigate, NOTES_URL, pageUrl, redirect, useRoute } from '@hooks/useRoute';
import { Note } from '@type/workspace.types';
import { Clip, readClip, readShare } from '@utils/clip';
import { getTitle } from '@utils/index';
import { hasSelectedText } from '@utils/keyboard';
import { findPageIds } from '@utils/links';
import { getLivePages, liveSpaces } from '@utils/pageTree';
import { ColorModeProps } from '@globals/ColorModeSwitch';
import BoardView from '@globals/BoardView';
import CalendarView from '@globals/CalendarView';
import ClipDialog from '@globals/ClipDialog';
import CreatePage from '@globals/CreatePage';
import LinkPreview from '@globals/LinkPreview';
import NoteDialog from '@globals/NoteDialog';
import NotesView from '@globals/NotesView';
import Notice from '@globals/Notice';
import PageView from '@globals/PageView';
import SearchDialog from '@globals/SearchDialog';
import Sidebar from '@globals/Sidebar';
import SpaceHome from '@globals/SpaceHome';
import TasksView from '@globals/TasksView';
import TrashView from '@globals/TrashView';
import Shell from '@layouts/Shell';
import { riseIn, toPaneTheme } from '@ui/theme';

export default function WorkspacePage(colorModeProps: ColorModeProps) {
  const { status, spaces, pages, notes } = useStore();
  const route = useRoute();
  const [lastSpaceId, setLastSpaceId] = useLocalStorage<string | null>(LAST_SPACE_KEY, null);

  const pageId = route.view === 'page' ? route.id : undefined;
  const openNote =
    route.view === 'notes' ? notes.find(({ id, deletedAt }) => id === route.id && !deletedAt) : undefined;
  const routeSpaceId =
    route.view === 'space' ? route.id : (openNote ?? pages.find((page) => page.id === pageId))?.spaceId;
  // One that is written now, over whatever is on the screen.
  const [newNote, setNewNote] = useState<Note | null>(null);
  // Two pages can be beside each other. The one that was used last is the one that commands are for.
  const hasRoomBeside = useMediaQuery(SPLIT_QUERY, { noSsr: true });
  const besideId = route.view === 'page' && hasRoomBeside ? route.besideId : undefined;
  const [usedId, setUsedId] = useState<string>();
  const activeId = besideId && usedId === besideId ? besideId : pageId;
  const recentPages = useRecentPages(activeId);
  // What to start the search with, or null while it is closed.
  const [search, setSearch] = useState<{ tags?: string[]; besideId?: string } | null>(null);
  const commands = useMemo(
    () => ({
      sources: new Set<{ current: Command[] }>(),
      isActive: true,
      openSearch: (options = {}) => setSearch(options),
    }),
    []
  );
  const inactiveCommands = useMemo(() => ({ ...commands, isActive: false }), [commands]);
  const { openSearch } = commands;
  // Only a page can be alone on the screen.
  const [isFocusWanted, setIsFocused] = useState(false);
  const isFocused = isFocusWanted && !!pageId && !besideId;
  const focusMode = useMemo(() => ({ isFocused, setIsFocused }), [isFocused]);
  const livePages = useMemo(() => getLivePages({ spaces, pages }), [spaces, pages]);
  const favourites = livePages
    .filter((page) => page.isFavourite)
    .sort((a, b) => getTitle(a).localeCompare(getTitle(b)));
  const availableSpaces = liveSpaces(spaces);
  const space =
    availableSpaces.find(({ id }) => id === routeSpaceId) ??
    availableSpaces.find(({ id }) => id === lastSpaceId) ??
    availableSpaces.at(0);
  const { create } = useNotes(space);
  // What the bookmark or the share menu brought from another site.
  const [clip, setClip] = useState<Clip | null>(null);

  useEffect(() => {
    if (space && space.id !== lastSpaceId) setLastSpaceId(space.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space?.id]);

  useEffect(() => {
    // In the capture phase, because the editor uses Cmd+K to make selected text a link, which still works, and code uses
    // Cmd+/ for comments.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      // Some keyboards need Shift for a slash.
      const isSlash = event.key === '/';
      if (!isSlash && (event.key.toLowerCase() !== 'k' || event.shiftKey || hasSelectedText())) return;
      // A dialog that is open keeps the keyboard to itself.
      if (document.querySelector('.MuiDialog-root')) return;

      event.preventDefault();
      event.stopPropagation();
      openSearch();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [openSearch]);

  useEffect(() => {
    const takeClip = () => {
      const found = readClip(window.location.hash);
      if (!found) return;
      setClip(found);
      // It can be very long, and would come back with every reload.
      redirect('#/');
    };
    takeClip();
    const shared = readShare(window.location.search);
    if (shared) {
      setClip(shared);
      window.history.replaceState(null, '', `${window.location.pathname}#/`);
    }
    window.addEventListener('hashchange', takeClip);
    return () => window.removeEventListener('hashchange', takeClip);
  }, []);

  useEffect(() => {
    if (!pageId) setIsFocused(false);
  }, [pageId]);

  useEffect(() => {
    if (!isFocused) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      // Menus and dialogs close first.
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('.MuiModal-root:not(.MuiModal-hidden)')
      ) {
        setIsFocused(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isFocused]);

  if (status !== 'ready') {
    return (
      <Stack height="100%" alignItems="center" justifyContent="center" p={4} color="common.white">
        {status === 'loading' ? (
          <CircularProgress color="inherit" aria-label="Loading" />
        ) : (
          <Typography role="alert">
            Your pages could not be opened. The browser may be blocking storage, as some private windows do. Allow it
            for this site, then reload.
          </Typography>
        )}
      </Stack>
    );
  }

  const isEmpty = !space || !livePages.some((page) => page.spaceId === space.id);

  const openNewNote = (values?: Partial<Note>) => space && setNewNote(create(values));

  const openTag = (tag: string) => openSearch({ tags: [tag] });

  /** Links in one of two pages open in its place, so that the other one stays. */
  const handleOnPaneClick = (event: MouseEvent, id: string) => {
    if (!besideId || !pageId || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const [linkedId] = findPageIds((event.target as Element).closest?.('a')?.getAttribute('href') ?? '');
    if (!linkedId) return;
    event.preventDefault();
    if (linkedId !== pageId && linkedId !== besideId) {
      navigate(id === pageId ? besideUrl(linkedId, besideId) : besideUrl(pageId, linkedId));
    }
  };

  const renderPane = (id: string, otherId?: string) => (
    <Box
      key={id}
      flex="1 1 0"
      minWidth={0}
      height="100%"
      onFocusCapture={() => setUsedId(id)}
      onPointerDownCapture={() => setUsedId(id)}
      onClickCapture={(event) => handleOnPaneClick(event, id)}
      sx={{ animation: riseIn, '& + &': { borderLeft: 1, borderColor: 'divider' } }}
    >
      <CommandsContext.Provider value={id === activeId ? commands : inactiveCommands}>
        <PageView pageId={id} onOpenTag={openTag} onClose={otherId ? () => navigate(pageUrl(otherId)) : undefined} />
      </CommandsContext.Provider>
    </Box>
  );

  return (
    <FocusModeContext.Provider value={focusMode}>
      <NewNoteContext.Provider value={openNewNote}>
        <CommandsContext.Provider value={commands}>
          <CreatePage space={space}>
            {({ openDialog, importOptions, onSaveFromWeb }) => (
              <Shell
                location={window.location.hash}
                isFocused={isFocused}
                topBarAction={
                  <>
                    <IconButton color="inherit" aria-label="Search" onClick={() => openSearch()}>
                      <SearchIcon />
                    </IconButton>
                    {space && (
                      <IconButton color="inherit" aria-label="New page" onClick={openDialog}>
                        <AddIcon />
                      </IconButton>
                    )}
                  </>
                }
                sidebar={
                  <Sidebar
                    space={space}
                    favourites={favourites}
                    currentPageId={activeId}
                    isEmpty={isEmpty}
                    view={route.view}
                    onSearch={() => openSearch()}
                    onNewPage={openDialog}
                    {...colorModeProps}
                  />
                }
              >
                <Notice />
                <LinkPreview />
                {search && (
                  <SearchDialog
                    space={space}
                    recentPages={recentPages}
                    initialTags={search.tags ?? []}
                    besideId={search.besideId}
                    onClose={() => setSearch(null)}
                  />
                )}
                {clip && space && <ClipDialog clip={clip} space={space} onClose={() => setClip(null)} />}
                {newNote && <NoteDialog key={newNote.id} note={newNote} onClose={() => setNewNote(null)} />}
                {openNote && <NoteDialog key={openNote.id} note={openNote} onClose={() => redirect(NOTES_URL)} />}
                {/* A new key for every view, so that each one arrives. */}
                {pageId ? (
                  <ThemeProvider theme={besideId ? toPaneTheme : (theme: Theme) => theme}>
                    <Stack direction="row" height="100%">
                      {renderPane(pageId, besideId)}
                      {besideId && renderPane(besideId, pageId)}
                    </Stack>
                  </ThemeProvider>
                ) : (
                  <Box key={`${route.view} ${space?.id}`} height="100%" sx={{ animation: riseIn }}>
                    {route.view === 'trash' && <TrashView />}
                    {route.view === 'tasks' && <TasksView space={space} />}
                    {route.view === 'board' && <BoardView space={space} />}
                    {route.view === 'notes' && <NotesView space={space} />}
                    {route.view === 'calendar' && <CalendarView space={space} />}
                    {(route.view === 'home' || route.view === 'space') && (
                      <SpaceHome
                        space={space}
                        isEmpty={isEmpty}
                        recentPages={recentPages}
                        favourites={favourites}
                        importOptions={importOptions}
                        onNewPage={openDialog}
                        onSaveFromWeb={onSaveFromWeb}
                      />
                    )}
                  </Box>
                )}
              </Shell>
            )}
          </CreatePage>
        </CommandsContext.Provider>
      </NewNoteContext.Provider>
    </FocusModeContext.Provider>
  );
}
