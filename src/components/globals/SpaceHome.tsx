import { Box, Stack, Typography } from '@mui/material';

import { Page, Space } from '@type/workspace.types';
import { readingColumn } from '@ui/theme';

import NewPageOptions, { ImportOption } from './NewPageOptions';
import PageLinks from './PageLinks';
import SpaceMenu from './SpaceMenu';

type Props = {
  space?: Space;
  isEmpty: boolean;
  recentPages: Page[];
  importOptions: ImportOption[];
};

/** What a space shows while none of its pages is open. */
export default function SpaceHome({ space, isEmpty, recentPages, importOptions }: Props) {
  return (
    <Box height="100%" overflow="auto" sx={{ px: readingColumn, py: { xs: 3, md: 7 } }}>
      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1} mb={1}>
        <Typography variant="h1" minWidth={0} sx={{ overflowWrap: 'anywhere' }}>
          {space?.name ?? 'There are no spaces yet'}
        </Typography>
        {space && <SpaceMenu key={space.id} space={space} />}
      </Stack>
      {!space && (
        <Typography color="text.secondary">
          A space holds pages about one subject. Open the space list in the sidebar to create one.
        </Typography>
      )}
      {space && isEmpty && (
        <>
          <Typography color="text.secondary" mb={4} maxWidth={560}>
            This space is empty. Pick how to make its first page. Everything you write stays in this browser.
          </Typography>
          <NewPageOptions spaceId={space.id} importOptions={importOptions} />
        </>
      )}
      {!!recentPages.length && (
        <Box mt={5} mx={-1.5}>
          <PageLinks title="Recently opened" pages={recentPages} />
        </Box>
      )}
    </Box>
  );
}
