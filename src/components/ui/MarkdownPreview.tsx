import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';

import { getImagePreview } from '@utils/images';
import { renderMarkdown } from '@utils/renderMarkdown';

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
      sx={{
        overflowWrap: 'anywhere',
        '& img': { maxWidth: '100%', height: 'auto' },
        '& table': { borderCollapse: 'collapse' },
        '& th, & td': { border: 1, borderColor: 'divider', px: 1, py: 0.5 },
        '& pre': { overflow: 'auto', p: 1.5, backgroundColor: 'grey.100' },
      }}
    />
  );
}
