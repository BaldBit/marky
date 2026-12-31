import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';

import { getImagePreview } from '@utils/images';
import { renderMarkdown } from '@utils/renderMarkdown';

import { documentStyles } from './theme';

type Props = { markdown: string };

/** Shows markdown as it reads, without an editor. */
export default function MarkdownPreview({ markdown }: Props) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const content = renderMarkdown(markdown);
    content.querySelectorAll('img').forEach(async (image) => {
      image.src = await getImagePreview(image.getAttribute('src') ?? '');
    });
    container.current!.replaceChildren(content);
  }, [markdown]);

  return (
    <Box
      ref={container}
      sx={(theme) => ({
        ...documentStyles(theme),
        '& table': { borderCollapse: 'collapse' },
        '& th, & td': { border: `1px solid ${theme.palette.divider}`, padding: '4px 8px' },
        '& pre': { overflow: 'auto', padding: 12, borderRadius: 8, backgroundColor: 'var(--code-background)' },
      })}
    />
  );
}
