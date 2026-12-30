import { useState } from 'react';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { exportPage } from '@utils/exportFiles';
import { getTitle } from '@utils/index';
import ActionMenu from '@ui/ActionMenu';
import NameDialog from '@ui/NameDialog';

import HistoryDialog from './HistoryDialog';
import MovePageDialog from './MovePageDialog';
import OriginalFileDialog from './OriginalFileDialog';

type Props = { page: OpenPage };

export default function PageMenu({ page }: Props) {
  const { workspace } = useStore();
  const [dialog, setDialog] = useState<'rename' | 'move' | 'history' | 'original' | null>(null);
  const handleOnClose = () => setDialog(null);

  const handleOnTrash = async () => {
    if (await workspace.trashPage(page.id)) workspace.notify('success', `“${getTitle(page)}” was moved to the trash`);
  };

  return (
    <>
      <ActionMenu
        label={`Actions for ${getTitle(page)}`}
        actions={[
          { label: 'Rename', onClick: () => setDialog('rename') },
          {
            label: page.isFavourite ? 'Remove from favourites' : 'Add to favourites',
            onClick: () => workspace.updateDetails(page.id, { isFavourite: !page.isFavourite }),
          },
          { label: 'Move…', onClick: () => setDialog('move') },
          { label: 'History…', onClick: () => setDialog('history') },
          { label: 'Export as Markdown', onClick: () => exportPage(page) },
          ...(page.hasOriginal ? [{ label: 'View original', onClick: () => setDialog('original') }] : []),
          { label: 'Move to trash', onClick: handleOnTrash },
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
      {dialog === 'original' && <OriginalFileDialog page={page} onClose={handleOnClose} />}
    </>
  );
}
