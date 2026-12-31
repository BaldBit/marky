import { useEffect, useMemo, useState } from 'react';
import { Box, CircularProgress, IconButton, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import SearchIcon from '@mui/icons-material/SearchRounded';

import { useStore } from '@store';
import { LAST_SPACE_KEY } from '@constants/index';
import { FocusModeContext } from '@hooks/useFocusMode';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { useRecentPages } from '@hooks/useRecentPages';
import { useRoute } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import { getLivePages, liveSpaces } from '@utils/pageTree';
import { ColorModeProps } from '@globals/ColorModeSwitch';
import BoardView from '@globals/BoardView';
import CreatePage from '@globals/CreatePage';
import LinkPreview from '@globals/LinkPreview';
import Notice from '@globals/Notice';
import PageView from '@globals/PageView';
import SearchDialog from '@globals/SearchDialog';
import Sidebar from '@globals/Sidebar';
import SpaceHome from '@globals/SpaceHome';
import TasksView from '@globals/TasksView';
import TrashView from '@globals/TrashView';
import Shell from '@layouts/Shell';
import { riseIn } from '@ui/theme';

export default function WorkspacePage(colorModeProps: ColorModeProps) {
  const { status, spaces, pages } = useStore();
  const route = useRoute();
  const [lastSpaceId, setLastSpaceId] = useLocalStorage<string | null>(LAST_SPACE_KEY, null);

  const pageId = route.view === 'page' ? route.id : undefined;
  const routeSpaceId = route.view === 'space' ? route.id : pages.find((page) => page.id === pageId)?.spaceId;
  const recentPages = useRecentPages(pageId);
  // The tags to start the search with, or null while it is closed.
  const [searchTags, setSearchTags] = useState<string[] | null>(null);
  // Only a page can be alone on the screen.
  const [isFocusWanted, setIsFocused] = useState(false);
  const isFocused = isFocusWanted && !!pageId;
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

  useEffect(() => {
    if (space && space.id !== lastSpaceId) setLastSpaceId(space.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space?.id]);

  useEffect(() => {
    // In the capture phase, because the editor uses the same keys to make selected text a link. That still works.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey)
        return;
      const hasSelectedText = document.activeElement?.closest('.mdxeditor') && !!window.getSelection()?.toString();
      // A dialog that is open keeps the keyboard to itself.
      if (hasSelectedText || document.querySelector('.MuiDialog-root')) return;

      event.preventDefault();
      event.stopPropagation();
      setSearchTags([]);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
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

  return (
    <FocusModeContext.Provider value={focusMode}>
      <CreatePage space={space}>
        {({ openDialog, importOptions }) => (
          <Shell
            location={window.location.hash}
            isFocused={isFocused}
            topBarAction={
              <>
                <IconButton color="inherit" aria-label="Search" onClick={() => setSearchTags([])}>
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
                currentPageId={pageId}
                isEmpty={isEmpty}
                view={route.view}
                onSearch={() => setSearchTags([])}
                onNewPage={openDialog}
                {...colorModeProps}
              />
            }
          >
            <Notice />
            <LinkPreview />
            {searchTags && (
              <SearchDialog recentPages={recentPages} initialTags={searchTags} onClose={() => setSearchTags(null)} />
            )}
            {/* A new key for every view, so that each one arrives. */}
            <Box key={pageId ?? `${route.view} ${space?.id}`} height="100%" sx={{ animation: riseIn }}>
              {pageId && <PageView pageId={pageId} onOpenTag={(tag) => setSearchTags([tag])} />}
              {route.view === 'trash' && <TrashView />}
              {route.view === 'tasks' && <TasksView space={space} />}
              {route.view === 'board' && <BoardView space={space} />}
              {(route.view === 'home' || route.view === 'space') && (
                <SpaceHome space={space} isEmpty={isEmpty} recentPages={recentPages} importOptions={importOptions} />
              )}
            </Box>
          </Shell>
        )}
      </CreatePage>
    </FocusModeContext.Provider>
  );
}
