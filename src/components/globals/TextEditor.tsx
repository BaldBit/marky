import { useRef } from 'react';
import { Button } from '@mui/material';

import { useEditorMode } from '@hooks/useEditorMode';

import MarkdownEditor from './MarkdownEditor';
import MDEditor from './MDEditor';

type Props = {
  content: string;
  autoFocus: boolean;
  spaceId: string;
  /** Left out for a note, which has fewer tools, and is as high as its text. */
  pageId?: string;
  mode: ReturnType<typeof useEditorMode>;
  onChange: (content: string) => void;
};

/** Edits a page or a note, as Markdown or as formatted text. Its key has to change when the content does from outside. */
export default function TextEditor({ content, mode, onChange, ...props }: Props) {
  const { isMarkdown, setIsMarkdown, onUnreadable } = mode;
  // Each editor only reads the text when it opens.
  const latest = useRef(content);
  const editorProps = {
    ...props,
    content: latest.current,
    onChange: (changed: string) => {
      latest.current = changed;
      onChange(changed);
    },
    action: (
      <Button
        variant="text"
        size="small"
        color="inherit"
        onClick={() => setIsMarkdown(!isMarkdown)}
        sx={{
          flexShrink: 0,
          // Pages have it in the View menu on small screens, where it would be past the end of the tools.
          ...(props.pageId && { display: { xs: 'none', sm: 'inline-flex' } }),
          // Stays in sight when the tools do not fit, and covers them in the space at the end of the bar too.
          ...(!isMarkdown && {
            position: 'sticky',
            right: 0,
            bgcolor: props.pageId ? 'background.paper' : 'var(--note-paper)',
            borderRadius: 0,
            '&, &:hover': {
              boxShadow: ({ palette }) => `12px 0 0 ${props.pageId ? palette.background.paper : 'var(--note-paper)'}`,
            },
            '&:hover': {
              bgcolor: props.pageId ? 'background.paper' : 'var(--note-paper)',
              textDecoration: 'underline',
            },
          }),
        }}
      >
        {isMarkdown ? 'Formatted' : 'Markdown'}
      </Button>
    ),
  };

  return isMarkdown ? <MarkdownEditor {...editorProps} /> : <MDEditor {...editorProps} onUnreadable={onUnreadable} />;
}
