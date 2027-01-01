import { ReactNode } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack } from '@mui/material';

import { useStore } from '@store';
import { useCloud } from '@hooks/useCloud';
import { count } from '@utils/index';

type Decision = { title: string; text: ReactNode[]; actions: { label: string; isMain?: boolean; run: () => void }[] };

/** Asks what only the user can know, before pages are put together or sent somewhere. */
export default function CloudDecision() {
  const { pages, notes } = useStore();
  const { cloud, join, useCloudOnly, refill, disconnect, useOtherAccount, pickAccount, postpone: onClose } = useCloud();
  if (!cloud) return null;

  const { accountName, otherName } = cloud;
  const { name, folder } = cloud.service;
  const here = [count(pages.length, 'page'), ...(notes.length ? [count(notes.length, 'note')] : [])].join(' and ');
  const decisions: Partial<Record<typeof cloud.status, Decision>> = {
    choose: {
      title: `There are already pages in your ${name}`,
      text: [
        `This device has ${here}, and your ${name} has pages from another device.`,
        <>
          <strong>Put together</strong> gives you all of them everywhere. <strong>Use only {name}</strong> removes what
          is on this device, after downloading a backup of it.
        </>,
      ],
      actions: [
        { label: `Use only ${name}`, run: useCloudOnly },
        { label: 'Put together', isMain: true, run: join },
      ],
    },
    empty: {
      title: `Your pages are no longer in ${name}`,
      text: [
        `The folder ${folder} is empty. It may have been deleted there.`,
        `Everything is still on this device: ${here}. You can put it in ${name} again, or keep it only here. Deleted files are also in the bin of ${name} for a while.`,
      ],
      actions: [
        { label: 'Keep only here', run: () => disconnect(false) },
        { label: 'Put them back', isMain: true, run: refill },
      ],
    },
    otherAccount: {
      title: 'This is another account',
      text: [
        `Your pages are kept in the ${name} of ${accountName}, but you signed in as ${otherName}.`,
        `If you use ${otherName} from now on, the pages on this device go there too. Nothing is deleted at ${accountName}.`,
      ],
      actions: [
        { label: `Use ${otherName}`, run: useOtherAccount },
        { label: 'Pick the right account', isMain: true, run: pickAccount },
      ],
    },
  };
  const decision = decisions[cloud.status];
  if (!decision) return null;

  return (
    <Dialog open maxWidth="sm" fullWidth onClose={onClose} aria-labelledby="cloud-decision">
      <DialogTitle id="cloud-decision">{decision.title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {decision.text.map((text, index) => (
            <DialogContentText key={index} sx={{ overflowWrap: 'anywhere' }}>
              {text}
            </DialogContentText>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button variant="text" onClick={onClose}>
          Later
        </Button>
        {decision.actions.map(({ label, isMain, run }) => (
          <Button
            key={label}
            variant={isMain ? 'contained' : 'outlined'}
            onClick={() => {
              onClose();
              run();
            }}
          >
            {label}
          </Button>
        ))}
      </DialogActions>
    </Dialog>
  );
}
