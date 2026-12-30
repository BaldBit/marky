import { useState } from 'react';
import { Box, Button, Stack } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { TRASH_URL } from '@hooks/useRoute';
import { isLive } from '@utils/pageTree';
import Message from '@ui/Message';

import LinkedFrom from './LinkedFrom';
import MDEditor from './MDEditor';
import PageHeader from './PageHeader';

type Props = { pageId: string; onOpenTag: (tag: string) => void };

export default function PageView({ pageId, onOpenTag }: Props) {
  const { spaces, pages } = useStore();
  const page = pages.find((item) => item.id === pageId);

  if (page && isLive({ spaces, pages }, page)) return <LivePage page={page} onOpenTag={onOpenTag} />;

  return (
    <Stack height="100%" justifyContent="center" alignItems="center" spacing={2}>
      <Message
        image="./empty_files_hero.svg"
        message={page ? 'This page is in the trash' : 'This page does not exist, or was deleted for good'}
      />
      {page && <Button href={TRASH_URL}>Open trash</Button>}
    </Stack>
  );
}

function LivePage({ page, onOpenTag }: { page: OpenPage; onOpenTag: Props['onOpenTag'] }) {
  // Decided once, so that the focus does not move while the first words are typed.
  const [isNew] = useState(!page.title && !page.content);

  return (
    <Stack height="100%">
      <PageHeader page={page} isNew={isNew} onOpenTag={onOpenTag} />
      <LinkedFrom pageId={page.id} />
      <Box minHeight={0} flexGrow={1}>
        <MDEditor key={page.loads} page={page} autoFocus={!isNew} />
      </Box>
    </Stack>
  );
}
