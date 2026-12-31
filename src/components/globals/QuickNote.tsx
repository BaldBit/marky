import { ClipboardEvent, useState } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';

import { useStore } from '@store';
import { Notes } from '@hooks/useNotes';
import { fromPaste, toCopiedContent } from '@utils/clipboard';
import { toNoteContent } from '@utils/noteBoard';

/** A field that makes a note of what is typed or pasted in it. */
export default function QuickNote({ onAdd }: { onAdd: Notes['add'] }) {
  const { workspace } = useStore();
  const [text, setText] = useState('');

  const add = async () => {
    // It stays when it could not be saved.
    if (text.trim() && (await onAdd(toNoteContent(text)))) setText('');
  };

  const handleOnPaste = async (event: ClipboardEvent) => {
    const copied = fromPaste(event.nativeEvent);
    // Text goes in the field, where it can still be changed.
    if (copied.text || !copied.images.length) return;
    event.preventDefault();
    try {
      await onAdd(await toCopiedContent(copied));
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'Could not add the image: the browser storage is full or blocked.');
    }
  };

  return (
    <Stack
      component="form"
      gap={1.25}
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <TextField
        multiline
        fullWidth
        minRows={3}
        maxRows={8}
        placeholder="What is on your mind?"
        inputProps={{ 'aria-labelledby': 'quick-note' }}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onPaste={handleOnPaste}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
          event.preventDefault();
          add();
        }}
      />
      <Stack direction="row" alignItems="center" gap={1}>
        <Typography variant="body2" color="text.secondary" flexGrow={1}>
          Paste text, a link or an image
        </Typography>
        <Button type="submit" disabled={!text.trim()}>
          Add note
        </Button>
      </Stack>
    </Stack>
  );
}
