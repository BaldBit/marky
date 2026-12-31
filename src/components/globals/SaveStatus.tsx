import { Typography } from '@mui/material';

import { useStore } from '@store';
import { isModified } from '@store/reducer';

/** Tells whether everything typed so far is stored. */
export default function SaveStatus() {
  const { pages, isSaveFailing } = useStore();
  const status = isSaveFailing ? 'Not saved' : pages.some(isModified) ? 'Saving…' : 'Saved';

  return (
    <Typography
      role="status"
      variant="body2"
      color={isSaveFailing ? 'error' : 'text.secondary'}
      noWrap
      flexShrink={0}
      // Small screens only have room for what needs attention.
      sx={{ opacity: { xs: isSaveFailing ? 1 : 0, sm: 1 }, width: { xs: isSaveFailing ? 'auto' : 0, sm: 'auto' } }}
    >
      {status}
    </Typography>
  );
}
