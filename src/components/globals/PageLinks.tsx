import { ReactNode } from 'react';
import { Box, Link, Typography } from '@mui/material';

import { useStore } from '@store';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { getPath } from '@utils/pageTree';

type Props = { title: string; icon: ReactNode; pages: Page[]; currentPageId?: string };

/** A titled list of links to pages from any space. */
export default function PageLinks({ title, icon, pages, currentPageId }: Props) {
  const data = useStore();

  if (!pages.length) return null;

  return (
    <Box component="nav" aria-label={title} mb={2}>
      <Typography
        variant="body2"
        color="text.secondary"
        fontWeight={600}
        px={1}
        mb={0.5}
        display="flex"
        alignItems="center"
        gap={0.5}
      >
        {icon} {title}
      </Typography>
      {pages.map((page) => (
        <Link
          key={page.id}
          href={pageUrl(page.id)}
          color="inherit"
          underline="none"
          noWrap
          title={`${getPath(data, page)} / ${getTitle(page)}`}
          aria-current={page.id === currentPageId ? 'page' : undefined}
          sx={{
            display: 'block',
            px: 1,
            py: 0.75,
            borderRadius: 2,
            fontWeight: 600,
            '&:hover, &[aria-current]': { backgroundColor: (theme) => theme.palette.primary.light },
          }}
        >
          {getTitle(page)}
        </Link>
      ))}
    </Box>
  );
}
