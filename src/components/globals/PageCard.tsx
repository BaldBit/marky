import { Box, Link, Typography } from '@mui/material';

import { useCover } from '@hooks/useCover';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { toPlainText } from '@utils/search';
import { tint } from '@ui/theme';

/** A page as a card, with its cover, icon and first words. */
export default function PageCard({ page }: { page: Page }) {
  const { background } = useCover(page.cover);
  const start = page.lock ? 'Locked' : toPlainText(page.content.slice(0, 600)).slice(0, 120);

  return (
    <Link
      href={pageUrl(page.id)}
      color="inherit"
      underline="none"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: 'background.paper',
        transition: 'transform 0.2s, box-shadow 0.2s',
        '@media (hover: hover)': {
          '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 8px 20px rgba(0, 0, 0, 0.12)' },
        },
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          height: 64,
          color: 'primary.main',
          backgroundColor: tint(12),
          backgroundImage: background || undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
      <Box px={1.75} pb={1.75} pt={page.icon ? 0 : 1.5} minWidth={0}>
        {page.icon && (
          <Box aria-hidden sx={{ fontSize: '1.75rem', lineHeight: 1, mt: '-0.55em', mb: 0.75 }}>
            {page.icon}
          </Box>
        )}
        <Typography noWrap fontWeight={700}>
          {getTitle(page)}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            overflowWrap: 'anywhere',
          }}
        >
          {start || 'Empty page'}
        </Typography>
      </Box>
    </Link>
  );
}
