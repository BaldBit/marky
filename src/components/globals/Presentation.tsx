import { useEffect, useMemo, useState } from 'react';
import { Box, Button, Dialog, keyframes, Stack, Typography } from '@mui/material';

import { useWrittenOut } from '@hooks/useWrittenOut';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { EASE_OUT } from '@utils/motion';
import { toSlides } from '@utils/slides';
import MarkdownPreview from '@ui/MarkdownPreview';
import PageIcon from '@ui/PageIcon';

const arrive = keyframes({ from: { opacity: 0, transform: 'translateX(var(--from))' } });

type Props = { page: Page; onClose: () => void };

/** Shows a page as slides on the whole screen: its title, and then a slide for every large heading. */
export default function Presentation({ page, onClose }: Props) {
  const markdown = useWrittenOut(page);
  // What is presented does not change in the middle of it.
  const slides = useMemo(() => toSlides(markdown), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const [isBack, setIsBack] = useState(false);
  const last = slides.length;
  const go = (by: number) => {
    setIsBack(by < 0);
    setIndex((current) => Math.min(last, Math.max(0, current + by)));
  };

  useEffect(() => {
    let wasFull = false;
    // Not every browser allows it. The slides then only fill the window.
    document.documentElement.requestFullscreen?.().catch(() => undefined);
    // Escape leaves the full screen, without telling the page about the key.
    const handleFullscreen = () => {
      if (document.fullscreenElement) wasFull = true;
      else if (wasFull) onClose();
    };
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreen);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const isOnButton = !!(event.target as Element).closest('button, a, summary');
    if (['ArrowRight', 'PageDown'].includes(event.key) || (event.key === ' ' && !isOnButton)) go(1);
    else if (['ArrowLeft', 'PageUp'].includes(event.key)) go(-1);
    else return;
    event.preventDefault();
  };

  return (
    <Dialog
      open
      fullScreen
      onClose={onClose}
      onKeyDown={handleKeyDown}
      aria-label={`Presentation of ${getTitle(page)}`}
      PaperProps={{ sx: { backgroundColor: 'background.paper' } }}
    >
      <Box
        key={index}
        flexGrow={1}
        minHeight={0}
        overflow="auto"
        display="flex"
        sx={{ px: 'max(24px, 8vw)', py: 'max(24px, 6vh)' }}
      >
        {/* Centers what fits, and scrolls from the top what does not. */}
        <Box
          m="auto"
          width="100%"
          maxWidth={1200}
          sx={{ '--from': isBack ? '-48px' : '48px', animation: `${arrive} 0.35s ${EASE_OUT}` }}
        >
          {index === 0 ? (
            <Typography component="h1" fontWeight={700} fontSize="clamp(2rem, 7vw, 5rem)" lineHeight={1.15}>
              <PageIcon icon={page.icon} />
              {getTitle(page)}
            </Typography>
          ) : (
            <MarkdownPreview markdown={slides[index - 1]} fontSize="clamp(1.125rem, 2.2vw, 1.875rem)" />
          )}
        </Box>
      </Box>
      <Stack direction="row" alignItems="center" spacing={1} p={1.5} borderTop={1} borderColor="divider">
        <Button variant="text" color="inherit" onClick={onClose}>
          Stop presenting
        </Button>
        <Box flexGrow={1} />
        <Typography role="status" variant="body2" color="text.secondary">
          {index + 1} of {last + 1}
        </Typography>
        <Button variant="outlined" disabled={index === 0} onClick={() => go(-1)}>
          Back
        </Button>
        <Button autoFocus disabled={index === last} onClick={() => go(1)}>
          Next
        </Button>
      </Stack>
    </Dialog>
  );
}
