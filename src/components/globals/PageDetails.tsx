import { useMemo, useState } from 'react';
import { Autocomplete, Chip, IconButton, Link, Stack, TextField, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { getTags, normalizeTags } from '@utils/tags';
import NameDialog from '@ui/NameDialog';

const formatDate = (time: number) => new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' });

type Props = { page: Page; onOpenTag: (tag: string) => void };

/** Shows the tags, dates and source of a page. The tags and source can be changed. */
export default function PageDetails({ page, onOpenTag }: Props) {
  const { pages, workspace } = useStore();
  const [typed, setTyped] = useState('');
  const [isEditingSource, setIsEditingSource] = useState(false);
  const allTags = useMemo(() => getTags(pages), [pages]);
  const { tags = [], source } = page;

  const setTags = (newTags: string[]) => {
    setTyped('');
    const normalized = normalizeTags(newTags);
    if (normalized.join() !== tags.join()) workspace.updateDetails(page.id, { tags: normalized });
  };

  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={2} rowGap={0.5}>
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
            placeholder="Add tag"
            inputProps={{ ...params.inputProps, 'aria-label': 'Tags' }}
            InputProps={{ ...params.InputProps, disableUnderline: true }}
          />
        )}
        sx={{ flex: '1 1 200px' }}
      />
      <Typography variant="body2" color="text.secondary" title={new Date(page.createdAt).toLocaleString()}>
        Created {formatDate(page.createdAt)}
      </Typography>
      <Typography variant="body2" color="text.secondary" title={new Date(page.updatedAt).toLocaleString()}>
        Updated {formatDate(page.updatedAt)}
      </Typography>
      <Stack direction="row" alignItems="center" minWidth={0} maxWidth={320}>
        <Typography variant="body2" color="text.secondary" noWrap title={source}>
          Source:{' '}
          {source && /^https?:\/\//i.test(source) ? (
            <Link href={source} target="_blank" rel="noopener noreferrer">
              {source.replace(/^https?:\/\/(www\.)?/i, '')}
            </Link>
          ) : (
            source ?? 'none'
          )}
        </Typography>
        <IconButton size="small" aria-label="Edit source" onClick={() => setIsEditingSource(true)}>
          <EditOutlinedIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Stack>
      {isEditingSource && (
        <NameDialog
          title="Source"
          label="Web address or description"
          confirmLabel="Save"
          initialName={source}
          isOptional
          onConfirm={(newSource) => workspace.updateDetails(page.id, { source: newSource || undefined })}
          onClose={() => setIsEditingSource(false)}
        />
      )}
    </Stack>
  );
}
