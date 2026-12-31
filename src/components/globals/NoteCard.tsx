import { memo } from 'react';
import { Box, Stack, Theme, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/CheckRounded';
import PinIcon from '@mui/icons-material/PushPinRounded';

import { Note } from '@type/workspace.types';
import { getPaper } from '@utils/noteBoard';
import MarkdownPreview from '@ui/MarkdownPreview';
import { getRaisedColor } from '@ui/theme';

/** The look of the paper that a note is on. */
export const paperSx =
  (color: string | undefined, percent = 18) =>
  (theme: Theme) => ({
    '--note-base': theme.palette.background.paper,
    '--note-paper': getPaper(color, percent) ?? getRaisedColor(theme.palette.mode),
    bgcolor: 'var(--note-paper)',
    borderColor: getPaper(color, 45) ?? theme.palette.divider,
  });

type Props = {
  note: Note;
  /** Whether it is picked. Left out while notes are not being picked. */
  isSelected?: boolean;
  onTask: (note: Note, index: number, isDone: boolean) => void;
};

/** What is on a note. */
function NoteCard({ note, isSelected, onTask }: Props) {
  return (
    <>
      <Stack direction="row" position="absolute" top={6} right={6} zIndex={1} spacing={0.5}>
        {note.isPinned && (
          <PinIcon titleAccess="Pinned" sx={{ fontSize: 16, color: 'text.secondary', rotate: '30deg' }} />
        )}
        {isSelected !== undefined && (
          <Box
            aria-hidden
            sx={{
              display: 'grid',
              placeItems: 'center',
              width: 22,
              height: 22,
              borderRadius: 999,
              border: 2,
              borderColor: 'primary.main',
              bgcolor: isSelected ? 'primary.main' : 'background.paper',
              color: 'primary.contrastText',
              transition: 'background-color 0.15s',
            }}
          >
            {isSelected && <CheckIcon sx={{ fontSize: 16 }} />}
          </Box>
        )}
      </Stack>
      <Box
        sx={{
          // While notes are picked, a press on anything in them picks them.
          pointerEvents: isSelected === undefined ? undefined : 'none',
          '& input': {
            width: 18,
            height: 18,
            position: 'absolute',
            left: 0,
            top: 3,
            m: 0,
            accentColor: ({ palette }) => palette.primary.main,
          },
          '& li:has(> input), & li:has(> p > input)': {
            position: 'relative',
            listStyle: 'none',
            ml: '-1.4em',
            pl: '26px',
          },
          '& > div :is(h1, h2, h3, h4, h5, h6)': { fontSize: '1rem', my: '0.4em' },
          '& > div h1': { fontSize: '1.25rem' },
          '& > div h2': { fontSize: '1.125rem' },
          '& > div :is(ul, ol)': { pl: '1.4em', my: '0.4em' },
          '& > div p': { my: '0.5em' },
          '& > div > :first-of-type': { mt: 0 },
          '& > div > :last-child': { mb: 0 },
        }}
      >
        {note.content.trim() ? (
          <MarkdownPreview
            markdown={note.content}
            fontSize="0.9375rem"
            onTask={(index, isDone) => onTask(note, index, isDone)}
          />
        ) : (
          <Typography color="text.secondary">Empty note</Typography>
        )}
      </Box>
    </>
  );
}

// Only the note itself matters, as the function does the same every time.
export default memo(NoteCard, (a, b) => a.note === b.note && a.isSelected === b.isSelected);
