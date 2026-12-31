import { useContext, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import BesideIcon from '@mui/icons-material/VerticalSplitOutlined';
import CopyIcon from '@mui/icons-material/ContentCopyRounded';
import CopyAllIcon from '@mui/icons-material/CopyAllRounded';
import ReplaceIcon from '@mui/icons-material/FindReplaceRounded';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import HistoryIcon from '@mui/icons-material/HistoryRounded';
import InfoIcon from '@mui/icons-material/InfoOutlined';
import OriginalIcon from '@mui/icons-material/InsertDriveFileOutlined';
import TemplateIcon from '@mui/icons-material/DashboardCustomizeOutlined';
import LockIcon from '@mui/icons-material/LockOutlined';
import UnlockIcon from '@mui/icons-material/LockOpenOutlined';
import StarIcon from '@mui/icons-material/StarBorderRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { SPLIT_QUERY } from '@constants/index';
import { CommandsContext, toCommands, useCommands } from '@hooks/useCommands';
import { useCreatePage } from '@hooks/useCreatePage';
import { besideUrl, navigate, pageUrl, useRoute } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import ActionMenu, { Action } from '@ui/ActionMenu';
import NameDialog from '@ui/NameDialog';

import HistoryDialog from './HistoryDialog';
import MovePageDialog from './MovePageDialog';
import OriginalFileDialog from './OriginalFileDialog';
import PageDetailsDialog from './PageDetailsDialog';
import PasswordDialog from './PasswordDialog';
import ReplaceDialog from './ReplaceDialog';

type Props = {
  page: OpenPage;
  /** Whether it belongs to the page that is open, and not to one in a list. */
  isOpen?: boolean;
};

export default function PageMenu({ page, isOpen }: Props) {
  const { spaces, pages, workspace } = useStore();
  const route = useRoute();
  const { openSearch } = useContext(CommandsContext);
  const hasRoomBeside = useMediaQuery(SPLIT_QUERY, { noSsr: true });
  const hasSubpages = pages.some((item) => item.parentId === page.id && !item.deletedAt);
  const space = spaces.find((item) => item.id === page.spaceId);
  const createPage = useCreatePage();
  const [dialog, setDialog] = useState<
    'rename' | 'move' | 'replace' | 'history' | 'details' | 'original' | 'password' | null
  >(null);
  const handleOnClose = () => setDialog(null);

  const handleOnTrash = async () => {
    if (await workspace.trashPages([page.id]))
      workspace.notify('success', `“${getTitle(page)}” was moved to the trash`);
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

  const handleOnDuplicate = async (withSubpages: boolean) => {
    const copy = await workspace.duplicatePage(page.id, withSubpages);
    if (copy) navigate(pageUrl(copy.id));
  };

  const openPageId = route.view === 'page' ? route.id : undefined;
  const besideIcon = <BesideIcon fontSize="small" />;
  const beside: Action | undefined =
    !hasRoomBeside || !openPageId
      ? undefined
      : isOpen
      ? { label: 'Open a page beside it…', icon: besideIcon, onClick: () => openSearch({ besideId: page.id }) }
      : page.id === openPageId
      ? undefined
      : { label: 'Open side by side', icon: besideIcon, onClick: () => navigate(besideUrl(openPageId, page.id)) };

  const actions: Action[] = [
    {
      label: 'Add a page inside',
      icon: <AddIcon fontSize="small" />,
      onClick: () => createPage({ spaceId: page.spaceId, parentId: page.id }),
      divider: true,
    },
    { label: 'Rename', icon: <EditIcon fontSize="small" />, onClick: () => setDialog('rename') },
    { label: 'Move…', icon: <MoveIcon fontSize="small" />, onClick: () => setDialog('move') },
    { label: 'Duplicate', icon: <CopyIcon fontSize="small" />, onClick: () => handleOnDuplicate(false) },
    ...(hasSubpages
      ? [
          {
            label: 'Duplicate with the pages inside',
            icon: <CopyAllIcon fontSize="small" />,
            onClick: () => handleOnDuplicate(true),
          },
        ]
      : []),
    ...(beside ? [beside] : []),
    {
      label: page.isFavourite ? 'Remove from favourites' : 'Add to favourites',
      icon: <StarIcon fontSize="small" />,
      onClick: () => workspace.updateDetails(page.id, { isFavourite: !page.isFavourite }),
    },
    // Neither can be done with text that is encrypted.
    ...(page.lock
      ? []
      : [
          {
            label: 'Find and replace…',
            icon: <ReplaceIcon fontSize="small" />,
            onClick: () => setDialog('replace'),
          },
          {
            label: page.isTemplate ? 'Stop using as a template' : 'Use as a template',
            icon: <TemplateIcon fontSize="small" />,
            onClick: handleOnToggleTemplate,
            divider: true,
          },
          { label: 'History', icon: <HistoryIcon fontSize="small" />, onClick: () => setDialog('history') },
        ]),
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
    ...(page.lock
      ? []
      : [
          {
            label: 'Lock with a password…',
            icon: <LockIcon fontSize="small" />,
            onClick: () => setDialog('password'),
            divider: true,
          },
        ]),
    ...(page.isUnlocked
      ? [
          {
            label: 'Remove the password',
            icon: <UnlockIcon fontSize="small" />,
            onClick: () => workspace.removePassword(page.id),
            divider: true,
          },
        ]
      : []),
    {
      label: 'Move to trash',
      icon: <DeleteOutlineIcon fontSize="small" />,
      onClick: handleOnTrash,
      isDanger: true,
    },
  ];
  useCommands(isOpen ? toCommands('This page', actions) : []);

  return (
    <>
      <ActionMenu label={`Actions for ${getTitle(page)}`} actions={actions} />
      {dialog === 'rename' && (
        <NameDialog
          title="Rename page"
          confirmLabel="Rename"
          initialName={page.title}
          onConfirm={(title) => workspace.editPage(page.id, { title })}
          onClose={handleOnClose}
        />
      )}
      {dialog === 'move' && <MovePageDialog pages={[page]} onClose={handleOnClose} />}
      {dialog === 'replace' && space && <ReplaceDialog space={space} page={page} onClose={handleOnClose} />}
      {dialog === 'history' && <HistoryDialog page={page} onClose={handleOnClose} />}
      {dialog === 'details' && <PageDetailsDialog page={page} onClose={handleOnClose} />}
      {dialog === 'password' && <PasswordDialog page={page} onClose={handleOnClose} />}
      {dialog === 'original' && <OriginalFileDialog page={page} onClose={handleOnClose} />}
    </>
  );
}
