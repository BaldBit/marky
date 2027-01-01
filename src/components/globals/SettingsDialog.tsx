import { ReactNode, useState } from 'react';
import { Box, Button, Dialog, Stack, Tab, Tabs, Theme, Typography, useMediaQuery } from '@mui/material';
import BackupIcon from '@mui/icons-material/SaveOutlined';
import AppearanceIcon from '@mui/icons-material/PaletteOutlined';
import ExampleIcon from '@mui/icons-material/ScienceOutlined';
import InstallIcon from '@mui/icons-material/InstallDesktopRounded';
import MoreIcon from '@mui/icons-material/TuneRounded';
import LightOrDarkIcon from '@mui/icons-material/Contrast';
import StorageIcon from '@mui/icons-material/CloudOutlined';

import { AppearanceProps } from '@hooks/useAppearance';
import { Backup } from '@hooks/useBackup';
import { useInstallPrompt } from '@hooks/useInstallPrompt';
import { useStore } from '@store';
import { riseIn, tint } from '@ui/theme';

import BackupSettings from './BackupSettings';
import CloudSettings from './CloudSettings';
import ColorModeSwitch from './ColorModeSwitch';
import SettingsCard from './SettingsCard';
import StorageProtection from './StorageProtection';
import ThemePicker from './ThemePicker';

const TABS = [
  {
    id: 'storage',
    label: 'Storage',
    title: 'Where your pages are kept',
    detail:
      'They are always on this device, so Marky works without a connection. A cloud brings them to your other devices.',
    Icon: StorageIcon,
  },
  {
    id: 'backup',
    label: 'Backup',
    title: 'Backup',
    detail: 'A copy of everything, to go back to when something is lost.',
    Icon: BackupIcon,
  },
  {
    id: 'appearance',
    label: 'Appearance',
    title: 'Appearance',
    detail: 'How Marky looks, also on your other devices when your pages are in a cloud.',
    Icon: AppearanceIcon,
  },
  { id: 'more', label: 'More', title: 'More', detail: 'Get more out of Marky.', Icon: MoreIcon },
] as const;

export type SettingsTab = typeof TABS[number]['id'];

type Props = AppearanceProps & { backup: Backup; initialTab: SettingsTab; onClose: () => void };

export default function SettingsDialog({ backup, initialTab, onClose, ...appearanceProps }: Props) {
  const isWide = useMediaQuery<Theme>((theme) => theme.breakpoints.up('sm'), { noSsr: true });
  const { colorMode, onColorModeChange, themeName, onThemeChange } = appearanceProps;
  const install = useInstallPrompt();
  const { workspace } = useStore();
  const [tab, setTab] = useState(initialTab);
  const [isAdding, setIsAdding] = useState(false);
  const { title, detail } = TABS.find(({ id }) => id === tab)!;

  const handleOnAddExample = async () => {
    setIsAdding(true);
    await workspace.addExampleSpace();
    onClose();
  };

  const panels: Record<SettingsTab, ReactNode> = {
    storage: (
      <>
        <CloudSettings onLeave={onClose} />
        <StorageProtection />
      </>
    ),
    backup: <BackupSettings backup={backup} />,
    appearance: (
      <>
        <SettingsCard icon={<LightOrDarkIcon />} title="Light or dark">
          <ColorModeSwitch colorMode={colorMode} onColorModeChange={onColorModeChange} />
        </SettingsCard>
        <SettingsCard icon={<AppearanceIcon />} title="Theme" detail="Each one has a light and a dark version.">
          <ThemePicker themeName={themeName} onThemeChange={onThemeChange} />
        </SettingsCard>
      </>
    ),
    more: (
      <>
        {install && (
          <SettingsCard
            icon={<InstallIcon />}
            title="Install Marky"
            detail="Opens it in its own window, like any other app."
          >
            <Button onClick={install}>Install</Button>
          </SettingsCard>
        )}
        <SettingsCard
          icon={<ExampleIcon />}
          title="Example space"
          detail="Adds a space with pages, tasks and comments, to try every feature. Your own pages stay as they are."
        >
          <Button variant="outlined" disabled={isAdding} onClick={handleOnAddExample}>
            Add an example space
          </Button>
        </SettingsCard>
      </>
    ),
  };

  return (
    <Dialog
      open
      fullScreen={!isWide}
      onClose={onClose}
      aria-labelledby="settings-title"
      PaperProps={{ sx: { ...(isWide && { width: 820, maxWidth: 820, height: 640 }) } }}
    >
      <Stack direction="row" alignItems="center" pl={3} pr={1.5} py={1.5}>
        <Typography id="settings-title" component="h2" variant="h6" flexGrow={1}>
          Settings
        </Typography>
        <Button variant="text" onClick={onClose}>
          Close
        </Button>
      </Stack>
      <Stack direction={{ sm: 'row' }} flexGrow={1} minHeight={0}>
        <Tabs
          value={tab}
          onChange={(_, value: SettingsTab) => setTab(value)}
          orientation={isWide ? 'vertical' : 'horizontal'}
          variant={isWide ? 'standard' : 'fullWidth'}
          aria-label="Settings"
          TabIndicatorProps={{ sx: { display: 'none' } }}
          sx={{
            flexShrink: 0,
            width: { sm: 196 },
            px: 1.5,
            minHeight: 0,
            '& .MuiTabs-flexContainer': { gap: 0.5 },
            '& .MuiTab-root': {
              justifyContent: { sm: 'flex-start' },
              minHeight: 44,
              minWidth: 0,
              px: { xs: 0.5, sm: 1.5 },
              borderRadius: 999,
              fontSize: '0.9375rem',
              color: 'text.primary',
              transition: 'background-color 0.15s',
              '&:hover': { bgcolor: tint(6) },
              '&.Mui-selected': { color: 'primary.contrastText', bgcolor: 'primary.main' },
            },
          }}
        >
          {TABS.map(({ id, label, Icon }) => (
            <Tab
              key={id}
              value={id}
              id={`settings-${id}`}
              aria-controls="settings-panel"
              label={label}
              // Small screens have no room for both.
              icon={isWide ? <Icon sx={{ fontSize: 20 }} /> : undefined}
              iconPosition="start"
            />
          ))}
        </Tabs>
        <Box
          key={tab}
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`settings-${tab}`}
          flexGrow={1}
          minWidth={0}
          overflow="auto"
          px={{ xs: 2, sm: 3 }}
          pt={{ xs: 2.5, sm: 0.5 }}
          pb={3}
        >
          <Stack gap={1.5} sx={{ animation: riseIn }}>
            <div>
              <Typography component="h3" variant="h6">
                {title}
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={0.5}>
                {detail}
              </Typography>
            </div>
            {panels[tab]}
          </Stack>
        </Box>
      </Stack>
    </Dialog>
  );
}
