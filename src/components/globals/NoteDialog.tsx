import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, MenuItem, Stack, TextField, Theme, Typography, useMediaQuery } from '@mui/material';
import PageIcon from '@mui/icons-material/ArticleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineRounded';
import PinnedIcon from '@mui/icons-material/PushPinRounded';
import PinIcon from '@mui/icons-material/PushPinOutlined';

import { useStore } from '@store';
import { SAVE_DELAY } from '@constants/index';
import { useEditorMode } from '@hooks/useEditorMode';
import { useNotes } from '@hooks/useNotes';
import { Note } from '@type/workspace.types';
import { moveToGroup } from '@utils/noteBoard';

import { paperSx } from './NoteCard';
import NoteColors from './NoteColors';
import TextEditor from './TextEditor';

type Props = {
  /** One that is not stored yet is stored once it has text. */
  note: Note;
  onClose: () => void;
};

/** Edits a note. Everything is saved while it is typed. */
export default function NoteDialog({ note: opened, onClose }: Props) {
  const { notes: allNotes, workspace } = useStore();
  const mode = useEditorMode();
  const { notes, groups, trash, makePage } = useNotes({ id: opened.spaceId });
  const isSmall = useMediaQuery<Theme>((theme) => theme.breakpoints.down('sm'), { noSsr: true });
  // As it is before it is stored. Its id changes when it was changed in another tab, as it then becomes another note.
  const [draft, setDraft] = useState(opened);
  const stored = allNotes.find(({ id }) => id === draft.id);
  const note = stored ?? draft;
  const latest = useRef(note);
  latest.current = note;
  const content = useRef(opened.content);
  /** The text that is stored, or null before there is any. */
  const base = useRef(stored ? opened.content : null);
  const saving = useRef(Promise.resolve());
  const timeout = useRef<ReturnType<typeof setTimeout>>();

  /** Resolves to whether everything is stored. */
  const save = async () => {
    clearTimeout(timeout.current);
    saving.current = saving.current.then(async () => {
      const text = content.current;
      if (text === base.current || (base.current === null && !text.trim())) return;
      const saved = await workspace.saveNote({ ...latest.current, content: text }, base.current);
      if (!saved) return;
      base.current = text;
      latest.current = saved;
      setDraft(saved);
    });
    await saving.current;
    return content.current === base.current || (base.current === null && !content.current.trim());
  };
  const latestSave = useRef(save);
  latestSave.current = save;

  useEffect(() => {
    const handleHide = () => {
      latestSave.current();
    };
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (content.current === (base.current ?? '')) return;
      latestSave.current();
      event.preventDefault();
    };
    document.addEventListener('visibilitychange', handleHide);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      // Also when it goes away without being closed, as with the back button.
      latestSave.current();
    };
  }, []);

  const handleOnChange = (text: string) => {
    content.current = text;
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => latestSave.current(), SAVE_DELAY);
  };

  // One that cannot be saved stays open, so that nothing is lost.
  const handleOnClose = async () => (await save()) && onClose();

  const change = (values: Partial<Note>) => {
    if (base.current === null) setDraft({ ...note, ...values });
    else workspace.updateNotes([{ id: note.id, ...values }]);
  };

  const handleOnGroup = (groupId: string) => {
    const group = groups.find(({ id }) => id === groupId);
    const { note: moved, groups: grown } = moveToGroup({ ...note, content: content.current }, group, notes, groups);
    change(moved);
    if (grown.length) workspace.updateNotes([], grown);
  };

  const handleOnTrash = async () => {
    if (!(await save())) return;
    if (base.current === null || (await trash([latest.current.id]))) onClose();
  };

  const handleOnPage = async () => {
    if (!(await save()) || base.current === null) return;
    onClose();
    makePage([latest.current]);
  };

  const buttonProps = { variant: 'text', size: 'small', color: 'inherit' } as const;

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={isSmall}
      aria-label="Note"
      // The menus and dialogs of the editor are outside of it.
      disableEnforceFocus
      onClose={(_, reason) => {
        // Escape closes what is open in the editor first.
        if (
          reason === 'escapeKeyDown' &&
          document.querySelector('.mdxeditor-popup-container [role="dialog"], [data-typeahead]')
        )
          return;
        handleOnClose();
      }}
      PaperProps={{ sx: [{ borderTop: 1, borderTopWidth: 6 }, paperSx(note.color, 10)] }}
    >
      <Stack direction="row" alignItems="center" gap={1} px={{ xs: 2, sm: 3 }} pt={1.5} pb={0.5}>
        <Typography component="h2" fontWeight={700} flexGrow={1}>
          {stored ? 'Note' : 'New note'}
        </Typography>
        <Button
          {...buttonProps}
          aria-pressed={!!note.isPinned}
          startIcon={note.isPinned ? <PinnedIcon /> : <PinIcon />}
          onClick={() => change({ isPinned: !note.isPinned })}
        >
          {note.isPinned ? 'Pinned' : 'Pin'}
        </Button>
        <Button size="small" onClick={handleOnClose}>
          Done
        </Button>
      </Stack>
      <Stack flexGrow={1} minHeight={0} overflow="auto">
        <TextEditor autoFocus content={opened.content} spaceId={opened.spaceId} mode={mode} onChange={handleOnChange} />
      </Stack>
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        gap={1}
        px={{ xs: 1.5, sm: 2 }}
        py={1.25}
        borderTop={1}
        borderColor="divider"
      >
        <NoteColors color={note.color} onChange={(color) => change({ color })} />
        {!!groups.length && (
          <TextField
            select
            label="Group"
            value={groups.some(({ id }) => id === note.groupId) ? note.groupId : ''}
            onChange={(event) => handleOnGroup(event.target.value)}
            SelectProps={{ displayEmpty: true }}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 130, maxWidth: 200 }}
          >
            <MenuItem value="">None</MenuItem>
            {groups.map(({ id, name }) => (
              <MenuItem key={id} value={id}>
                {name}
              </MenuItem>
            ))}
          </TextField>
        )}
        <Stack direction="row" flexGrow={1} justifyContent="flex-end">
          <Button {...buttonProps} startIcon={<PageIcon />} onClick={handleOnPage}>
            Turn into a page
          </Button>
          <Button {...buttonProps} startIcon={<DeleteOutlineIcon />} onClick={handleOnTrash}>
            Trash
          </Button>
        </Stack>
      </Stack>
    </Dialog>
  );
}
