import { useMemo, useState } from 'react';
import { Autocomplete, Chip, SxProps, TextField, Theme } from '@mui/material';

import { useStore } from '@store';
import { getTags, normalizeTags } from '@utils/tags';

type Props = {
  tags: string[];
  onChange: (tags: string[]) => void;
  /** Called when a tag is pressed. */
  onOpenTag?: (tag: string) => void;
  /** Makes it look like the other fields of a dialog. */
  label?: string;
  autoFocus?: boolean;
  sx?: SxProps<Theme>;
};

/** Picks tags from those in use, or adds new ones. */
export default function TagInput({ tags, onChange, onOpenTag, label, autoFocus, sx }: Props) {
  const { pages } = useStore();
  const [typed, setTyped] = useState('');
  const allTags = useMemo(() => getTags(pages), [pages]);

  const setTags = (newTags: string[]) => {
    setTyped('');
    onChange(normalizeTags(newTags));
  };

  return (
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
              {...(onOpenTag && { title: 'Find pages with this tag', onClick: () => onOpenTag(tag) })}
            />
          );
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          {...(label
            ? { label, autoFocus, InputLabelProps: { ...params.InputLabelProps, shrink: true } }
            : { variant: 'standard', InputProps: { ...params.InputProps, disableUnderline: true } })}
          placeholder="Add a tag"
          inputProps={{ ...params.inputProps, 'aria-label': label ?? 'Tags' }}
        />
      )}
      sx={sx}
    />
  );
}
