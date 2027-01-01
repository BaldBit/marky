import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

import { useStore } from '@store';
import { navigate, pageUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { Clip, previewClip, withoutTitle } from '@utils/clip';
import { liveSpaces } from '@utils/pageTree';
import { convertCopiedHtml } from '@utils/richPaste';
import MarkdownPreview from '@ui/MarkdownPreview';

type Props = { clip: Clip; space: Space; onClose: () => void };

/** Shows what came from another site, and saves it as a page only when that is wanted. */
export default function ClipDialog({ clip, space, onClose }: Props) {
  const { spaces, workspace } = useStore();
  const [title, setTitle] = useState(clip.title);
  const [spaceId, setSpaceId] = useState(space.id);
  const [isBusy, setIsBusy] = useState(false);
  const preview = useMemo(() => previewClip(clip), [clip]);
  const choices = liveSpaces(spaces);

  const handleOnSave = async () => {
    setIsBusy(true);
    try {
      const { markdown, online } = await convertCopiedHtml(clip.html);
      const [page] = await workspace.createPages({ spaceId, parentId: null }, [
        { title: title.trim(), content: withoutTitle(markdown, clip.title), source: clip.url || undefined },
      ]);
      if (page) {
        navigate(pageUrl(page.id));
        workspace.notify(
          'success',
          online ? 'Page saved. Some images stay on the site, and need a connection.' : 'Page saved'
        );
        return onClose();
      }
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'The page could not be saved');
    }
    setIsBusy(false);
  };

  return (
    <Dialog open maxWidth="md" fullWidth onClose={() => !isBusy && onClose()} aria-labelledby="clip-title">
      <DialogTitle id="clip-title">Save to Marky</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
          {choices.length > 1 && (
            <TextField select label="Space" value={spaceId} onChange={(event) => setSpaceId(event.target.value)}>
              {choices.map(({ id, name }) => (
                <MenuItem key={id} value={id}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
          )}
          {clip.url && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              From {clip.url}
            </Typography>
          )}
          <Box border={1} borderColor="divider" borderRadius={2} p={2} maxHeight="45vh" overflow="auto">
            {preview.trim() ? <MarkdownPreview markdown={preview} /> : 'There is no text to save.'}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" disabled={isBusy} onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={isBusy || !preview.trim()} onClick={handleOnSave}>
          {isBusy ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
