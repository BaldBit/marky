import { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import { unifiedMergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { codeMirrorTheme } from './theme/codeMirror';

type Props = { before: string; after: string };

/** Shows two texts as one, with what was removed and added between them. */
export default function TextDiff({ before, after }: Props) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const view = new EditorView({
      parent: container.current!,
      doc: after,
      extensions: [
        codeMirrorTheme,
        EditorView.lineWrapping,
        EditorView.editable.of(false),
        EditorState.readOnly.of(true),
        unifiedMergeView({ original: before, mergeControls: false }),
      ],
    });
    return () => view.destroy();
  }, [before, after]);

  return <Box ref={container} />;
}
