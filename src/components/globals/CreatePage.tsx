import { ReactNode, useState } from 'react';
import CodeIcon from '@mui/icons-material/CodeRounded';

import { Space } from '@type/workspace.types';

import FileUploader from './FileUploader';
import NewPageDialog from './NewPageDialog';
import { ImportOption } from './NewPageOptions';
import PasteHtmlDialog from './PasteHtmlDialog';

type Props = {
  space?: Space;
  children: (create: { openDialog: () => void; importOptions: ImportOption[] }) => ReactNode;
};

/** Holds the dialogs that make pages, so that every "New page" button opens the same one. */
export default function CreatePage({ space, children }: Props) {
  const [dialog, setDialog] = useState<'new' | 'paste' | null>(null);
  const handleOnClose = () => setDialog(null);

  return (
    <FileUploader spaceId={space?.id}>
      {(fileOptions) => {
        const importOptions = [
          ...fileOptions,
          {
            label: 'Paste HTML',
            detail: 'Turns HTML code into a page',
            icon: <CodeIcon />,
            onClick: () => setDialog('paste'),
          },
        ];

        return (
          <>
            {children({ openDialog: () => setDialog('new'), importOptions })}
            {space && dialog === 'new' && (
              <NewPageDialog
                spaceId={space.id}
                spaceName={space.name}
                importOptions={importOptions}
                onClose={handleOnClose}
              />
            )}
            {space && dialog === 'paste' && <PasteHtmlDialog spaceId={space.id} onClose={handleOnClose} />}
          </>
        );
      }}
    </FileUploader>
  );
}
