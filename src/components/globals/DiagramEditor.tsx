import { useState } from 'react';
import { CodeBlockEditorProps, CodeMirrorEditor } from '@mdxeditor/editor';
import { Box, Button } from '@mui/material';

import { SAMPLE_DIAGRAM } from '@utils/diagrams';
import Diagram from '@ui/Diagram';

/** Shows a diagram in a page. Its text only shows while it is edited. */
export default function DiagramEditor(props: CodeBlockEditorProps) {
  // One that was just added is there to be changed.
  const [isEditing, setIsEditing] = useState(!props.code.trim() || props.code === SAMPLE_DIAGRAM);

  return (
    <Box contentEditable={false} sx={{ my: 2, border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
      <Box p={2}>
        <Diagram code={props.code} />
        <Box textAlign="right">
          <Button variant="text" size="small" onClick={() => setIsEditing(!isEditing)}>
            {isEditing ? 'Hide text' : 'Edit diagram'}
          </Button>
        </Box>
      </Box>
      {isEditing && <CodeMirrorEditor {...props} />}
    </Box>
  );
}
