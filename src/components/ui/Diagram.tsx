import { useEffect, useState } from 'react';
import { Box, Typography, useTheme } from '@mui/material';

import { renderDiagram } from '@utils/diagrams';

const TYPING_DELAY = 300;

type Props = { code: string };

/** Draws a diagram from its text. While the text has a mistake, the last drawing stays. */
export default function Diagram({ code }: Props) {
  const isDark = useTheme().palette.mode === 'dark';
  const [svg, setSvg] = useState('');
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let isCurrent = true;
    const timeout = setTimeout(() => {
      if (!code.trim()) {
        setSvg('');
        setProblem('This diagram is empty.');
        return;
      }
      renderDiagram(code, isDark).then(
        (drawn) => {
          if (!isCurrent) return;
          setSvg(drawn);
          setProblem('');
        },
        (error) => isCurrent && setProblem(error instanceof Error ? error.message : 'This diagram has a mistake.')
      );
    }, TYPING_DELAY);

    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [code, isDark]);

  return (
    <>
      <Box
        role="img"
        aria-label="Diagram"
        // Made by the diagram tool in its strict mode, which keeps text as text.
        dangerouslySetInnerHTML={{ __html: svg }}
        sx={{ overflow: 'auto', textAlign: 'center', '& svg': { maxWidth: '100%', height: 'auto' } }}
      />
      {problem && (
        <Typography
          role="status"
          variant="body2"
          color="text.secondary"
          sx={{ p: 1, whiteSpace: 'pre-wrap', maxHeight: 120, overflow: 'auto' }}
        >
          {problem}
        </Typography>
      )}
    </>
  );
}
