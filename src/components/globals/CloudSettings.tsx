import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import BrowserIcon from '@mui/icons-material/ComputerOutlined';
import GoogleDriveIcon from '@mui/icons-material/AddToDrive';
import OneDriveIcon from '@mui/icons-material/CloudOutlined';

import { CloudState, needsUser, useCloud } from '@hooks/useCloud';
import { CLOUD_SERVICES, CloudService, isUsable } from '@utils/cloudServices';
import { count } from '@utils/index';

import { describeCloud, describeProblem } from './CloudStatus';
import SettingsCard from './SettingsCard';

export const SERVICE_ICONS = { oneDrive: <OneDriveIcon />, googleDrive: <GoogleDriveIcon /> };

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The cloud that is in use, how it is doing, and what can be done about it. */
function ConnectedCard({ cloud, onLeave }: { cloud: CloudState; onLeave: () => void }) {
  const { reconnect, tryAgain, disconnect, decide } = useCloud();
  const [isLeaving, setIsLeaving] = useState(false);
  const { service, status, accountName, syncedAt, waiting, isSent } = cloud;
  const { name, folder } = service;
  const problem = describeProblem(cloud);
  const canRemove = status === 'on' && isSent && !waiting;

  const handleOnLeave = (isRemoving: boolean) => {
    setIsLeaving(false);
    disconnect(isRemoving);
  };

  return (
    <SettingsCard icon={SERVICE_ICONS[service.id]} title={name} badge="In use" detail={accountName} isActive>
      <div>
        <Typography variant="body2" role="status" fontWeight={600} color={problem ? 'warning.main' : undefined}>
          {problem ?? `${describeCloud(cloud)}.`}
        </Typography>
        {!!syncedAt && (
          <Typography variant="body2" color="text.secondary">
            Last synced: {formatTime(syncedAt)}
          </Typography>
        )}
        {!!waiting && (
          <Typography variant="body2" color="text.secondary">
            Waiting for {count(waiting, 'file')} that could not be read yet.
          </Typography>
        )}
      </div>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {status === 'signIn' ? (
          <Button onClick={reconnect}>Reconnect</Button>
        ) : needsUser(status) && status !== 'outdated' ? (
          <Button
            onClick={() => {
              onLeave();
              decide();
            }}
          >
            Decide
          </Button>
        ) : (
          <Button onClick={tryAgain}>Sync now</Button>
        )}
        <Button variant="outlined" onClick={() => setIsLeaving(true)}>
          Stop using {name}
        </Button>
      </Stack>
      <Box
        component="details"
        sx={{ typography: 'body2', color: 'text.secondary', '& ul': { m: 0, mt: 0.5, pl: 2.5 } }}
      >
        <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 600, '@media (pointer: coarse)': { py: 1 } }}>
          What goes along, and who can read it
        </Box>
        <ul>
          <li>Pages, notes, comments, images and your settings are the same on all your devices.</li>
          <li>The version history and original files stay on the device they are on.</li>
          <li>What you delete here is deleted everywhere.</li>
          <li>
            The files are in the folder {folder}. Anyone who can open your {name} can read them, except the text of
            locked pages.
          </li>
        </ul>
      </Box>

      {isLeaving && (
        <Dialog open maxWidth="sm" onClose={() => setIsLeaving(false)} aria-labelledby="leave-cloud">
          <DialogTitle id="leave-cloud">Stop using {name} on this device?</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Nothing is deleted in {name}, and your other devices go on as before. Keep the pages on this device, or
              remove them from it, as on a computer that is not yours.
            </DialogContentText>
            {!canRemove && (
              <DialogContentText mt={2}>
                They cannot be removed now, because some changes are not in {name} yet.
              </DialogContentText>
            )}
          </DialogContent>
          <DialogActions>
            <Button variant="outlined" onClick={() => setIsLeaving(false)}>
              Cancel
            </Button>
            <Button color="error" disabled={!canRemove} onClick={() => handleOnLeave(true)}>
              Remove from this device
            </Button>
            <Button onClick={() => handleOnLeave(false)}>Keep the pages here</Button>
          </DialogActions>
        </Dialog>
      )}
    </SettingsCard>
  );
}

/** Lets the user pick where the pages are kept: in this browser only, or in their own cloud storage too. */
export default function CloudSettings({ onLeave }: { onLeave: () => void }) {
  const { cloud, connect } = useCloud();
  const [next, setNext] = useState<CloudService | null>(null);
  if (cloud === undefined) return null;

  // Who develops Marky sees what is not set up yet.
  const others = CLOUD_SERVICES.filter(
    (service) => service.id !== cloud?.service.id && (isUsable(service) || import.meta.env.DEV)
  );

  return (
    <>
      {cloud ? (
        <ConnectedCard cloud={cloud} onLeave={onLeave} />
      ) : (
        <SettingsCard
          icon={<BrowserIcon />}
          title="This browser only"
          badge="In use"
          detail="No account needed. Clearing the data of this browser deletes your pages, so keep a backup."
          isActive
        />
      )}
      {others.map((service) => (
        <SettingsCard
          key={service.id}
          icon={SERVICE_ICONS[service.id]}
          title={service.name}
          detail={`Your pages on all your devices, in your own storage. ${service.accounts} Marky sees only its own files there.`}
        >
          {isUsable(service) ? (
            <Button
              variant={cloud ? 'outlined' : 'contained'}
              onClick={() => (cloud ? setNext(service) : connect(service))}
            >
              Use {cloud ? `${service.name} instead` : `my ${service.name}`}
            </Button>
          ) : (
            <Typography variant="body2" fontWeight={600}>
              Not set up yet. {service.guide} tells how. Only you see this, while developing.
            </Typography>
          )}
        </SettingsCard>
      ))}

      {cloud && next && (
        <Dialog open maxWidth="sm" onClose={() => setNext(null)} aria-labelledby="switch-cloud">
          <DialogTitle id="switch-cloud">Use {next.name} instead?</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <DialogContentText>
                The pages on this device are sent to {next.name}, and no longer kept the same with {cloud.service.name}.
                Nothing is deleted there.
              </DialogContentText>
              <DialogContentText>
                Your other devices stay with {cloud.service.name} until you do the same on them.
              </DialogContentText>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button variant="outlined" onClick={() => setNext(null)}>
              Cancel
            </Button>
            <Button onClick={() => connect(next)}>Use {next.name}</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
