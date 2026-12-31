import { FormEvent, useState } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import LockIcon from '@mui/icons-material/LockOutlined';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import PageIcon from '@ui/PageIcon';

type Props = { page: Page };

/** Takes the place of a page until its password is given. */
export default function LockedPage({ page }: Props) {
  const { workspace } = useStore();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    setProblem('');
    try {
      await workspace.unlock(page.id, password);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'This page could not be unlocked');
      setIsBusy(false);
    }
  };

  return (
    <Stack flexGrow={1} alignItems="center" justifyContent="center" p={3}>
      <Stack component="form" spacing={2} width="100%" maxWidth={360} onSubmit={handleSubmit}>
        <LockIcon color="primary" fontSize="large" />
        <Typography variant="h1" fontSize="1.75rem" sx={{ overflowWrap: 'anywhere' }}>
          <PageIcon icon={page.icon} />
          {getTitle(page)}
        </Typography>
        <Typography color="text.secondary">
          This page is locked. Once unlocked, it stays open until you lock it again or close this tab.
        </Typography>
        <TextField
          type="password"
          label="Password"
          autoComplete="current-password"
          autoFocus
          value={password}
          error={!!problem}
          helperText={problem || undefined}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" disabled={!password || isBusy}>
          {isBusy ? 'Unlocking…' : 'Unlock'}
        </Button>
      </Stack>
    </Stack>
  );
}
