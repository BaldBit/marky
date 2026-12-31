import { Box, ButtonBase } from '@mui/material';

import { NOTE_PAPERS } from '@utils/noteBoard';

type Props = { color?: string; onChange: (color?: string) => void };

/** Picks the color of a note or group. */
export default function NoteColors({ color, onChange }: Props) {
  return (
    <Box role="group" aria-label="Color" display="flex" flexWrap="wrap">
      {[['', { label: 'No color', color: '' }] as const, ...Object.entries(NOTE_PAPERS)].map(([name, paper]) => (
        <ButtonBase
          key={name}
          aria-label={paper.label}
          aria-pressed={(color ?? '') === name}
          title={paper.label}
          onClick={() => onChange(name || undefined)}
          sx={{
            width: 32,
            height: 32,
            borderRadius: 999,
            '@media (pointer: coarse)': { width: 40, height: 40 },
            '&::before': {
              content: '""',
              width: 20,
              height: 20,
              borderRadius: 999,
              border: 1,
              borderColor: 'divider',
              bgcolor: paper.color || 'background.paper',
              transition: 'box-shadow 0.15s',
            },
            '&:hover::before': { boxShadow: ({ palette }) => `0 0 0 3px ${palette.divider}` },
            '&[aria-pressed="true"]::before': {
              boxShadow: ({ palette }) => `0 0 0 2px ${palette.background.paper}, 0 0 0 4px ${palette.primary.main}`,
            },
          }}
        />
      ))}
    </Box>
  );
}
