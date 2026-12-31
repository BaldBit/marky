import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import TagIcon from '@mui/icons-material/SellOutlined';

import { useStore } from '@store';
import { count } from '@utils/index';
import { getTopmost } from '@utils/pageTree';
import { dropIn, tint } from '@ui/theme';

import MovePageDialog from './MovePageDialog';
import TagInput from './TagInput';

type Props = { spaceId: string; selectedIds: string[]; onDone: () => void };

/** What can be done with all the pages that are picked in the sidebar. */
export default function SelectionBar({ spaceId, selectedIds, onDone }: Props) {
  const { pages, workspace } = useStore();
  const [dialog, setDialog] = useState<'move' | 'tag' | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const topmost = getTopmost(pages, spaceId, selectedIds);
  const buttonProps = {
    variant: 'text',
    size: 'small',
    color: 'inherit',
    disabled: !topmost.length,
    sx: { flex: 1, px: 0.5 },
  } as const;

  const handleOnTag = async () => {
    setDialog(null);
    if (!tags.length || !(await workspace.addTags(selectedIds, tags))) return;
    workspace.notify('success', `${count(tags.length, 'tag')} added to ${count(selectedIds.length, 'page')}`);
    onDone();
  };

  const handleOnTrash = async () => {
    if (!(await workspace.trashPages(topmost.map(({ id }) => id)))) return;
    workspace.notify('success', `${count(topmost.length, 'page')} moved to the trash, with the pages inside`);
    onDone();
  };

  return (
    <Stack
      role="group"
      aria-label="Selected pages"
      spacing={0.5}
      mx={1.5}
      mb={1}
      p={1}
      borderRadius={2}
      bgcolor={tint(12)}
      sx={{ animation: dropIn, '& .Mui-disabled': { color: 'inherit !important', opacity: 0.5 } }}
    >
      <Stack direction="row" alignItems="center" pl={1}>
        <Typography role="status" variant="body2" fontWeight={700} flexGrow={1}>
          {selectedIds.length ? `${selectedIds.length} selected` : 'Pick some pages'}
        </Typography>
        <Button variant="text" size="small" color="inherit" onClick={onDone}>
          Done
        </Button>
      </Stack>
      <Stack direction="row">
        <Button {...buttonProps} startIcon={<MoveIcon />} onClick={() => setDialog('move')}>
          Move
        </Button>
        <Button {...buttonProps} startIcon={<TagIcon />} onClick={() => setDialog('tag')}>
          Tag
        </Button>
        <Button {...buttonProps} startIcon={<DeleteOutlineIcon />} onClick={handleOnTrash}>
          Trash
        </Button>
      </Stack>
      <Typography variant="body2" px={1} sx={{ opacity: 0.8 }}>
        Pages inside go along when you move or trash a page.
      </Typography>
      {dialog === 'move' && <MovePageDialog pages={topmost} onMove={onDone} onClose={() => setDialog(null)} />}
      {dialog === 'tag' && (
        <Dialog open maxWidth="xs" fullWidth onClose={() => setDialog(null)} aria-labelledby="tag-title">
          <DialogTitle id="tag-title">Add tags to {count(selectedIds.length, 'page')}</DialogTitle>
          <DialogContent dividers>
            <TagInput autoFocus label="Tags" tags={tags} onChange={setTags} />
          </DialogContent>
          <DialogActions>
            <Button variant="outlined" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button onClick={handleOnTag}>Add tags</Button>
          </DialogActions>
        </Dialog>
      )}
    </Stack>
  );
}
