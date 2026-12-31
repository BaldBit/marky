import { useMemo, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { EditorViewContext } from '@hooks/useEditorView';
import { TRASH_URL } from '@hooks/useRoute';
import { isLive } from '@utils/pageTree';

import MDEditor from './MDEditor';
import PageBar from './PageBar';
import PageHeader from './PageHeader';

type Props = { pageId: string; onOpenTag: (tag: string) => void };

export default function PageView({ pageId, onOpenTag }: Props) {
  const { spaces, pages } = useStore();
  const page = pages.find((item) => item.id === pageId);

  if (page && isLive({ spaces, pages }, page)) return <LivePage page={page} onOpenTag={onOpenTag} />;

  return (
    <Stack height="100%" justifyContent="center" alignItems="center" textAlign="center" spacing={2} p={3}>
      <img src="./empty_files_hero.svg" alt="" width={180} height={180} />
      <Typography variant="h6" component="h1">
        {page ? 'This page is in the trash' : 'This page does not exist, or was deleted for good'}
      </Typography>
      {page && <Button href={TRASH_URL}>Open trash</Button>}
    </Stack>
  );
}

function LivePage({ page, onOpenTag }: { page: OpenPage; onOpenTag: Props['onOpenTag'] }) {
  // Decided once, so that the focus does not move while the first words are typed.
  const [isNew] = useState(!page.title && !page.content);

  const [isMarkdown, setIsMarkdown] = useState(false);
  const editorView = useMemo(() => ({ isMarkdown, setIsMarkdown }), [isMarkdown]);

  return (
    <EditorViewContext.Provider value={editorView}>
      <Stack height="100%">
        <PageBar page={page} />
        {/* The padding keeps the line with the cursor from scrolling under the toolbar. */}
        <Box minHeight={0} flexGrow={1} overflow="auto" sx={{ scrollPaddingTop: 64 }}>
          <PageHeader page={page} isNew={isNew} onOpenTag={onOpenTag} />
          <MDEditor key={page.loads} page={page} autoFocus={!isNew} />
        </Box>
      </Stack>
    </EditorViewContext.Provider>
  );
}
