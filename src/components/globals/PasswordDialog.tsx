import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { findImageIds } from '@utils/links';
import { getTitle } from '@utils/index';

const MIN_LENGTH = 8;

type Props = { page: Page; onClose: () => void };

/** Asks for the password of a page that is about to be locked, after telling what that means. */
export default function PasswordDialog({ page, onClose }: Props) {
  const { workspace } = useStore();
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [hasUnderstood, setHasUnderstood] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const isDifferent = !!repeated && password !== repeated;
  const isReady = password.length >= MIN_LENGTH && password === repeated && hasUnderstood && !isBusy;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isReady) return;
    setIsBusy(true);
    const isLocked = await workspace.addPassword(page.id, password);
    onClose();
    if (isLocked) workspace.notify('success', `“${getTitle(page)}” is locked`);
  };

  return (
    <Dialog open maxWidth="sm" fullWidth onClose={() => !isBusy && onClose()}>
      <form onSubmit={handleSubmit}>
        <DialogTitle>Lock “{getTitle(page)}”</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="warning">
              There is no way to reset the password. If you forget it, the text of this page is lost.
            </Alert>
            <Typography component="ul" variant="body2" m={0} pl={2.5}>
              <li>
                The text and comments are encrypted. The title, icon, cover, tags, status and dates stay readable.
              </li>
              <li>The history of the page is deleted, because it holds the text as well.</li>
              {!!findImageIds(page.content).length && <li>The images in it are not encrypted.</li>}
              <li>Exports and backups from before, also automatic ones, still hold the text.</li>
              <li>The pages inside it are not locked.</li>
            </Typography>
            <TextField
              type="password"
              label="Password"
              autoComplete="new-password"
              autoFocus
              value={password}
              helperText={`At least ${MIN_LENGTH} characters. A few random words are hard to guess.`}
              onChange={(event) => setPassword(event.target.value)}
            />
            <TextField
              type="password"
              label="Password again"
              autoComplete="new-password"
              value={repeated}
              error={isDifferent}
              helperText={isDifferent ? 'This is not the same as above' : undefined}
              onChange={(event) => setRepeated(event.target.value)}
            />
            <FormControlLabel
              control={
                <Checkbox checked={hasUnderstood} onChange={(event) => setHasUnderstood(event.target.checked)} />
              }
              label="I understand that nobody can recover this page without the password"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" disabled={isBusy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!isReady}>
            {isBusy ? 'Locking…' : 'Lock page'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
