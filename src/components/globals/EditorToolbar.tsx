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
        // On small screens it would be past the end of the tools, so it is in the View menu.
        sx={{
          display: { xs: isMarkdown ? 'inline-flex' : 'none', sm: 'inline-flex' },
          // Stays in sight when the tools do not fit, as beside the comments.
          position: 'sticky',
          right: 0,
          bgcolor: 'background.paper',
          borderRadius: 0,
          // Covers the tools in the space at the end of the bar too.
          boxShadow: ({ palette }) => `12px 0 0 ${palette.background.paper}`,
          '&:hover': {
            bgcolor: 'background.paper',
            boxShadow: ({ palette }) => `12px 0 0 ${palette.background.paper}`,
            textDecoration: 'underline',
          },
        }}
      >
        {isMarkdown ? 'Back to formatted text' : 'Edit as Markdown'}
      </Button>
    </>
  );
}
