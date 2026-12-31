import { Box, InputBase } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { readingColumn } from '@ui/theme';

import LinkedFrom from './LinkedFrom';
import PageDetails from './PageDetails';
import PageLook, { PageCover } from './PageLook';

type Props = { page: OpenPage; isNew: boolean; onOpenTag: (tag: string) => void };

export default function PageHeader({ page, isNew, onOpenTag }: Props) {
  const { workspace } = useStore();

  return (
    <PageCover page={page}>
      <Box sx={{ px: readingColumn, pt: { xs: 1.5, md: 3 }, pb: 2 }}>
        <PageLook page={page}>
          <InputBase
            // Long titles wrap, but have no line breaks of their own.
            multiline
            fullWidth
            value={page.title}
            placeholder="Untitled"
            autoFocus={isNew}
            onChange={(event) => workspace.editPage(page.id, { title: event.target.value.replace(/\s*\n\s*/g, ' ') })}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            inputProps={{ 'aria-label': 'Page title' }}
            sx={{ typography: 'h1', fontSize: { xs: '1.75rem', md: '2.25rem' }, p: 0, mb: 1 }}
          />
        </PageLook>
        <PageDetails page={page} onOpenTag={onOpenTag} />
        <LinkedFrom page={page} />
      </Box>
    </PageCover>
  );
}
