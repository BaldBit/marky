import { useState, useCallback } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import BoardIcon from '@mui/icons-material/ViewKanbanOutlined';
import ThemeIcon from '@mui/icons-material/PaletteOutlined';
import NotesIcon from '@mui/icons-material/StickyNote2Outlined';
import PasteIcon from '@mui/icons-material/ContentPasteRounded';
import CalendarIcon from '@mui/icons-material/CalendarMonthOutlined';
import CloudIcon from '@mui/icons-material/CloudOutlined';
import DownloadIcon from '@mui/icons-material/DownloadRounded';
import SpaceIcon from '@mui/icons-material/FolderOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import HomeIcon from '@mui/icons-material/HomeRounded';
import ScienceIcon from '@mui/icons-material/ScienceRounded';
import SearchIcon from '@mui/icons-material/SearchRounded';
import SettingsIcon from '@mui/icons-material/SettingsRounded';
import TasksIcon from '@mui/icons-material/ChecklistRounded';

import { AppearanceProps } from '@hooks/useAppearance';
import { useBackup } from '@hooks/useBackup';
import { useCommands } from '@hooks/useCommands';
import { useNewNote, useNotes } from '@hooks/useNotes';
import { BOARD_URL, CALENDAR_URL, navigate, NOTES_URL, Route, spaceUrl, TASKS_URL, TRASH_URL } from '@hooks/useRoute';
import { useStore } from '@store';
import { Page, Space } from '@type/workspace.types';
import { formatShortcut } from '@utils/keyboard';
import { liveSpaces } from '@utils/pageTree';
import Logo from '@ui/Logo';
import NavRow from '@ui/NavRow';
import SponsorBadge from '@ui/SponsorBadge';
import { tint } from '@ui/theme';

import { COLOR_MODES } from './ColorModeSwitch';
import CloudStatus from './CloudStatus';
import PageLinks from './PageLinks';
import PageTree from './PageTree';
import SelectionBar from './SelectionBar';
import SettingsDialog, { SettingsTab } from './SettingsDialog';
import SpaceSwitcher from './SpaceSwitcher';

type Props = AppearanceProps & {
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
  ...appearanceProps
}: Props) {
  const { spaces, workspace } = useStore();
  const backup = useBackup();
  const openNewNote = useNewNote();
  const { addCopied } = useNotes(space);
  const [isBackupAlertClosed, setIsBackupAlertClosed] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  // The pages that are picked to do something with all of them.
  const [selection, setSelection] = useState<{ spaceId: string; ids: string[] } | null>(null);
  const spaceId = space?.id;
  const selectedIds = selection && selection.spaceId === spaceId ? selection.ids : null;
  const handleOnSelect = useCallback((ids: string[]) => spaceId && setSelection({ spaceId, ids }), [spaceId]);

  const home = space ? spaceUrl(space.id) : '#/';
  useCommands([
    ...(space
      ? [
          {
            group: 'Marky',
            title: 'New page',
            words: 'create add',
            icon: <AddIcon fontSize="small" />,
            run: onNewPage,
          },
          {
            group: 'Marky',
            title: 'New note',
            words: 'create add quick',
            icon: <NotesIcon fontSize="small" />,
            run: () => openNewNote(),
          },
          {
            group: 'Marky',
            title: 'New note from what I copied',
            words: 'paste clipboard create add',
            icon: <PasteIcon fontSize="small" />,
            run: addCopied,
          },
        ]
      : []),
    ...[
      { name: 'Home', url: home, Icon: HomeIcon },
      { name: 'Notes', url: NOTES_URL, Icon: NotesIcon },
      { name: 'Tasks', url: TASKS_URL, Icon: TasksIcon },
      { name: 'Board', url: BOARD_URL, Icon: BoardIcon },
      { name: 'Calendar', url: CALENDAR_URL, Icon: CalendarIcon },
      { name: 'Trash', url: TRASH_URL, Icon: DeleteOutlineIcon },
      ...liveSpaces(spaces)
        .filter(({ id }) => id !== space?.id)
        .map(({ id, name }) => ({ name: `the space ${name}`, url: spaceUrl(id), Icon: SpaceIcon })),
    ].map(({ name, url, Icon }) => ({
      group: 'Marky',
      title: `Go to ${name}`,
      words: 'open',
      icon: <Icon fontSize="small" />,
      run: () => navigate(url),
    })),
    ...COLOR_MODES.filter(({ value }) => value !== appearanceProps.colorMode).map(({ value, label, Icon }) => ({
      group: 'Marky',
      title: value === 'system' ? 'Light or dark like the device' : `${label} mode`,
      words: 'theme appearance color',
      icon: <Icon fontSize="small" />,
      run: () => appearanceProps.onColorModeChange(value),
    })),
    {
      group: 'Marky',
      title: 'Choose a theme',
      words: 'appearance color gradient',
      icon: <ThemeIcon fontSize="small" />,
      run: () => setSettingsTab('appearance'),
    },
    {
      group: 'Marky',
      title: 'Settings and backup',
      icon: <SettingsIcon fontSize="small" />,
      run: () => setSettingsTab('storage'),
    },
    {
      group: 'Marky',
      title: 'Choose where my pages are kept',
      words: 'storage cloud sync google drive devices',
      icon: <CloudIcon fontSize="small" />,
      run: () => setSettingsTab('storage'),
    },
    {
      group: 'Marky',
      title: 'Download a backup',
      words: 'export save',
      icon: <DownloadIcon fontSize="small" />,
      run: backup.backUp,
    },
    {
      group: 'Marky',
      title: 'Add an example space',
      words: 'test data demo sample try',
      icon: <ScienceIcon fontSize="small" />,
      run: workspace.addExampleSpace,
    },
  ]);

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
              color: 'background.default',
              backgroundColor: ({ colors }) => `color-mix(in srgb, ${colors.accent} 12%, white)`,
              '&:hover': { backgroundColor: 'common.white' },
            }}
          >
            New page
          </Button>
        )}
        <NavRow onClick={onSearch} title={`Search and commands, also with ${formatShortcut('K')}`}>
          <SearchIcon fontSize="small" /> Search
          <Box
            component="kbd"
            sx={{
              ml: 'auto',
              font: 'inherit',
              fontSize: '0.8125rem',
              opacity: 0.8,
              '@media (hover: none)': { display: 'none' },
            }}
          >
            {formatShortcut('/')}
          </Box>
        </NavRow>
        <NavRow href={home} aria-current={view === 'home' || view === 'space' ? 'page' : undefined}>
          <HomeIcon fontSize="small" /> Home
        </NavRow>
        <NavRow href={NOTES_URL} aria-current={view === 'notes' ? 'page' : undefined}>
          <NotesIcon fontSize="small" /> Notes
        </NavRow>
        <NavRow href={TASKS_URL} aria-current={view === 'tasks' ? 'page' : undefined}>
          <TasksIcon fontSize="small" /> Tasks
        </NavRow>
        <NavRow href={BOARD_URL} aria-current={view === 'board' ? 'page' : undefined}>
          <BoardIcon fontSize="small" /> Board
        </NavRow>
        <NavRow href={CALENDAR_URL} aria-current={view === 'calendar' ? 'page' : undefined}>
          <CalendarIcon fontSize="small" /> Calendar
        </NavRow>
      </Stack>
      <Box flexGrow={1} minHeight={0} overflow="auto" px={1.5} py={1}>
        <PageLinks title="Favourites" pages={favourites} currentPageId={currentPageId} />
        {space && (
          <>
            <Stack direction="row" alignItems="center" pl={1.5} mb={0.5} minHeight={32}>
              <Typography variant="body2" fontWeight={600} flexGrow={1} sx={{ opacity: 0.8 }}>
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
              {!isEmpty && !selectedIds && (
                <Button
                  variant="text"
                  size="small"
                  color="inherit"
                  title="Pick several pages to move, tag or trash"
                  onClick={() => setSelection({ spaceId: space.id, ids: [] })}
                >
                  Select
                </Button>
              )}
            </Stack>
            {isEmpty && (
              <Typography variant="body2" px={1.5} py={0.5}>
                No pages yet
              </Typography>
            )}
            <PageTree
              spaceId={space.id}
              currentPageId={currentPageId}
              selectedIds={selectedIds}
              onSelect={handleOnSelect}
            />
          </>
        )}
      </Box>
      {space && selectedIds && (
        <SelectionBar spaceId={space.id} selectedIds={selectedIds} onDone={() => setSelection(null)} />
      )}
      <Stack spacing={0.25} p={1.5} borderTop={1} borderColor={tint(14)}>
        {(backup.folder?.status === 'paused' || backup.folder?.status === 'failed') && !isBackupAlertClosed && (
          <Alert
            severity="warning"
            sx={{ mb: 1, '& .MuiAlert-message': { flexGrow: 1 } }}
            onClose={() => setIsBackupAlertClosed(true)}
          >
            {backup.folder.status === 'paused' ? 'Automatic backup is paused.' : 'Automatic backup is not working.'}
            <Button
              size="small"
              onClick={backup.folder.status === 'paused' ? backup.resume : () => setSettingsTab('backup')}
              sx={{ mt: 1, display: 'block' }}
            >
              {backup.folder.status === 'paused' ? 'Allow the folder' : 'See what is wrong'}
            </Button>
          </Alert>
        )}
        {backup.isReminding && (
          <Alert severity="info" sx={{ mb: 1, '& .MuiAlert-message': { flexGrow: 1 } }} onClose={backup.remindLater}>
            Your pages are only in this browser.
            <Button size="small" onClick={backup.backUp} sx={{ mt: 1, display: 'block' }}>
              Back up now
            </Button>
          </Alert>
        )}
        <CloudStatus onOpenSettings={() => setSettingsTab('storage')} />
        <NavRow href={TRASH_URL} aria-current={view === 'trash' ? 'page' : undefined}>
          <DeleteOutlineIcon fontSize="small" /> Trash
        </NavRow>
        <NavRow onClick={() => setSettingsTab('storage')}>
          <SettingsIcon fontSize="small" /> Settings and backup
        </NavRow>
        <Box px={1.5} pt={1}>
          <SponsorBadge />
        </Box>
      </Stack>
      {settingsTab && (
        <SettingsDialog
          backup={backup}
          initialTab={settingsTab}
          onClose={() => setSettingsTab(null)}
          {...appearanceProps}
        />
      )}
    </Stack>
  );
}
