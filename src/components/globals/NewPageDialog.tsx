import { Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

import NewPageOptions, { ImportOption } from './NewPageOptions';

type Props = { spaceId: string; spaceName: string; importOptions: ImportOption[]; onClose: () => void };

export default function NewPageDialog({ spaceId, spaceName, importOptions, onClose }: Props) {
  return (
    <Dialog open maxWidth="sm" fullWidth onClose={onClose} aria-labelledby="new-page-title">
      <DialogTitle id="new-page-title" sx={{ pr: 7, overflowWrap: 'anywhere' }}>
        New page in {spaceName}
      </DialogTitle>
      <IconButton aria-label="Close" onClick={onClose} sx={{ position: 'absolute', top: 12, right: 12 }}>
        <CloseIcon />
      </IconButton>
      <DialogContent>
        <NewPageOptions spaceId={spaceId} importOptions={importOptions} onPick={onClose} />
      </DialogContent>
    </Dialog>
  );
}
