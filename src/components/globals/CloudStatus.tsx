import { useState } from 'react';
import { Alert, Button } from '@mui/material';
import CloudDoneIcon from '@mui/icons-material/CloudDoneOutlined';
import CloudOffIcon from '@mui/icons-material/CloudOffOutlined';
import CloudSyncIcon from '@mui/icons-material/CloudSyncOutlined';

import { CloudState, needsUser, useCloud } from '@hooks/useCloud';
import NavRow from '@ui/NavRow';

import CloudDecision from './CloudDecision';

/** Where the latest changes are, in a few words. */
export const describeCloud = ({ service, status, isSent, progress }: CloudState) => {
  if (status === 'offline') return 'Offline, saved on this device';
  if (status === 'busy') return 'Saved on this device, sent soon';
  if (progress && progress.total > 1) return `Syncing ${progress.done} of ${progress.total}`;
  return status === 'on' && isSent ? `Saved in ${service.name}` : `Syncing with ${service.name}…`;
};

/** What is in the way of syncing, or undefined when nothing is that does not go away by itself. */
export const describeProblem = ({ service: { name, reconnect }, status }: CloudState) => {
  const problems: Partial<Record<CloudState['status'], string>> = {
    signIn: `${reconnect} Until then, changes are saved on this device only.`,
    otherAccount: 'You signed in with another account.',
    choose: `There are pages on this device and in ${name}.`,
    empty: `Your pages are no longer in ${name}. They are still on this device.`,
    full: `Your ${name} is full. Changes are saved on this device only.`,
    outdated: 'Another device has a newer version of Marky. Reload to update this one.',
    failed: `Syncing with ${name} does not work now. Your changes are saved on this device.`,
  };
  return problems[status];
};

/** Tells whether everything is in the cloud, and what to do when it is not. */
export default function CloudStatus({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { cloud, reconnect, tryAgain, isDeciding, decide } = useCloud();
  const [closedFor, setClosedFor] = useState<string>();
  if (!cloud) return null;

  const { status } = cloud;
  const problem = describeProblem(cloud);
  const [label, onClick] =
    status === 'signIn'
      ? ['Reconnect', reconnect]
      : status === 'outdated'
      ? ['Reload', () => window.location.reload()]
      : needsUser(status)
      ? ['Decide', decide]
      : ['Try again', tryAgain];
  const Icon =
    status === 'on' && cloud.isSent ? CloudDoneIcon : problem || status === 'offline' ? CloudOffIcon : CloudSyncIcon;

  return (
    <>
      {problem && closedFor !== status && (
        <Alert
          severity="warning"
          sx={{ mb: 1, '& .MuiAlert-message': { flexGrow: 1 } }}
          onClose={() => setClosedFor(status)}
        >
          {problem}
          <Button size="small" onClick={onClick} sx={{ mt: 1, display: 'block' }}>
            {label}
          </Button>
        </Alert>
      )}
      <NavRow onClick={onOpenSettings} title="Where your pages are kept">
        <Icon fontSize="small" /> {problem ? 'Saved on this device only' : describeCloud(cloud)}
      </NavRow>
      {isDeciding && <CloudDecision />}
    </>
  );
}
