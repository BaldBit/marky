import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';

import { readOriginal } from '@db/index';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';

type Props = {
  page: Page;
  onClose: () => void;
};

/** Shows the source of an imported page as it was before conversion. */
export default function OriginalFileDialog({ page, onClose }: Props) {
  const [content, setContent] = useState('Loading…');

  useEffect(() => {
    readOriginal(page.id).then(
      (original) => setContent(original ?? ''),
      (error) => {
        console.error(error);
        setContent('The original could not be read');
      }
    );
  }, [page.id]);

  return (
    <Dialog open maxWidth="lg" fullWidth onClose={onClose}>
      <DialogTitle>{getTitle(page)}</DialogTitle>
      <DialogContent dividers>
        <TextField
          value={content}
          label="Original Content"
          multiline
          fullWidth
          minRows={4}
          maxRows={20}
          InputProps={{ readOnly: true }}
        />
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
