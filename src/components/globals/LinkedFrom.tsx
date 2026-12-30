import { useMemo } from 'react';
import { Link, Stack, Typography } from '@mui/material';

import { useStore } from '@store';
import { pageUrl } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import { findPageIds } from '@utils/links';
import { getLivePages } from '@utils/pageTree';

type Props = { pageId: string };

/** Lists the pages that link to this one. */
export default function LinkedFrom({ pageId }: Props) {
  const { spaces, pages } = useStore();
  const linking = useMemo(
    () =>
      getLivePages({ spaces, pages }).filter(
        (page) => page.id !== pageId && findPageIds(page.content).includes(pageId)
      ),
    [spaces, pages, pageId]
  );

  if (!linking.length) return null;

  return (
    <Stack
      component="nav"
      aria-label="Linked from"
      direction="row"
      flexWrap="wrap"
      columnGap={1.5}
      px={2}
      pb={1}
      sx={{ backgroundColor: (theme) => theme.palette.grey[100], maxHeight: 72, overflow: 'auto', flexShrink: 0 }}
    >
      <Typography variant="body2" color="text.secondary">
        Linked from
      </Typography>
      {linking.map((page) => (
        <Link key={page.id} href={pageUrl(page.id)} variant="body2" underline="hover">
          {getTitle(page)}
        </Link>
      ))}
    </Stack>
  );
}
