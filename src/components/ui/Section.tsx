import { ReactNode } from 'react';
import { Stack, Typography } from '@mui/material';

/** A part of a dialog, with a heading. */
export default function Section({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return (
    <section>
      <Typography component="h3" fontWeight={700}>
        {title}
      </Typography>
      {detail && (
        <Typography variant="body2" color="text.secondary" mt={0.5}>
          {detail}
        </Typography>
      )}
      <Stack alignItems="flex-start" mt={1.5}>
        {children}
      </Stack>
    </section>
  );
}
