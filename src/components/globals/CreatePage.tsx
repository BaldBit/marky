import { ReactNode, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import BookmarkIcon from '@mui/icons-material/BookmarkAddRounded';
import CodeIcon from '@mui/icons-material/CodeRounded';

import { useCommands } from '@hooks/useCommands';
import { isAndroid } from '@utils/clip';
import { Space } from '@type/workspace.types';

import FileUploader from './FileUploader';
import NewPageDialog from './NewPageDialog';
import { ImportOption } from './NewPageOptions';
import PasteHtmlDialog from './PasteHtmlDialog';
import SaveFromWebDialog from './SaveFromWebDialog';

type Props = {
  space?: Space;
  children: (create: {
    openDialog: () => void;
    importOptions: ImportOption[];
    /** Not there on iPhones and iPads, which have no bookmarks bar and no place for it in the share menu. */
    onSaveFromWeb?: () => void;
  }) => ReactNode;
};

/** Holds the dialogs that make pages, so that every "New page" button opens the same one. */
export default function CreatePage({ space, children }: Props) {
  const [dialog, setDialog] = useState<'new' | 'paste' | 'web' | null>(null);
  const isTouchOnly = useMediaQuery('(hover: none)', { noSsr: true });
  const canSaveFromWeb = isAndroid || !isTouchOnly;
  const handleOnClose = () => setDialog(null);
  const handleOnSaveFromWeb = () => setDialog('web');

  useCommands(
    canSaveFromWeb
      ? [
          {
            group: 'Marky',
            title: 'Save from a website',
            words: 'bookmark share clip web article page import add',
            icon: <BookmarkIcon fontSize="small" />,
            run: handleOnSaveFromWeb,
          },
        ]
      : []
  );

  return (
    <FileUploader spaceId={space?.id}>
      {(fileOptions) => {
        const importOptions = [
          ...(canSaveFromWeb
            ? [
                {
                  label: 'Save from a website',
                  detail: isAndroid ? 'Share a link or a quote to Marky' : 'Keep an article with one press',
                  icon: <BookmarkIcon />,
                  onClick: handleOnSaveFromWeb,
                },
              ]
            : []),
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
            {children({
              openDialog: () => setDialog('new'),
              importOptions,
              onSaveFromWeb: canSaveFromWeb ? handleOnSaveFromWeb : undefined,
            })}
            {space && dialog === 'new' && (
              <NewPageDialog
                spaceId={space.id}
                spaceName={space.name}
                importOptions={importOptions}
                onClose={handleOnClose}
              />
            )}
            {dialog === 'web' && <SaveFromWebDialog onClose={handleOnClose} />}
            {space && dialog === 'paste' && <PasteHtmlDialog spaceId={space.id} onClose={handleOnClose} />}
          </>
        );
      }}
    </FileUploader>
  );
}
