import { ReactNode } from 'react';
import { Box, Grow, IconButton, Stack, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/CloseRounded';

import { getRaisedColor, PANEL_WIDTHS, READING_WIDTH } from '@ui/theme';

/** Between a card and what is around it. */
const GAP = 16;
/** The toolbar stays above the cards. */
const TOOLBAR = 45;
/** Between a card and the text, with room for the handle that moves blocks. */
const TEXT_GAP = 36;

type Props = {
  side: 'left' | 'right';
  title: string;
  isShown: boolean;
  onHide: () => void;
  children: ReactNode;
};

/**
 * A card that floats beside the text, below the toolbar, and stays in sight while the page scrolls. Small screens have
 * no room there, so it floats at the bottom of the screen instead.
 */
export default function SidePanel({ side, title, isShown, onHide, children }: Props) {
  const width = PANEL_WIDTHS[side];

  return (
    // As high as the text, so that the card can move along with it. Clicks next to the card go to the text.
    <Box
      sx={{
        position: { md: 'absolute' },
        zIndex: 1,
        top: TOOLBAR + GAP,
        bottom: GAP,
        [side]: `max(${GAP}px, calc(50% - ${READING_WIDTH / 2 + TEXT_GAP + width}px))`,
        width: { md: width },
        pointerEvents: 'none',
      }}
    >
      {/* It stays for the next page, so it does not appear again there. */}
      <Grow in={isShown} appear={false} unmountOnExit timeout={{ enter: 280, exit: 180 }}>
        <Stack
          component={side === 'left' ? 'nav' : 'aside'}
          aria-label={title}
          sx={{
            // On small screens this is relative to the screen part that the page is in, which does not scroll.
            position: { xs: 'absolute', md: 'sticky' },
            zIndex: { xs: 3, md: 'auto' },
            top: { md: TOOLBAR + GAP },
            left: { xs: 12, md: 'auto' },
            right: { xs: 12, md: 'auto' },
            bottom: { xs: 12, md: 'auto' },
            maxHeight: { xs: '45%', md: `calc(100vh - ${68 + TOOLBAR + 2 * GAP}px)` },
            transformOrigin: { xs: 'bottom', md: `${side} top` },
            pointerEvents: 'auto',
            border: 1,
            borderColor: 'divider',
            borderRadius: '16px',
            bgcolor: ({ palette }) => getRaisedColor(palette.mode),
            boxShadow: '0 6px 24px rgba(0, 0, 0, 0.14)',
          }}
        >
          <Stack direction="row" alignItems="center" pl={2} pr={1} minHeight={48} flexShrink={0}>
            <Typography component="h2" fontWeight={700} flexGrow={1}>
              {title}
            </Typography>
            <IconButton size="small" aria-label={`Hide ${title.toLowerCase()}`} title="Hide" onClick={onHide}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>
          <Box minHeight={0} overflow="auto" px={side === 'left' ? 1 : 2} pb={1.5}>
            {children}
          </Box>
        </Stack>
      </Grow>
    </Box>
  );
}
