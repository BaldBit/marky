import { useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import BoardIcon from '@mui/icons-material/ViewKanbanOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import HomeIcon from '@mui/icons-material/HomeRounded';
import SearchIcon from '@mui/icons-material/SearchRounded';
import SettingsIcon from '@mui/icons-material/SettingsRounded';
import TasksIcon from '@mui/icons-material/ChecklistRounded';

import { useBackup } from '@hooks/useBackup';
import { BOARD_URL, Route, spaceUrl, TASKS_URL, TRASH_URL } from '@hooks/useRoute';
import { Page, Space } from '@type/workspace.types';
import Logo from '@ui/Logo';
import NavRow from '@ui/NavRow';
import SponsorBadge from '@ui/SponsorBadge';
import { tint } from '@ui/theme';

import { ColorModeProps } from './ColorModeSwitch';
import PageLinks from './PageLinks';
import PageTree from './PageTree';
import SettingsDialog from './SettingsDialog';
import SpaceSwitcher from './SpaceSwitcher';

type Props = ColorModeProps & {
  space?: Space;
  favourites: Page[];
  currentPageId?: string;
  isEmpty: boolean;
  view: Route['view'];
  onSearch: () => void;
  onNewPage: () => void;
};

export default function Sidebar({
  space,
  favourites,
  currentPageId,
  isEmpty,
  view,
  onSearch,
  onNewPage,
  ...colorModeProps
}: Props) {
  const backup = useBackup();
  const [isInSettings, setIsInSettings] = useState(false);

  return (
    <Stack height="100%">
      <Stack p={1.5} pb={1}>
        <Box px={0.5} py={0.5} mb={1}>
          <Logo />
        </Box>
        <SpaceSwitcher space={space} />
        {space && (
          <Button
            fullWidth
            startIcon={<AddIcon />}
            onClick={onNewPage}
            sx={{
              my: 1.25,
              color: '#004d40',
              backgroundColor: '#e0f2f1',
              '&:hover': { backgroundColor: 'common.white' },
            }}
          >
            New page
          </Button>
        )}
        <NavRow onClick={onSearch} title="Ctrl+K, or Cmd+K on a Mac">
          <SearchIcon fontSize="small" /> Search
        </NavRow>
        <NavRow
          href={space ? spaceUrl(space.id) : '#/'}
          aria-current={view === 'home' || view === 'space' ? 'page' : undefined}
        >
          <HomeIcon fontSize="small" /> Home
        </NavRow>
        <NavRow href={TASKS_URL} aria-current={view === 'tasks' ? 'page' : undefined}>
          <TasksIcon fontSize="small" /> Tasks
        </NavRow>
        <NavRow href={BOARD_URL} aria-current={view === 'board' ? 'page' : undefined}>
          <BoardIcon fontSize="small" /> Board
        </NavRow>
      </Stack>
      <Box flexGrow={1} minHeight={0} overflow="auto" px={1.5} py={1}>
        <PageLinks title="Favourites" pages={favourites} currentPageId={currentPageId} />
        {space && (
          <>
            <Typography variant="body2" fontWeight={600} px={1.5} mb={0.5} sx={{ opacity: 0.8 }}>
              Pages
              <Box
                component="span"
                sx={{
                  fontWeight: 400,
                  display: 'none',
                  '@media (hover: none)': { display: isEmpty ? 'none' : 'inline' },
                }}
              >
                {' '}
                (hold one to move it)
              </Box>
            </Typography>
            {isEmpty && (
              <Typography variant="body2" px={1.5} py={0.5}>
                No pages yet
              </Typography>
            )}
            <PageTree spaceId={space.id} currentPageId={currentPageId} />
          </>
        )}
      </Box>
      <Stack spacing={0.25} p={1.5} borderTop={1} borderColor={tint(14)}>
        {backup.isReminding && (
          <Alert severity="info" sx={{ mb: 1, '& .MuiAlert-message': { flexGrow: 1 } }} onClose={backup.remindLater}>
            Your pages are only in this browser.
            <Button size="small" onClick={backup.backUp} sx={{ mt: 1, display: 'block' }}>
              Back up now
            </Button>
          </Alert>
        )}
        <NavRow href={TRASH_URL} aria-current={view === 'trash' ? 'page' : undefined}>
          <DeleteOutlineIcon fontSize="small" /> Trash
        </NavRow>
        <NavRow onClick={() => setIsInSettings(true)}>
          <SettingsIcon fontSize="small" /> Settings and backup
        </NavRow>
        <Box px={1.5} pt={1}>
          <SponsorBadge />
        </Box>
      </Stack>
      {isInSettings && <SettingsDialog backup={backup} onClose={() => setIsInSettings(false)} {...colorModeProps} />}
    </Stack>
  );
}
