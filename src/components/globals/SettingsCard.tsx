import { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';

import { tint } from '@ui/theme';

type Props = {
  icon: ReactNode;
  title: string;
  detail?: ReactNode;
  /** Beside the title, such as how it is doing. */
  badge?: string;
  isActive?: boolean;
  children?: ReactNode;
};

/** One thing that can be set, with what it is for. */
export default function SettingsCard({ icon, title, detail, badge, isActive, children }: Props) {
  return (
    <Stack
      component="section"
      direction="row"
      gap={2}
      p={2}
      borderRadius="14px"
      bgcolor={tint(4)}
      sx={{
        boxShadow: ({ palette }) =>
          `inset 0 0 0 ${isActive ? `2px ${palette.primary.main}` : `1px ${palette.divider}`}`,
        transition: 'box-shadow 0.2s',
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          width: 40,
          height: 40,
          borderRadius: '12px',
          color: isActive ? 'primary.contrastText' : 'primary.main',
          bgcolor: isActive ? 'primary.main' : tint(8),
        }}
      >
        {icon}
      </Box>
      <Stack flexGrow={1} minWidth={0} gap={1.5}>
        <div>
          <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={1}>
            <Typography component="h4" fontWeight={700}>
              {title}
            </Typography>
            {badge && (
              <Typography component="span" variant="body2" fontWeight={700} color="primary">
                {badge}
              </Typography>
            )}
          </Stack>
          {detail && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {detail}
            </Typography>
          )}
        </div>
        {children && (
          <Stack alignItems="flex-start" gap={1.5}>
            {children}
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}
