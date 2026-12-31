import { useState } from 'react';

import AddIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import HistoryIcon from '@mui/icons-material/HistoryRounded';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import OriginalIcon from '@mui/icons-material/InsertDriveFileOutlined';
import TemplateIcon from '@mui/icons-material/DashboardCustomizeOutlined';
import StarIcon from '@mui/icons-material/StarBorderRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { useCreatePage } from '@hooks/useCreatePage';
import { getTitle } from '@utils/index';
import ActionMenu, { Action } from '@ui/ActionMenu';
import NameDialog from '@ui/NameDialog';

import HistoryDialog from './HistoryDialog';
import MovePageDialog from './MovePageDialog';
import OriginalFileDialog from './OriginalFileDialog';
import PageDetailsDialog from './PageDetailsDialog';

type Props = {
  page: OpenPage;
  /** Shown first, for what only applies to the page that is open. */
  extraActions?: Action[];
};

export default function PageMenu({ page, extraActions = [] }: Props) {
  const { workspace } = useStore();
  const createPage = useCreatePage();
  const [dialog, setDialog] = useState<'rename' | 'move' | 'history' | 'details' | 'original' | null>(null);
  const handleOnClose = () => setDialog(null);

  const handleOnTrash = async () => {
    if (await workspace.trashPage(page.id)) workspace.notify('success', `“${getTitle(page)}” was moved to the trash`);
  };

  const handleOnToggleTemplate = async () => {
    const isTemplate = !page.isTemplate;
    if (!(await workspace.updateDetails(page.id, { isTemplate }))) return;
    workspace.notify(
      'success',
      isTemplate
        ? `“${getTitle(page)}” is now listed under New page. Changes to it apply to the next page you make.`
        : `“${getTitle(page)}” is no longer a template`
    );
  };

  return (
    <>
      <ActionMenu
        label={`Actions for ${getTitle(page)}`}
        actions={[
          ...extraActions,
          {
            label: 'Add a page inside',
            icon: <AddIcon fontSize="small" />,
            onClick: () => createPage({ spaceId: page.spaceId, parentId: page.id }),
            divider: true,
          },
          { label: 'Rename', icon: <EditIcon fontSize="small" />, onClick: () => setDialog('rename') },
          { label: 'Move…', icon: <MoveIcon fontSize="small" />, onClick: () => setDialog('move') },
          {
            label: page.isFavourite ? 'Remove from favourites' : 'Add to favourites',
            icon: <StarIcon fontSize="small" />,
            onClick: () => workspace.updateDetails(page.id, { isFavourite: !page.isFavourite }),
          },
          {
            label: page.isTemplate ? 'Stop using as a template' : 'Use as a template',
            icon: <TemplateIcon fontSize="small" />,
            onClick: handleOnToggleTemplate,
            divider: true,
          },
          { label: 'History', icon: <HistoryIcon fontSize="small" />, onClick: () => setDialog('history') },
          ...(page.hasOriginal
            ? [
                {
                  label: 'View original',
                  icon: <OriginalIcon fontSize="small" />,
                  onClick: () => setDialog('original'),
                },
              ]
            : []),
          {
            label: 'Dates and source',
            icon: <InfoIcon fontSize="small" />,
            onClick: () => setDialog('details'),
            divider: true,
          },
          {
            label: 'Move to trash',
            icon: <DeleteOutlineIcon fontSize="small" />,
            onClick: handleOnTrash,
            isDanger: true,
          },
        ]}
      />
      {dialog === 'rename' && (
        <NameDialog
          title="Rename page"
          confirmLabel="Rename"
          initialName={page.title}
          onConfirm={(title) => workspace.editPage(page.id, { title })}
          onClose={handleOnClose}
        />
      )}
      {dialog === 'move' && <MovePageDialog page={page} onClose={handleOnClose} />}
      {dialog === 'history' && <HistoryDialog page={page} onClose={handleOnClose} />}
      {dialog === 'details' && <PageDetailsDialog page={page} onClose={handleOnClose} />}
      {dialog === 'original' && <OriginalFileDialog page={page} onClose={handleOnClose} />}
    </>
  );
}
