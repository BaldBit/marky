import { useState } from 'react';
import { Box, Button, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';

import { useStore } from '@store';
import { navigate, noteUrl, pageUrl, spaceUrl } from '@hooks/useRoute';
import { count, getTitle } from '@utils/index';
import { getNoteTitle } from '@utils/noteBoard';
import { getDescendants } from '@utils/pageTree';
import { readingColumn } from '@ui/theme';
import EmptyState from '@ui/EmptyState';
import ConfirmDialog from '@ui/ConfirmDialog';

type Item = { id: string; name: string; detail: string; deletedAt: number; onRestore: () => void };

export default function TrashView() {
  const { spaces, pages, notes, workspace } = useStore();
  const [purging, setPurging] = useState<Item[] | null>(null);

  const items: Item[] = [
    ...spaces.map(({ id, name, deletedAt }) => ({
      id,
      name,
      deletedAt,
      detail: [
        `Space with ${count(pages.filter((page) => page.spaceId === id).length, 'page')}`,
        ...(notes.some((note) => note.spaceId === id)
          ? [`and ${count(notes.filter((note) => note.spaceId === id).length, 'note')}`]
          : []),
      ].join(' '),
      onRestore: async () => (await workspace.restoreSpace(id)) && navigate(spaceUrl(id)),
    })),
    ...notes
      .filter((note) => spaces.some((space) => space.id === note.spaceId && !space.deletedAt))
      .map((note) => ({
        id: note.id,
        name: getNoteTitle(note),
        deletedAt: note.deletedAt,
        detail: `Note in ${spaces.find((space) => space.id === note.spaceId)?.name}`,
        onRestore: async () =>
          (await workspace.updateNotes([{ id: note.id, deletedAt: undefined }])) && navigate(noteUrl(note.id)),
      })),
    ...pages
      // The pages of a trashed space come back with it.
      .filter((page) => spaces.some((space) => space.id === page.spaceId && !space.deletedAt))
      .map((page) => {
        const subpages = getDescendants(pages, page.id).length;

        return {
          id: page.id,
          name: getTitle(page),
          deletedAt: page.deletedAt,
          detail: [
            `Page in ${spaces.find((space) => space.id === page.spaceId)?.name}`,
            ...(subpages ? [`with ${count(subpages, 'subpage')}`] : []),
          ].join(' '),
          onRestore: async () => (await workspace.restorePage(page.id)) && navigate(pageUrl(page.id)),
        };
      }),
  ]
    .flatMap((item) => (item.deletedAt ? [{ ...item, deletedAt: item.deletedAt }] : []))
    .sort((a, b) => b.deletedAt - a.deletedAt);

  return (
    <Box height="100%" overflow="auto" sx={{ px: readingColumn, py: { xs: 3, md: 6 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h1">Trash</Typography>
        <Button color="error" disabled={!items.length} onClick={() => setPurging(items)}>
          Empty trash
        </Button>
      </Stack>
      {!items.length && (
        <EmptyState drawing="trash" title="The trash is empty">
          What you delete waits here, so that you can bring it back.
        </EmptyState>
      )}
      <List>
        {items.map((item) => (
          <ListItem key={item.id} divider disableGutters sx={{ gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
            <ListItemText
              primary={item.name}
              secondary={`${item.detail}, deleted ${new Date(item.deletedAt).toLocaleString()}`}
              primaryTypographyProps={{ noWrap: true, fontWeight: 700 }}
              sx={{ flexBasis: { xs: '100%', sm: 0 } }}
            />
            <Button variant="outlined" onClick={item.onRestore}>
              Restore
            </Button>
            <Button variant="outlined" color="error" onClick={() => setPurging([item])}>
              Delete
            </Button>
          </ListItem>
        ))}
      </List>

      {purging && (
        <ConfirmDialog
          title="Delete permanently?"
          confirmLabel="Delete permanently"
          onConfirm={() => workspace.purge(purging.map((item) => item.id))}
          onClose={() => setPurging(null)}
        >
          {purging.length === 1 ? `“${purging[0].name}”` : `All ${purging.length} items in the trash`} and everything
          inside will be deleted for good. This cannot be undone.
        </ConfirmDialog>
      )}
    </Box>
  );
}
