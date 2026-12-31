import { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';

import { riseIn } from './theme';

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** Small pictures of what will be there. */
const DRAWINGS = {
  notes: (
    <>
      <rect className="soft" x="18" y="22" width="52" height="46" rx="8" transform="rotate(-6 44 45)" />
      <rect className="card" x="58" y="34" width="56" height="50" rx="8" />
      <path {...line} d="M70 50h32M70 62h22" />
      <rect className="soft" x="104" y="16" width="40" height="36" rx="8" transform="rotate(7 124 34)" />
    </>
  ),
  tasks: (
    <>
      <rect className="card" x="34" y="12" width="92" height="78" rx="10" />
      <path {...line} d="M50 33l5 5 9-10M50 55l5 5 9-10" />
      <rect {...line} x="50" y="69" width="12" height="12" rx="3" />
      <path {...line} className="faint" d="M76 34h34M76 56h26M76 75h30" />
    </>
  ),
  board: (
    <>
      <rect className="soft" x="16" y="14" width="38" height="74" rx="8" />
      <rect className="soft" x="61" y="14" width="38" height="74" rx="8" />
      <rect className="soft" x="106" y="14" width="38" height="74" rx="8" />
      <rect className="card" x="21" y="22" width="28" height="18" rx="4" />
      <rect className="card" x="21" y="45" width="28" height="18" rx="4" />
      <rect className="card" x="70" y="28" width="28" height="18" rx="4" transform="rotate(6 84 37)" />
    </>
  ),
  calendar: (
    <>
      <rect className="card" x="36" y="16" width="88" height="74" rx="10" />
      <path {...line} d="M36 36h88M58 10v12M102 10v12" />
      <path {...line} className="faint" d="M52 50h8M76 50h8M100 50h8M52 64h8M100 64h8M52 78h8M76 78h8" />
      <circle className="soft" cx="80" cy="64" r="9" />
    </>
  ),
  trash: (
    <>
      <path className="card" d="M54 34h52l-5 50a6 6 0 0 1-6 5H65a6 6 0 0 1-6-5Z" />
      <path {...line} d="M46 32h68M70 32v-8h20v8" />
      <path {...line} className="faint" d="M72 48l2 26M88 48l-2 26" />
    </>
  ),
};

type Props = {
  drawing: keyof typeof DRAWINGS;
  title: string;
  /** What to do next. */
  children: ReactNode;
  action?: ReactNode;
};

/** Fills a view that has nothing to show yet, and says how to begin. */
export default function EmptyState({ drawing, title, children, action }: Props) {
  return (
    <Stack alignItems="center" textAlign="center" py={{ xs: 5, md: 8 }} px={2} sx={{ animation: riseIn }}>
      <Box
        component="svg"
        viewBox="0 0 160 100"
        aria-hidden
        sx={{
          width: 200,
          mb: 2,
          color: 'primary.main',
          '& .soft': { fill: 'currentColor', opacity: 0.16 },
          '& .card': { fill: ({ palette }) => palette.background.paper, stroke: 'currentColor', strokeWidth: 3 },
          '& .faint': { opacity: 0.4 },
        }}
      >
        {DRAWINGS[drawing]}
      </Box>
      <Typography component="h2" fontWeight={700} fontSize="1.25rem">
        {title}
      </Typography>
      <Typography color="text.secondary" mt={0.5} mb={2.5} maxWidth={420}>
        {children}
      </Typography>
      {action}
    </Stack>
  );
}
