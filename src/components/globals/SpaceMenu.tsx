import { useState } from 'react';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import DownloadIcon from '@mui/icons-material/DownloadRounded';
import EditIcon from '@mui/icons-material/EditOutlined';
import ReplaceIcon from '@mui/icons-material/FindReplaceRounded';
import PublicIcon from '@mui/icons-material/PublicRounded';

import { useStore } from '@store';
import { toCommands, useCommands } from '@hooks/useCommands';
import { navigate } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { exportSpace } from '@utils/exportFiles';
import { writeOutPages } from '@utils/pageLists';
import { countLivePages } from '@utils/pageTree';
import { exportWebsite } from '@utils/website';
import ActionMenu, { Action } from '@ui/ActionMenu';
import NameDialog from '@ui/NameDialog';

import ReplaceDialog from './ReplaceDialog';

type Props = { space: Space };

/** The actions for a whole space. */
export default function SpaceMenu({ space }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [isRenaming, setIsRenaming] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);

  const handleOnExport = (exportAs: typeof exportSpace) => {
    if (countLivePages({ spaces, pages }, space.id)) exportAs(space, writeOutPages({ spaces, pages }));
    else workspace.notify('warning', 'This space has no pages to export');
  };

  const handleOnTrash = async () => {
    if (!(await workspace.trashSpace(space.id))) return;
    navigate('#/');
    workspace.notify('success', `“${space.name}” was moved to the trash`);
  };

  const actions: Action[] = [
    {
      label: 'Rename space',
      icon: <EditIcon fontSize="small" />,
      onClick: () => setIsRenaming(true),
    },
    {
      label: 'Find and replace…',
      icon: <ReplaceIcon fontSize="small" />,
      onClick: () => setIsReplacing(true),
      divider: true,
    },
    {
      label: 'Export as Markdown',
      icon: <DownloadIcon fontSize="small" />,
      onClick: () => handleOnExport(exportSpace),
    },
    {
      label: 'Export as website',
      icon: <PublicIcon fontSize="small" />,
      onClick: () => handleOnExport(exportWebsite),
      divider: true,
    },
    {
      label: 'Move space to trash',
      icon: <DeleteOutlineIcon fontSize="small" />,
      onClick: handleOnTrash,
      isDanger: true,
    },
  ];
  useCommands(toCommands('This space', actions));

  return (
    <>
      <ActionMenu label={`Options for the space ${space.name}`} text="Space options" actions={actions} />
      {isReplacing && <ReplaceDialog space={space} onClose={() => setIsReplacing(false)} />}
      {isRenaming && (
        <NameDialog
          title="Rename space"
          confirmLabel="Rename"
          initialName={space.name}
          onConfirm={(name) => workspace.renameSpace(space.id, name)}
          onClose={() => setIsRenaming(false)}
        />
      )}
    </>
  );
}
