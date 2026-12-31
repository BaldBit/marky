import { useEffect, useRef } from 'react';
import { Box, useTheme } from '@mui/material';

import { renderDiagram } from '@utils/diagrams';
import { getImagePreview } from '@utils/images';
import { findDiagrams, renderMarkdown } from '@utils/renderMarkdown';

import { documentStyles } from './theme';

type Props = { markdown: string };

/** Shows markdown as it reads, without an editor. */
export default function MarkdownPreview({ markdown }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const isDark = useTheme().palette.mode === 'dark';

  useEffect(() => {
    const content = renderMarkdown(markdown);
    content.querySelectorAll('img').forEach(async (image) => {
      image.src = await getImagePreview(image.getAttribute('src') ?? '');
    });
    findDiagrams(content).forEach(({ block, code }) =>
      renderDiagram(code, isDark).then(
        (svg) => {
          const diagram = document.createElement('div');
          diagram.innerHTML = svg;
          block.replaceWith(diagram);
        },
        // One with a mistake stays text.
        () => undefined
      )
    );
    container.current!.replaceChildren(content);
  }, [markdown, isDark]);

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
