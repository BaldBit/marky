import { ReactNode, useEffect, useState } from 'react';
import { Badge, Box, Drawer, IconButton, Stack, Theme, useMediaQuery } from '@mui/material';
import MenuIcon from '@mui/icons-material/MenuRounded';

import { useCloud } from '@hooks/useCloud';
import Logo from '@ui/Logo';
import { SIDEBAR_WIDTH } from '@ui/theme';

type Props = {
  sidebar: ReactNode;
  /** Shown at the end of the bar that small screens have. */
  topBarAction: ReactNode;
  /** The drawer closes when this changes. */
  location: string;
  /** Hides everything around the page. */
  isFocused: boolean;
  children: ReactNode;
};

/** A frame in the colors of the theme with the page as a sheet on it. The sidebar is part of the frame, or a drawer on small screens. */
export default function Shell({ sidebar, topBarAction, location, isFocused, children }: Props) {
  const isWide = useMediaQuery<Theme>((theme) => theme.breakpoints.up('md'), { noSsr: true });
  const [isOpen, setIsOpen] = useState(false);
  const { cloud, hasProblem } = useCloud();

  useEffect(() => setIsOpen(false), [location, isWide]);

  return (
    <Stack
      direction={{ md: 'row' }}
      height="100%"
      color="common.white"
      sx={{ background: ({ colors }) => colors.frame }}
    >
      {!isWide && !isFocused && (
        <Stack component="header" direction="row" alignItems="center" spacing={0.5} px={1} height={56} flexShrink={0}>
          <IconButton
            color="inherit"
            aria-label={hasProblem ? `Open the sidebar, ${cloud?.service.name} is not syncing` : 'Open the sidebar'}
            onClick={() => setIsOpen(true)}
          >
            <Badge color="warning" variant="dot" invisible={!hasProblem}>
              <MenuIcon />
            </Badge>
          </IconButton>
          <Logo />
          <Box flexGrow={1} />
          {topBarAction}
        </Stack>
      )}
      <Drawer
        variant={isWide && !isFocused ? 'permanent' : 'temporary'}
        open={!isFocused && (isWide || isOpen)}
        onClose={() => setIsOpen(false)}
        // Also closes for the page that is already open.
        onClick={(event) => (event.target as Element).closest('a') && setIsOpen(false)}
        // Files can be dropped while it is closed.
        ModalProps={{ keepMounted: true }}
        PaperProps={{
          sx: {
            position: { md: 'static' },
            width: { xs: 'min(320px, 86vw)', md: SIDEBAR_WIDTH },
            border: 0,
            color: 'common.white',
            // Beside the page it shows the frame behind it, so that a gradient goes on around the page.
            background: ({ colors }) => (isWide ? 'none' : colors.frame),
          },
        }}
        sx={{ height: { md: '100%' }, flexShrink: 0 }}
      >
        {sidebar}
      </Drawer>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          minHeight: 0,
          m: isFocused ? 0 : { md: '8px 8px 8px 0' },
          borderRadius: isFocused ? 0 : { xs: '18px 18px 0 0', md: '18px' },
          overflow: 'hidden',
          color: 'text.primary',
          backgroundColor: 'background.paper',
        }}
      >
        {children}
      </Box>
    </Stack>
  );
}
