import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Box, GlobalStyles, ThemeProvider, Typography, useTheme } from '@mui/material';

import { useWrittenOut } from '@hooks/useWrittenOut';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import MarkdownPreview from '@ui/MarkdownPreview';
import PageIcon from '@ui/PageIcon';
import { createAppTheme } from '@ui/theme';

type Props = { page: Page; onClose: () => void };

/** Lays out a page for paper, and opens the browser's print dialog, which can also save it as a PDF. */
export default function PrintView({ page, onClose }: Props) {
  const markdown = useWrittenOut(page);
  const { name } = useTheme().colors;
  // Paper is always light.
  const theme = useMemo(() => createAppTheme(name, false), [name]);
  const hasPrinted = useRef(false);

  useEffect(() => {
    // The browser suggests the title of the document as the name of the file.
    const { title } = document;
    document.title = getTitle(page);
    window.addEventListener('afterprint', onClose);
    return () => {
      document.title = title;
      window.removeEventListener('afterprint', onClose);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOnReady = () => {
    if (hasPrinted.current) return;
    hasPrinted.current = true;
    window.print();
  };

  return createPortal(
    <ThemeProvider theme={theme}>
      <GlobalStyles
        styles={{
          '@media print': {
            'html, body': { height: 'auto !important', overflow: 'visible !important', background: '#fff !important' },
            'body > :not(.print-view)': { display: 'none !important' },
          },
        }}
      />
      <Box
        className="print-view"
        aria-hidden
        sx={{
          // Not shown on the screen, but there, so that images load.
          position: 'fixed',
          left: '-200vw',
          width: 760,
          colorScheme: 'light',
          color: 'text.primary',
          '--code-background': theme.colors.soft,
          '@media print': { position: 'static', width: 'auto' },
          '& h1, & h2, & h3, & h4': { breakAfter: 'avoid' },
          '& img, & svg, & tr, & blockquote': { breakInside: 'avoid' },
          '& pre': { whiteSpace: 'pre-wrap' },
          '& *': { printColorAdjust: 'exact' },
        }}
      >
        <Typography variant="h1" mb={3}>
          <PageIcon icon={page.icon} />
          {getTitle(page)}
        </Typography>
        <MarkdownPreview markdown={markdown} isExpanded onReady={handleOnReady} />
      </Box>
    </ThemeProvider>,
    document.body
  );
}
