import { useState } from 'react';
import { MenuItem, Stack, TextField } from '@mui/material';

import { useStore } from '@store';
import { navigate, spaceUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { exportSpace } from '@utils/exportFiles';
import { countLivePages, liveSpaces } from '@utils/pageTree';
import { exportWebsite } from '@utils/website';
import ActionMenu from '@ui/ActionMenu';
import NameDialog from '@ui/NameDialog';

type Props = { space?: Space };

/** Picks the space whose pages are listed, and has the actions for whole spaces. */
export default function SpaceSwitcher({ space }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [dialog, setDialog] = useState<'create' | 'rename' | null>(null);

  const handleOnCreate = async (name: string) => {
    const created = await workspace.createSpace(name);
    if (created) navigate(spaceUrl(created.id));
  };

  const handleOnExport = (target: Space, exportAs: typeof exportSpace) => {
    if (countLivePages({ spaces, pages }, target.id)) exportAs(target, pages);
    else workspace.notify('warning', 'This space has no pages to export');
  };

  const handleOnTrash = async (target: Space) => {
    if (!(await workspace.trashSpace(target.id))) return;
    navigate('#/');
    workspace.notify('success', `“${target.name}” was moved to the trash`);
  };

  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <TextField
        select
        fullWidth
        label="Space"
        value={space?.id ?? ''}
        onChange={(event) => navigate(spaceUrl(event.target.value))}
        sx={{ minWidth: 0 }}
      >
        {liveSpaces(spaces).map(({ id, name }) => (
          <MenuItem key={id} value={id}>
            {name}
          </MenuItem>
        ))}
      </TextField>
      <ActionMenu
        label="Space actions"
        actions={[
          { label: 'New space', onClick: () => setDialog('create') },
          ...(space
            ? [
                { label: 'Rename space', onClick: () => setDialog('rename') },
                { label: 'Export as Markdown', onClick: () => handleOnExport(space, exportSpace) },
                { label: 'Export as website', onClick: () => handleOnExport(space, exportWebsite) },
                { label: 'Move space to trash', onClick: () => handleOnTrash(space) },
              ]
            : []),
        ]}
      />

      {dialog === 'create' && (
        <NameDialog
          title="New space"
          confirmLabel="Create"
          onConfirm={handleOnCreate}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'rename' && space && (
        <NameDialog
          title="Rename space"
          confirmLabel="Rename"
          initialName={space.name}
          onConfirm={(name) => workspace.renameSpace(space.id, name)}
          onClose={() => setDialog(null)}
        />
      )}
    </Stack>
  );
}
