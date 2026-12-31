import { useMemo, useState } from 'react';
import { Autocomplete, Box, Chip, Link, Stack, TextField, Typography } from '@mui/material';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { getTags, normalizeTags } from '@utils/tags';

import StatusMenu from './StatusMenu';

const formatDate = (time: number) => new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' });

type Props = { page: Page; onOpenTag: (tag: string) => void };

/** Shows the tags of a page, when it last changed, and where it came from. The rest is in its menu. */
export default function PageDetails({ page, onOpenTag }: Props) {
  const { pages, workspace } = useStore();
  const [typed, setTyped] = useState('');
  const allTags = useMemo(() => getTags(pages), [pages]);
  const { tags = [], source } = page;

  const setTags = (newTags: string[]) => {
    setTyped('');
    const normalized = normalizeTags(newTags);
    if (normalized.join() !== tags.join()) workspace.updateDetails(page.id, { tags: normalized });
  };

  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={2} rowGap={0.25}>
      {page.isTemplate && (
        <Chip size="small" color="primary" variant="outlined" label="Template" title="Listed under New page" />
      )}
      <Box ml={-1.5}>
        <StatusMenu page={page} label="Status" text={page.status ? `Status: ${page.status}` : 'Add status'} />
      </Box>
      <Autocomplete
        multiple
        freeSolo
        disableClearable
        filterSelectedOptions
        size="small"
        options={allTags}
        value={tags}
        inputValue={typed}
        onChange={(_, newTags) => setTags(newTags)}
        onInputChange={(_, value) => (value.includes(',') ? setTags([...tags, ...value.split(',')]) : setTyped(value))}
        onBlur={() => typed.trim() && setTags([...tags, typed])}
        renderTags={(shown, getTagProps) =>
          shown.map((tag, index) => {
            const { key, ...props } = getTagProps({ index });
            return (
              <Chip
                key={key}
                {...props}
                size="small"
                label={tag}
                title="Find pages with this tag"
                onClick={() => onOpenTag(tag)}
              />
            );
          })
        }
        renderInput={(params) => (
          <TextField
            {...params}
            variant="standard"
            placeholder="Add a tag"
            inputProps={{ ...params.inputProps, 'aria-label': 'Tags' }}
            InputProps={{ ...params.InputProps, disableUnderline: true }}
          />
        )}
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
