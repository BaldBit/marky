import { useEffect, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';

import { useStore } from '@store';

/** Shows the latest result or error message. */
export default function Notice() {
  const { notice, workspace } = useStore();
  // Keeps the message on screen while the snackbar animates out.
  const [shown, setShown] = useState(notice);

  useEffect(() => {
    if (notice) setShown(notice);
  }, [notice]);

  return (
    <Snackbar
      open={!!notice}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      autoHideDuration={notice?.severity === 'success' ? 2500 : 8000}
      onClose={(_, reason) => reason !== 'clickaway' && workspace.clearNotice()}
    >
      <Alert severity={shown?.severity} variant="filled" onClose={() => workspace.clearNotice()}>
        {shown?.message}
      </Alert>
    </Snackbar>
  );
}
