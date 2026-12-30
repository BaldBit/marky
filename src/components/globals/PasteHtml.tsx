import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import ContentPasteIcon from '@mui/icons-material/ContentPaste';

import { useStore } from '@store';
import { navigate, pageUrl } from '@hooks/useRoute';
import { createPageFrom } from '@utils/importFiles';

type Props = { spaceId: string };

/** Converts pasted HTML source into a new page. */
export default function PasteHtml({ spaceId }: Props) {
  const { workspace } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [html, setHtml] = useState('');

  const handleOnClose = () => {
    setIsOpen(false);
    setName('');
    setHtml('');
  };

  const handleOnConvert = async () => {
    const source = createPageFrom(name.trim() || 'Pasted HTML', html, 'html');
    const [page] = await workspace.createPages({ spaceId, parentId: null }, [source]);
    // Keeps what was pasted when it could not be stored.
    if (!page) return;

    navigate(pageUrl(page.id));
    handleOnClose();
  };

  return (
    <>
      <Button color="secondary" startIcon={<ContentPasteIcon />} onClick={() => setIsOpen(true)}>
        Paste
      </Button>
      <Dialog open={isOpen} maxWidth="md" fullWidth onClose={handleOnClose}>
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
          <Button variant="outlined" onClick={handleOnClose}>
            Cancel
          </Button>
          <Button disabled={!html.trim()} onClick={handleOnConvert}>
            Convert
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
