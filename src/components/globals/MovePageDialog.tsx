import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { getTitle } from '@utils/index';
import { getChildren, liveSpaces } from '@utils/pageTree';

type Props = { page: OpenPage; onClose: () => void };

/** Moves a page without dragging, and to other spaces. */
export default function MovePageDialog({ page, onClose }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [spaceId, setSpaceId] = useState(page.spaceId);
  const [parentId, setParentId] = useState(page.parentId ?? '');

  const children = getChildren(pages, spaceId);
  const listParents = (id: string | null, depth: number): { id: string; label: string }[] =>
    (children.get(id) ?? [])
      // Leaves out the page with everything inside it.
      .filter((item) => item.id !== page.id)
      .flatMap((item) => [
        { id: item.id, label: '\u2003'.repeat(depth) + getTitle(item) },
        ...listParents(item.id, depth + 1),
      ]);

  const handleOnMove = () => {
    workspace.movePage(page.id, { spaceId, parentId: parentId || null }, null);
    onClose();
  };

  return (
    <Dialog open maxWidth="xs" fullWidth onClose={onClose}>
      <DialogTitle>Move “{getTitle(page)}”</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField
            select
            label="Space"
            value={spaceId}
            onChange={(event) => {
              setSpaceId(event.target.value);
              setParentId('');
            }}
          >
            {liveSpaces(spaces).map(({ id, name }) => (
              <MenuItem key={id} value={id}>
                {name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Inside"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
            InputLabelProps={{ shrink: true }}
            SelectProps={{ displayEmpty: true }}
          >
            <MenuItem value="">Top level</MenuItem>
            {listParents(null, 0).map(({ id, label }) => (
              <MenuItem key={id} value={id}>
                {label}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={spaceId === page.spaceId && (parentId || null) === page.parentId} onClick={handleOnMove}>
          Move
        </Button>
      </DialogActions>
    </Dialog>
  );
}
