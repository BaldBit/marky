import { ReactNode } from 'react';
import { useCellValue, usePublisher, viewMode$ } from '@mdxeditor/editor';
import { Box, Button, Typography } from '@mui/material';

type Props = { children: ReactNode };

/** Shows the formatting tools, and switches between formatted text and its Markdown. */
export default function EditorToolbar({ children }: Props) {
  const isMarkdown = useCellValue(viewMode$) === 'source';
  const setViewMode = usePublisher(viewMode$);

  return (
    <>
      {isMarkdown ? (
        <Typography variant="body2" color="text.secondary">
          Editing as Markdown
        </Typography>
      ) : (
        children
      )}
      <Box flexGrow={1} />
      <Button
        variant="text"
        size="small"
        color="inherit"
        onClick={() => setViewMode(isMarkdown ? 'rich-text' : 'source')}
      >
        {isMarkdown ? 'Back to formatted text' : 'Edit as Markdown'}
      </Button>
    </>
  );
}
