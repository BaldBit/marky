import { useEffect, useMemo, useState } from 'react';
import { Box, Button, CircularProgress, Link, Stack, styled, Typography } from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import HistoryIcon from '@mui/icons-material/History';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';

import { useStore } from '@store';
import { LAST_SPACE_KEY } from '@constants/index';
import { useCreatePage } from '@hooks/useCreatePage';
import { useLocalStorage } from '@hooks/useLocalStorage';
import { useRecentPages } from '@hooks/useRecentPages';
import { TRASH_URL, useRoute } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import { getLivePages, liveSpaces } from '@utils/pageTree';
import { templates } from '@utils/templates';
import BackupMenu from '@globals/BackupMenu';
import FileUploader from '@globals/FileUploader';
import InstallButton from '@globals/InstallButton';
import Notice from '@globals/Notice';
import PageLinks from '@globals/PageLinks';
import PageTree from '@globals/PageTree';
import PageView from '@globals/PageView';
import PasteHtml from '@globals/PasteHtml';
import SearchDialog from '@globals/SearchDialog';
import SpaceSwitcher from '@globals/SpaceSwitcher';
import TrashView from '@globals/TrashView';
import TwoColumnLayout from '@layouts/TwoColumn';
import ActionMenu from '@ui/ActionMenu';
import { CreateIcon } from '@ui/icons/CreateIcon';
import Message from '@ui/Message';

export default function WorkspacePage() {
  const { status, spaces, pages } = useStore();
  const route = useRoute();
  const createPage = useCreatePage();
  const [lastSpaceId, setLastSpaceId] = useLocalStorage<string | null>(LAST_SPACE_KEY, null);

  const pageId = route.view === 'page' ? route.id : undefined;
  const routeSpaceId = route.view === 'space' ? route.id : pages.find((page) => page.id === pageId)?.spaceId;
  const recentPages = useRecentPages(pageId);
  // The tags to start the search with, or null while it is closed.
  const [searchTags, setSearchTags] = useState<string[] | null>(null);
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

  if (status !== 'ready') {
    return (
      <Stack height="100%" alignItems="center" justifyContent="center" p={4}>
        {status === 'loading' ? (
          <CircularProgress aria-label="Loading" />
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
    <TwoColumnLayout
      header={{
        leftContent: <Logo />,
        rightContent: [
          <Button
            key="search"
            startIcon={<SearchIcon />}
            title="Ctrl+K, or Cmd+K on a Mac"
            onClick={() => setSearchTags([])}
          >
            Search
          </Button>,
          <InstallButton key="install" />,
          <BackupMenu key="backup" />,
        ],
      }}
      leftContent={
        <Stack height="100%">
          <Stack spacing={2} p={2} sx={{ background: (theme) => theme.palette.primary.light }}>
            <SpaceSwitcher space={space} />
            {space && (
              <Stack direction="row" spacing={1}>
                <Button
                  color="secondary"
                  startIcon={<CreateIcon />}
                  onClick={() => createPage({ spaceId: space.id, parentId: null })}
                >
                  Create
                </Button>
                <ActionMenu
                  label="Create from a template"
                  icon={<ArrowDropDownIcon />}
                  actions={templates.map(({ label, create }) => ({
                    label,
                    onClick: () => createPage({ spaceId: space.id, parentId: null }, create()),
                  }))}
                />
                <FileUploader spaceId={space.id} />
                <PasteHtml spaceId={space.id} />
              </Stack>
            )}
          </Stack>
          <Box flexGrow={1} minHeight={0} overflow="auto" p={1.5}>
            <PageLinks
              title="Favourites"
              icon={<StarIcon fontSize="inherit" />}
              pages={favourites}
              currentPageId={pageId}
            />
            {isEmpty && (
              <Message
                sx={{ mt: 5, opacity: 0.5 }}
                size="small"
                image="./empty_navigation.svg"
                message={space ? 'Create, import or paste a page' : 'Create a space to start'}
              />
            )}
            {space && <PageTree spaceId={space.id} currentPageId={pageId} />}
          </Box>
          <Link
            href={TRASH_URL}
            color="inherit"
            underline="hover"
            aria-current={route.view === 'trash' ? 'page' : undefined}
            sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2, fontWeight: 600 }}
          >
            <DeleteOutlineIcon /> Trash
          </Link>
        </Stack>
      }
      rightContent={
        <>
          <Notice />
          {searchTags && (
            <SearchDialog recentPages={recentPages} initialTags={searchTags} onClose={() => setSearchTags(null)} />
          )}
          {pageId && <PageView key={pageId} pageId={pageId} onOpenTag={(tag) => setSearchTags([tag])} />}
          {route.view === 'trash' && <TrashView />}
          {!pageId && route.view !== 'trash' && (
            <Stack height="100%" justifyContent="center" alignItems="center">
              <Message
                image="./empty_files_hero.svg"
                message={space ? 'Select a page, or drop HTML or Markdown files here' : 'There are no spaces yet'}
              />
              <Box width={360} maxWidth="100%" mt={4}>
                <PageLinks title="Recently opened" icon={<HistoryIcon fontSize="inherit" />} pages={recentPages} />
              </Box>
            </Stack>
          )}
        </>
      }
    />
  );
}

const Logo = styled('div')`
  height: 34px;
  width: 104px;
  background-image: url(./marky_logo.svg);
  display: inline-block;
  box-sizing: border-box;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 90%;
`;
