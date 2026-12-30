import { useState } from 'react';
import { Breadcrumbs, Button, IconButton, InputBase, Link, Stack, Typography } from '@mui/material';
import HistoryIcon from '@mui/icons-material/History';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { pageUrl, spaceUrl } from '@hooks/useRoute';
import { exportPage } from '@utils/exportFiles';
import { getTitle } from '@utils/index';
import { getAncestors } from '@utils/pageTree';
import { ExportIcon } from '@ui/icons/ExportIcon';

import CopyButton from './CopyButton';
import HistoryDialog from './HistoryDialog';
import PageDetails from './PageDetails';
import SaveStatus from './SaveStatus';

type Props = { page: OpenPage; isNew: boolean; onOpenTag: (tag: string) => void };

export default function PageHeader({ page, isNew, onOpenTag }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const space = spaces.find((item) => item.id === page.spaceId);

  return (
    <Stack spacing={0.5} p={2} sx={{ backgroundColor: (theme) => theme.palette.grey[100] }}>
      <Breadcrumbs maxItems={5}>
        <Link href={spaceUrl(page.spaceId)} underline="hover" color="inherit">
          {space?.name}
        </Link>
        {getAncestors(pages, page).map((ancestor) => (
          <Link key={ancestor.id} href={pageUrl(ancestor.id)} underline="hover" color="inherit">
            {getTitle(ancestor)}
          </Link>
        ))}
        <Typography color="text.primary">{getTitle(page)}</Typography>
      </Breadcrumbs>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ '& > button': { flexShrink: 0 } }}>
        <InputBase
          value={page.title}
          placeholder="Untitled"
          autoFocus={isNew}
          onChange={(event) => workspace.editPage(page.id, { title: event.target.value })}
          inputProps={{ 'aria-label': 'Page title' }}
          sx={{
            flexGrow: 1,
            minWidth: 0,
            typography: 'h4',
            fontWeight: 500,
            color: (theme) => theme.palette.primary.darker,
            '& input': { p: 0, height: '1.3em', textOverflow: 'ellipsis' },
          }}
        />
        <IconButton
          size="small"
          aria-label="Favourite"
          aria-pressed={!!page.isFavourite}
          title={page.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
          onClick={() => workspace.updateDetails(page.id, { isFavourite: !page.isFavourite })}
        >
          {page.isFavourite ? <StarIcon color="primary" /> : <StarBorderIcon />}
        </IconButton>
        <IconButton size="small" aria-label="History" title="History" onClick={() => setIsHistoryOpen(true)}>
          <HistoryIcon />
        </IconButton>
        <SaveStatus />
        <CopyButton content={page.content} />
        <Button color="secondary" startIcon={<ExportIcon />} onClick={() => exportPage(page)}>
          Export
        </Button>
      </Stack>
      <PageDetails page={page} onOpenTag={onOpenTag} />
      {isHistoryOpen && <HistoryDialog page={page} onClose={() => setIsHistoryOpen(false)} />}
    </Stack>
  );
}
