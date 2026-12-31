import { Box, Typography } from '@mui/material';

import { useStore } from '@store';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { getPath } from '@utils/pageTree';
import NavRow from '@ui/NavRow';
import PageIcon from '@ui/PageIcon';
import { tint } from '@ui/theme';

type Props = { title: string; pages: Page[]; currentPageId?: string };

/** A titled list of links to pages from any space. */
export default function PageLinks({ title, pages, currentPageId }: Props) {
  const data = useStore();

  if (!pages.length) return null;

  return (
    <Box component="nav" aria-label={title} mb={2}>
      <Typography variant="body2" fontWeight={600} px={1.5} mb={0.5} sx={{ opacity: 0.8 }}>
        {title}
      </Typography>
      {pages.map((page) => (
        <NavRow
          key={page.id}
          href={pageUrl(page.id)}
          title={`${getPath(data, page)} / ${getTitle(page)}`}
          aria-current={page.id === currentPageId ? 'page' : undefined}
          // The page itself is marked in the tree.
          sx={{ '&[aria-current="page"]': { color: 'inherit', backgroundColor: tint(10) } }}
        >
          <Typography component="span" noWrap sx={{ font: 'inherit' }}>
            <PageIcon icon={page.icon} />
            {getTitle(page)}
          </Typography>
        </NavRow>
      ))}
    </Box>
  );
}
