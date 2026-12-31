import { ReactNode } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';

import { Backup } from '@hooks/useBackup';
import { useInstallPrompt } from '@hooks/useInstallPrompt';

import ColorModeSwitch, { ColorModeProps } from './ColorModeSwitch';
import RestoreBackup from './RestoreBackup';

type Props = ColorModeProps & { backup: Backup; onClose: () => void };

export default function SettingsDialog({ backup, onClose, ...colorModeProps }: Props) {
  const install = useInstallPrompt();
  const { backedUpAt, backUp } = backup;

  return (
    <Dialog open maxWidth="xs" fullWidth onClose={onClose} aria-labelledby="settings-title">
      <DialogTitle id="settings-title">Settings</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3.5}>
          <Section title="Appearance">
            <ColorModeSwitch {...colorModeProps} />
          </Section>
          <Section
            title="Backup"
            detail={`Your pages are only in this browser. Clearing its data deletes them, so keep a copy. ${
              backedUpAt
                ? `Last backup: ${new Date(backedUpAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}.`
                : 'You have not made a backup in this browser yet.'
            }`}
          >
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button onClick={backUp}>Download a backup</Button>
              <RestoreBackup />
            </Stack>
          </Section>
          {install && (
            <Section title="Install" detail="Opens Marky in its own window, like any other app.">
              <Button variant="outlined" onClick={install}>
                Install app
              </Button>
            </Section>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Section({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return (
    <section>
      <Typography component="h3" fontWeight={700}>
        {title}
      </Typography>
      {detail && (
        <Typography variant="body2" color="text.secondary" mt={0.5}>
          {detail}
        </Typography>
      )}
      <Stack alignItems="flex-start" mt={1.5}>
        {children}
      </Stack>
    </section>
  );
}
