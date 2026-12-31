import { useEffect, useRef, useState } from 'react';
import { Box, Paper, Popper, Typography } from '@mui/material';

import { useStore } from '@store';
import { getTitle } from '@utils/index';
import { findPageIds } from '@utils/links';
import { writeOutLists } from '@utils/pageLists';
import { getPath, isLive } from '@utils/pageTree';
import MarkdownPreview from '@ui/MarkdownPreview';
import PageIcon from '@ui/PageIcon';
import { dropIn } from '@ui/theme';

const OPEN_DELAY = 500;
/** Leaves time to move the pointer from the link to the preview. */
const CLOSE_DELAY = 250;
const MAX_LENGTH = 2500;

/** Only the start of a page fits. It is cut at the end of a block, so that what is left is still whole. */
const getStart = (content: string) => {
  if (content.length <= MAX_LENGTH) return content;
  const end = content.lastIndexOf('\n\n', MAX_LENGTH);
  return content.slice(0, end > 0 ? end : MAX_LENGTH);
};

/** Shows the start of a page while the pointer rests on a link to it. */
export default function LinkPreview() {
  const data = useStore();
  const [target, setTarget] = useState<{ id: string; link: HTMLElement } | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const findLink = (event: Event) => (event.target as Element).closest?.<HTMLElement>('main a[href*="#/page/"]');
    const close = (delay = 0) => {
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setTarget(null), delay);
    };
    const handleOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      if ((event.target as Element).closest?.('[data-link-preview]')) {
        clearTimeout(timeout.current);
        return;
      }
      const link = findLink(event);
      const [id] = link ? findPageIds(link.getAttribute('href')!) : [];
      if (!link || !id) return;
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setTarget({ id, link }), OPEN_DELAY);
    };
    const handleOut = (event: PointerEvent) => {
      if (findLink(event) || (event.target as Element).closest?.('[data-link-preview]')) close(CLOSE_DELAY);
    };
    const handleClose = () => close();

    document.addEventListener('pointerover', handleOver);
    document.addEventListener('pointerout', handleOut);
    document.addEventListener('pointerdown', handleClose);
    document.addEventListener('keydown', handleClose);
    window.addEventListener('hashchange', handleClose);
    return () => {
      clearTimeout(timeout.current);
      document.removeEventListener('pointerover', handleOver);
      document.removeEventListener('pointerout', handleOut);
      document.removeEventListener('pointerdown', handleClose);
      document.removeEventListener('keydown', handleClose);
      window.removeEventListener('hashchange', handleClose);
    };
  }, []);

  const page = target && data.pages.find((item) => item.id === target.id);
  // Editing can replace the link that was pointed at.
  if (!target?.link.isConnected || !page || !isLive(data, page)) return null;

  const isLocked = !!page.lock && !page.isUnlocked;
  return (
    <Popper open anchorEl={target.link} placement="bottom-start" sx={{ zIndex: 'tooltip' }}>
      <Paper
        data-link-preview
        elevation={8}
        sx={{
          width: 380,
          maxWidth: '90vw',
          maxHeight: 320,
          overflow: 'auto',
          animation: dropIn,
          my: 1,
          p: 2,
          border: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="body2" color="text.secondary" noWrap>
          {getPath(data, page)}
        </Typography>
        <Typography fontWeight={700} fontSize="1.125rem" mb={1} sx={{ overflowWrap: 'anywhere' }}>
          <PageIcon icon={page.icon} />
          {getTitle(page)}
        </Typography>
        {isLocked || !page.content.trim() ? (
          <Typography color="text.secondary">
            {isLocked ? 'This page is locked.' : 'This page has no text yet.'}
          </Typography>
        ) : (
          <Box sx={{ pointerEvents: 'none' }}>
            <MarkdownPreview markdown={getStart(writeOutLists(page.content, page, data))} fontSize="0.9375rem" />
          </Box>
        )}
      </Paper>
    </Popper>
  );
}
