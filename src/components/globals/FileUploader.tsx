import { ChangeEvent, InputHTMLAttributes, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  Backdrop,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import FolderIcon from '@mui/icons-material/DriveFolderUploadRounded';
import FileIcon from '@mui/icons-material/UploadFileRounded';

import { useStore } from '@store';
import { navigate, pageUrl } from '@hooks/useRoute';
import { count, getTitle } from '@utils/index';
import {
  fromDrop,
  fromFiles,
  IMPORT_EXTENSIONS,
  ImportedPage,
  ImportFile,
  importFiles,
  ImportResult,
} from '@utils/importFiles';
import { findImageIds } from '@utils/links';

import { ImportOption } from './NewPageOptions';

const MAX_NAMES = 5;
const NOTHING: ImportResult = { pages: [], images: [], skipped: [] };

const hasFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');
const hasOnlyImages = (event: DragEvent) =>
  Array.from(event.dataTransfer?.items ?? []).every((item) => item.type.startsWith('image/'));
const isOverEditor = (event: DragEvent) =>
  event.target instanceof Element && !!event.target.closest('.mdxeditor, .marky-source');

/** Lists the pages with each one's subpages after it. */
const flatten = (pages: ImportedPage[], parentId?: string, depth = 0): { page: ImportedPage; depth: number }[] =>
  pages
    .filter((page) => page.parentId === parentId)
    .flatMap((page) => [{ page, depth }, ...flatten(pages, page.id, depth + 1)]);

// React passes this attribute on, but its types do not know it.
const folderAttributes = { webkitdirectory: '' } as InputHTMLAttributes<HTMLInputElement>;

type Props = {
  /** Where the pages go. Without it nothing can be imported. */
  spaceId?: string;
  /** Shows the options that pick files. */
  children: (options: ImportOption[]) => ReactNode;
};

/**
 * Imports files and folders that are picked, or dropped anywhere on the page.
 */
export default function FileUploader({ spaceId, children }: Props) {
  const { workspace } = useStore();
  // Browsers need a separate input for each.
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const [{ pages, images }, setImported] = useState(NOTHING);
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);

  const openFiles = useCallback(
    async (input: ImportFile[] | Promise<ImportFile[]>) => {
      if (!spaceId) {
        workspace.notify('info', 'Create a space first, then import the files into it.');
        return;
      }
      setIsReading(true);
      try {
        const result = await importFiles(await input);
        setImported((previous) => ({
          pages: [...previous.pages, ...result.pages],
          images: [...previous.images, ...result.images],
          skipped: [],
        }));

        const names = result.skipped.slice(0, MAX_NAMES).join(', ');
        const more = result.skipped.length - MAX_NAMES;
        if (result.skipped.length) {
          workspace.notify('warning', `Left out ${names}${more > 0 ? ` and ${count(more, 'other file')}` : ''}.`);
        } else if (!result.pages.length) {
          workspace.notify('warning', `No pages found. Supported types: ${IMPORT_EXTENSIONS.join(', ')}.`);
        }
      } catch (error) {
        console.error(error);
        workspace.notify('error', `Nothing was imported. ${error instanceof Error ? error.message : ''}`);
      }
      setIsReading(false);
    },
    [workspace, spaceId]
  );

  useEffect(() => {
    // Listening in the capture phase takes file drops before the editor does. Other drags, such as text, pass through,
    // and so do images, which the editor adds to the page.
    const handleDragOver = (event: DragEvent) => {
      if (!hasFiles(event) || (hasOnlyImages(event) && isOverEditor(event))) return;
      event.preventDefault();
      event.stopPropagation();
      // The backdrop would cover the editor.
      setIsDragging(!hasOnlyImages(event));
    };
    const handleDragLeave = (event: DragEvent) => {
      // There is no related target when the pointer leaves the window.
      if (!event.relatedTarget) setIsDragging(false);
    };
    const handleDrop = (event: DragEvent) => {
      if (!event.dataTransfer || !hasFiles(event) || (hasOnlyImages(event) && isOverEditor(event))) return;
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);
      if (hasOnlyImages(event)) workspace.notify('info', 'Drop images on the text of a page to add them.');
      else openFiles(fromDrop(event.dataTransfer));
    };

    window.addEventListener('dragover', handleDragOver, true);
    window.addEventListener('dragleave', handleDragLeave, true);
    window.addEventListener('drop', handleDrop, true);
    return () => {
      window.removeEventListener('dragover', handleDragOver, true);
      window.removeEventListener('dragleave', handleDragLeave, true);
      window.removeEventListener('drop', handleDrop, true);
    };
  }, [openFiles, workspace]);

  const handleOnPick = ({ target }: ChangeEvent<HTMLInputElement>) => {
    if (target.files?.length) openFiles(fromFiles(Array.from(target.files)));
    // Lets the same file be picked again.
    target.value = '';
  };

  const list = flatten(pages);
  const handleOnClose = () => setImported(NOTHING);

  const handleOnRemove = (page: ImportedPage) => {
    const removed = new Set([page, ...flatten(pages, page.id).map((item) => item.page)]);
    setImported({ pages: pages.filter((item) => !removed.has(item)), images, skipped: [] });
  };

  const handleOnUpload = async () => {
    if (!spaceId) return;
    const used = new Set(pages.flatMap((page) => findImageIds(page.content)));
    const created = await workspace.createPages(
      { spaceId, parentId: null },
      pages,
      images.filter((image) => used.has(image.id))
    );
    // Keeps the list when it could not be stored.
    if (!created.length) return;

    navigate(pageUrl(list[0].page.id));
    workspace.notify('success', `${count(created.length, 'page')} imported`);
    handleOnClose();
  };

  return (
    <>
      {children([
        {
          label: 'Import files',
          detail: 'HTML, Markdown, or a zip such as a Confluence export',
          icon: <FileIcon />,
          onClick: () => fileInput.current?.click(),
        },
        {
          label: 'Import a folder',
          detail: 'Its folders become nested pages',
          icon: <FolderIcon />,
          onClick: () => folderInput.current?.click(),
        },
      ])}
      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept={IMPORT_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
        onChange={handleOnPick}
      />
      <input ref={folderInput} type="file" hidden {...folderAttributes} onChange={handleOnPick} />
      <Backdrop open={isDragging || isReading} sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}>
        <Typography variant="h1" color="common.white" textAlign="center" p={3}>
          {isReading ? 'Reading files…' : 'Drop files or folders to import'}
        </Typography>
      </Backdrop>
      <Dialog open={!!pages.length} maxWidth="xs" fullWidth onClose={handleOnClose}>
        <DialogTitle>Import {count(pages.length, 'page')}</DialogTitle>
        <DialogContent dividers>
          <List disablePadding>
            {list.map(({ page, depth }) => (
              <ListItem
                key={page.id}
                sx={{ pl: 2 + Math.min(depth, 6) * 2 }}
                secondaryAction={
                  <IconButton
                    aria-label={`Leave out ${getTitle(page)}`}
                    title={
                      pages.some((item) => item.parentId === page.id) ? 'Leave out with its subpages' : 'Leave out'
                    }
                    onClick={() => handleOnRemove(page)}
                  >
                    <CloseIcon />
                  </IconButton>
                }
              >
                <ListItemText primary={getTitle(page)} primaryTypographyProps={{ noWrap: true }} />
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={handleOnClose}>
            Cancel
          </Button>
          <Button onClick={handleOnUpload}>Import</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
