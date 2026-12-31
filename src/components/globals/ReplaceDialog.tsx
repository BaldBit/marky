import { useDeferredValue, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';

import { useStore } from '@store';
import { Page, Space } from '@type/workspace.types';
import { count, getTitle } from '@utils/index';
import { getLivePages } from '@utils/pageTree';
import { findMatches, replaceMatches } from '@utils/replace';
import PageIcon from '@ui/PageIcon';

/** Enough to see what would happen. */
const MAX_SHOWN = 5;

type Props = { space: Space; /** The page to start with. */ page?: Page; onClose: () => void };

/** Finds text in a page or a space, shows what would change, and replaces it. */
export default function ReplaceDialog({ space, page, onClose }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [scope, setScope] = useState<'page' | 'space'>(page ? 'page' : 'space');
  const [text, setText] = useState('');
  const [replacement, setReplacement] = useState('');
  const [isCaseSensitive, setIsCaseSensitive] = useState(false);
  const [isWholeWord, setIsWholeWord] = useState(false);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  // Keeps typing smooth when there is a lot to go through.
  const searched = useDeferredValue(text);
  const finder = useMemo(
    () => ({ text: searched, isCaseSensitive, isWholeWord }),
    [searched, isCaseSensitive, isWholeWord]
  );

  const inScope = useMemo(
    () =>
      getLivePages({ spaces, pages })
        .filter((item) => (scope === 'page' ? item.id === page?.id : item.spaceId === space.id))
        .sort((a, b) => getTitle(a).localeCompare(getTitle(b))),
    [spaces, pages, scope, page?.id, space.id]
  );
  const results = useMemo(
    () =>
      inScope
        .filter((item) => !item.lock)
        .map((item) => ({ page: item, matches: findMatches(item.content, finder) }))
        .filter(({ matches }) => matches.length),
    [inScope, finder]
  );
  const locked = inScope.filter((item) => item.lock).length;
  const picked = results.filter((result) => !excludedIds.includes(result.page.id));
  const total = picked.reduce((sum, { matches }) => sum + matches.length, 0);

  const handleOnReplace = async () => {
    setIsBusy(true);
    const change = await workspace.rewritePages(
      picked.map((result) => result.page.id),
      (content) => replaceMatches(content, finder, replacement)
    );
    setIsBusy(false);
    if (!change) return;
    workspace.notify(
      'success',
      `Replaced ${count(total, 'time')} in ${count(picked.length, 'page')}. To undo it, open the history of a page.`
    );
    onClose();
  };

  return (
    <Dialog open maxWidth="sm" fullWidth onClose={onClose} aria-labelledby="replace-title">
      <DialogTitle id="replace-title">Find and replace</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {page && (
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              aria-label="Where to look"
              value={scope}
              onChange={(_, value: typeof scope | null) => value && setScope(value)}
            >
              <ToggleButton value="page">This page</ToggleButton>
              <ToggleButton value="space">All of {space.name}</ToggleButton>
            </ToggleButtonGroup>
          )}
          <Stack direction={{ sm: 'row' }} gap={2}>
            <TextField
              fullWidth
              autoFocus
              label="Find"
              value={text}
              onChange={(event) => setText(event.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              fullWidth
              label="Replace with"
              placeholder="Nothing, to delete it"
              value={replacement}
              onChange={(event) => setReplacement(event.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
          <Stack direction="row" flexWrap="wrap" columnGap={2}>
            <FormControlLabel
              label="Match upper and lower case"
              control={
                <Checkbox
                  size="small"
                  checked={isCaseSensitive}
                  onChange={(event) => setIsCaseSensitive(event.target.checked)}
                />
              }
            />
            <FormControlLabel
              label="Whole words only"
              control={
                <Checkbox
                  size="small"
                  checked={isWholeWord}
                  onChange={(event) => setIsWholeWord(event.target.checked)}
                />
              }
            />
          </Stack>
          <Typography role="status" variant="body2" color="text.secondary">
            {!searched && 'Looks in the text of pages. Titles, links and image addresses stay as they are.'}
            {searched && !results.length && 'Nothing found.'}
            {!!results.length && `Found in ${count(results.length, 'page')}. This is what will change:`}
            {!!locked && !!searched && ` ${count(locked, 'locked page')} skipped.`}
          </Typography>
          {results.map(({ page: item, matches }) => {
            const isPicked = !excludedIds.includes(item.id);
            return (
              <Box key={item.id} component="section">
                <Stack direction="row" alignItems="center">
                  <FormControlLabel
                    label={
                      <Typography fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                        <PageIcon icon={item.icon} />
                        {getTitle(item)}
                      </Typography>
                    }
                    control={
                      <Checkbox
                        size="small"
                        checked={isPicked}
                        onChange={() =>
                          setExcludedIds(
                            isPicked ? [...excludedIds, item.id] : excludedIds.filter((id) => id !== item.id)
                          )
                        }
                      />
                    }
                    sx={{ flexGrow: 1 }}
                  />
                  <Typography variant="body2" color="text.secondary" flexShrink={0}>
                    {matches.length} found
                  </Typography>
                </Stack>
                <Box pl={3.5} sx={{ opacity: isPicked ? 1 : 0.5 }}>
                  {matches.slice(0, MAX_SHOWN).map(({ before, found, after }, index) => (
                    <Typography key={index} variant="body2" sx={{ overflowWrap: 'anywhere', py: 0.25 }}>
                      {before}
                      <Box component="del" sx={{ color: 'error.main' }}>
                        {found}
                      </Box>
                      {replacement && (
                        <Box component="ins" sx={{ color: 'primary.main', fontWeight: 700, textDecoration: 'none' }}>
                          {' '}
                          {replacement}
                        </Box>
                      )}
                      {after}
                    </Typography>
                  ))}
                  {matches.length > MAX_SHOWN && (
                    <Typography variant="body2" color="text.secondary">
                      and {matches.length - MAX_SHOWN} more
                    </Typography>
                  )}
                </Box>
              </Box>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!total || isBusy || searched !== text} onClick={handleOnReplace}>
          {total ? `Replace ${total}` : 'Replace'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
