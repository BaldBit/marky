import { Alert, Button, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/SaveOutlined';
import FolderIcon from '@mui/icons-material/FolderCopyOutlined';

import { count } from '@utils/index';
import { Backup } from '@hooks/useBackup';
import { useHasCloud } from '@hooks/useCloud';
import { canBackUpToFolder } from '@hooks/useBackupFolder';

import RestoreBackup from './RestoreBackup';
import SettingsCard from './SettingsCard';

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Turns the automatic backup to a folder on and off, and shows how it is doing. */
function FolderBackup({ backup }: { backup: Backup }) {
  const { folder, choose, resume, backUpNow, setSyncing, turnOff } = backup;

  const hasCloud = useHasCloud();

  if (!canBackUpToFolder) {
    return (
      <Typography variant="body2" color="text.secondary">
        This browser does not let Marky write to a folder. Chrome and Edge on a computer do. Here, download a backup now
        and then.
      </Typography>
    );
  }
  if (folder === undefined) return null;
  if (!folder) return <Button onClick={choose}>Choose a folder</Button>;

  const { name, savedAt, status, problem, isSyncing, waiting } = folder;
  return (
    <Stack spacing={1.5} width="100%">
      {status === 'on' && (
        <Alert severity="success">
          On, in the folder “{name}”. Last backup: {formatTime(savedAt)}.
        </Alert>
      )}
      {status === 'paused' && (
        <Alert severity="warning">
          Paused, because the browser wants you to allow the folder “{name}” again. If it offers to allow it on every
          visit, this does not come back.
        </Alert>
      )}
      {status === 'failed' && <Alert severity="error">Not working. {problem}</Alert>}
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {status === 'paused' ? (
          <Button onClick={resume}>Allow the folder</Button>
        ) : (
          <Button onClick={backUpNow}>{status === 'failed' ? 'Try again' : 'Back up now'}</Button>
        )}
        <Button variant="outlined" onClick={choose}>
          Change folder
        </Button>
        <Button variant="text" onClick={turnOff}>
          Turn off
        </Button>
      </Stack>
      {!hasCloud && (
        <div>
          <FormControlLabel
            control={<Switch checked={isSyncing} onChange={(event) => setSyncing(event.target.checked)} />}
            label="Sync with my other computers"
            componentsProps={{ typography: { fontWeight: 600 } }}
          />
          <Typography variant="body2" color="text.secondary">
            {isSyncing
              ? 'Marky compares with the folder about every 20 seconds. Do the same on your other computers, with the same folder. What you delete here is deleted there as well.'
              : 'For a folder that iCloud Drive, Dropbox, Google Drive or a similar app keeps the same on all your computers. Changes from all of them are put together.'}
          </Typography>
          {isSyncing && !!waiting && (
            <Typography variant="body2" role="status" mt={0.5}>
              Waiting for {count(waiting, 'file')} to arrive completely.
            </Typography>
          )}
        </div>
      )}
    </Stack>
  );
}

/** The two ways to have a copy of everything: by itself in a folder, and as a file. */
export default function BackupSettings({ backup }: { backup: Backup }) {
  const { backedUpAt, backUp, folder } = backup;
  const hasCloud = useHasCloud();

  return (
    <>
      <SettingsCard
        icon={<FolderIcon />}
        title="Automatic, in a folder"
        badge={folder?.status === 'on' ? 'On' : undefined}
        detail="While Marky is open, it saves a copy at most every ten minutes, and keeps one of each of the last ten days."
      >
        <FolderBackup backup={backup} />
      </SettingsCard>
      <SettingsCard
        icon={<DownloadIcon />}
        title="As a file"
        detail={
          backedUpAt
            ? `Last backup: ${new Date(backedUpAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}.`
            : 'You have not made a backup in this browser yet.'
        }
      >
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button onClick={backUp}>Download a backup</Button>
          <RestoreBackup isSyncing={!!folder?.isSyncing || !!hasCloud} />
        </Stack>
      </SettingsCard>
    </>
  );
}
