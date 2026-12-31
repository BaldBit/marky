import { Typography } from '@mui/material';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import NameDialog from '@ui/NameDialog';

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

type Props = { page: Page; onClose: () => void };

export default function PageDetailsDialog({ page, onClose }: Props) {
  const { workspace } = useStore();

  return (
    <NameDialog
      title="Dates and source"
      label="Source"
      helperText="Where the text came from: a web address or a description"
      confirmLabel="Save"
      initialName={page.source}
      isOptional
      onConfirm={(source) => workspace.updateDetails(page.id, { source: source || undefined })}
      onClose={onClose}
    >
      <Typography>Created {formatTime(page.createdAt)}</Typography>
      <Typography mb={3}>Updated {formatTime(page.updatedAt)}</Typography>
    </NameDialog>
  );
}
