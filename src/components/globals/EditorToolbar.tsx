import { ReactNode, useEffect } from 'react';
import { usePublisher, viewMode$ } from '@mdxeditor/editor';
import { Box, Button, Typography } from '@mui/material';

import { useEditorView } from '@hooks/useEditorView';

type Props = { children: ReactNode };

/** Shows the formatting tools, and switches between formatted text and its Markdown. */
export default function EditorToolbar({ children }: Props) {
  const { isMarkdown, setIsMarkdown } = useEditorView();
  const setViewMode = usePublisher(viewMode$);

  useEffect(() => setViewMode(isMarkdown ? 'source' : 'rich-text'), [isMarkdown, setViewMode]);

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
        onClick={() => setIsMarkdown(!isMarkdown)}
        // On small screens it would be past the end of the tools, so it is in the page's menu.
        sx={{ display: { xs: isMarkdown ? 'inline-flex' : 'none', sm: 'inline-flex' } }}
      >
        {isMarkdown ? 'Back to formatted text' : 'Edit as Markdown'}
      </Button>
    </>
  );
}
