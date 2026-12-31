import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';

import { useStore } from '@store';
import { navigate, pageUrl } from '@hooks/useRoute';
import { createPageFrom } from '@utils/importFiles';

type Props = { spaceId: string; onClose: () => void };

/** Converts pasted HTML source into a new page. */
export default function PasteHtmlDialog({ spaceId, onClose }: Props) {
  const { workspace } = useStore();
  const [name, setName] = useState('');
  const [html, setHtml] = useState('');

  const handleOnConvert = async () => {
    const source = createPageFrom(name.trim() || 'Pasted HTML', html, 'html');
    const [page] = await workspace.createPages({ spaceId, parentId: null }, [source]);
    // Keeps what was pasted when it could not be stored.
    if (!page) return;

    navigate(pageUrl(page.id));
    onClose();
  };

  return (
    <Dialog open maxWidth="md" fullWidth onClose={onClose}>
      <DialogTitle>Paste HTML</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField
            label="Page title"
            placeholder="Pasted HTML"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="HTML"
            multiline
            autoFocus
            minRows={10}
            maxRows={20}
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            InputProps={{ sx: { fontFamily: 'monospace' } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!html.trim()} onClick={handleOnConvert}>
          Convert
        </Button>
      </DialogActions>
    </Dialog>
  );
}
