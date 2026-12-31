import { MouseEvent, useEffect, useRef } from 'react';
import { Box, useTheme } from '@mui/material';

import { renderDiagram } from '@utils/diagrams';
import { getImagePreview } from '@utils/images';
import { findDiagrams, renderMarkdown } from '@utils/renderMarkdown';

import { documentStyles } from './theme';

const CHECKBOX = 'input[type="checkbox"]';

type Props = {
  markdown: string;
  /** Opens the collapsible sections, for where they cannot be clicked. */
  isExpanded?: boolean;
  fontSize?: string;
  /** Called once the images and diagrams are there as well. */
  onReady?: () => void;
  /** Called when a checkbox is pressed, with its number from the top. Without it, they only show their state. */
  onTask?: (index: number, isDone: boolean) => void;
};

/** Shows markdown as it reads, without an editor. */
export default function MarkdownPreview({ markdown, isExpanded, fontSize, onReady, onTask }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const isLive = !!onTask;
  const isDark = useTheme().palette.mode === 'dark';

  useEffect(() => {
    const content = renderMarkdown(markdown);
    if (isExpanded) content.querySelectorAll('details').forEach((section) => (section.open = true));
    if (isLive) {
      content.querySelectorAll<HTMLInputElement>(CHECKBOX).forEach((checkbox) => {
        checkbox.disabled = false;
        checkbox.setAttribute('aria-label', checkbox.closest('li')?.textContent?.trim() || 'Task');
      });
      content.querySelectorAll<HTMLAnchorElement>('a[href^="http"]').forEach((link) => {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });
    }
    const images = Array.from(content.querySelectorAll('img'), async (image) => {
      image.src = await getImagePreview(image.getAttribute('src') ?? '');
      await image.decode();
    });
    const diagrams = findDiagrams(content).map(({ block, code }) =>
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

    let isCurrent = true;
    // One image that does not load is no reason to wait forever.
    Promise.allSettled([...images, ...diagrams]).then(() => isCurrent && onReady?.());
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markdown, isDark, isExpanded, isLive]);

  const handleOnClick = ({ target }: MouseEvent) => {
    if (!(target instanceof HTMLInputElement) || !target.matches(CHECKBOX)) return;
    onTask?.(Array.from(container.current!.querySelectorAll(CHECKBOX)).indexOf(target), target.checked);
  };

  return (
    <Box
      ref={container}
      onClick={handleOnClick}
      sx={(theme) => ({
        ...documentStyles(theme),
        ...(fontSize && { fontSize }),
        '& table': { borderCollapse: 'collapse' },
        '& th, & td': { border: `1px solid ${theme.palette.divider}`, padding: '4px 8px' },
        '& pre': { overflow: 'auto', padding: 12, borderRadius: 8, backgroundColor: 'var(--code-background)' },
      })}
    />
  );
}
