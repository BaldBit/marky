import { Box, Chip, Link, Stack, Typography } from '@mui/material';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';

import StatusMenu from './StatusMenu';
import TagInput from './TagInput';

const formatDate = (time: number) => new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' });

type Props = { page: Page; onOpenTag: (tag: string) => void };

/** Shows the tags of a page, when it last changed, and where it came from. The rest is in its menu. */
export default function PageDetails({ page, onOpenTag }: Props) {
  const { workspace } = useStore();
  const { tags = [], source } = page;

  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={2} rowGap={0.25}>
      {page.isTemplate && (
        <Chip size="small" color="primary" variant="outlined" label="Template" title="Listed under New page" />
      )}
      <Box ml={-1.5}>
        <StatusMenu page={page} label="Status" text={page.status ? `Status: ${page.status}` : 'Add status'} />
      </Box>
      <TagInput
        tags={tags}
        onChange={(newTags) => {
          if (newTags.join() !== tags.join()) workspace.updateDetails(page.id, { tags: newTags });
        }}
        onOpenTag={onOpenTag}
        sx={{ flex: { xs: '1 1 100%', sm: '1 1 200px' } }}
      />
      <Typography variant="body2" color="text.secondary" title={new Date(page.updatedAt).toLocaleString()}>
        Updated {formatDate(page.updatedAt)}
      </Typography>
      {source && (
        <Typography variant="body2" color="text.secondary" noWrap maxWidth={320} title={source}>
          Source:{' '}
          {/^https?:\/\//i.test(source) ? (
            <Link href={source} target="_blank" rel="noopener noreferrer">
              {source.replace(/^https?:\/\/(www\.)?/i, '')}
            </Link>
          ) : (
            source
          )}
        </Typography>
      )}
    </Stack>
  );
}
