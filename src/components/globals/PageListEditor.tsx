import { useMemo, useState } from 'react';
import { CodeBlockEditorProps, useCodeBlockEditorContext } from '@mdxeditor/editor';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

import { useStore } from '@store';
import { useEditorView } from '@hooks/useEditorView';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getStatuses } from '@utils/board';
import { count, getTitle } from '@utils/index';
import { describeRule, listPages, ListOrder, ListPlace, ListRule, parseRule, writeRule } from '@utils/pageLists';
import { getLivePages, getPath } from '@utils/pageTree';
import PageIcon from '@ui/PageIcon';
import { tint } from '@ui/theme';

import TagInput from './TagInput';

const MAX_SHOWN = 30;
const INDENT = 24;

/** Lists pages by a rule inside of a page, and keeps itself up to date. */
export default function PageListEditor({ code }: CodeBlockEditorProps) {
  const { spaces, pages } = useStore();
  const { pageId } = useEditorView();
  const { setCode } = useCodeBlockEditorContext();
  // One that was just added has no rule yet.
  const [isEditing, setIsEditing] = useState(!code.trim());
  const [showsAll, setShowsAll] = useState(false);
  const rule = useMemo(() => parseRule(code), [code]);
  const page = pages.find((item) => item.id === pageId);
  const listed = useMemo(() => (page ? listPages(rule, page, { spaces, pages }) : []), [rule, page, spaces, pages]);

  if (!page) return null;

  return (
    <Box
      contentEditable={false}
      sx={{ my: 2, border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', userSelect: 'none' }}
    >
      <Stack direction="row" alignItems="center" pl={2} pr={1} minHeight={44} bgcolor={tint(5)}>
        <Typography variant="body2" color="text.secondary" flexGrow={1}>
          {describeRule(rule)}
        </Typography>
        <Button variant="text" size="small" onClick={() => setIsEditing(true)}>
          Edit list
        </Button>
      </Stack>
      <Box p={1}>
        {!listed.length && (
          <Typography variant="body2" color="text.secondary" px={1} py={0.5}>
            No pages yet. They show up here as soon as they fit the rule.
          </Typography>
        )}
        {listed.slice(0, showsAll ? undefined : MAX_SHOWN).map(({ page: item, depth }) => (
          <Stack
            key={item.id}
            direction="row"
            alignItems="center"
            columnGap={1}
            pl={`${8 + depth * INDENT}px`}
            pr={1}
            minHeight={36}
            sx={{ borderRadius: 1, '&:hover': { bgcolor: tint(5) }, '@media (pointer: coarse)': { minHeight: 44 } }}
          >
            <Link
              href={pageUrl(item.id)}
              draggable={false}
              underline="hover"
              flexGrow={1}
              minWidth={0}
              noWrap
              title={`${getPath({ spaces, pages }, item)} / ${getTitle(item)}`}
            >
              <PageIcon icon={item.icon} />
              {getTitle(item)}
            </Link>
            {rule.days && (
              <Typography variant="body2" color="text.secondary" noWrap flexShrink={0}>
                {new Date(item.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </Typography>
            )}
            {item.status && !rule.status && <Chip size="small" label={item.status} />}
          </Stack>
        ))}
        {!showsAll && listed.length > MAX_SHOWN && (
          <Button variant="text" size="small" onClick={() => setShowsAll(true)}>
            Show all {listed.length}
          </Button>
        )}
      </Box>
      {isEditing && (
        <RuleDialog
          page={page}
          initialRule={rule}
          onConfirm={(newRule) => setCode(writeRule(newRule))}
          onClose={() => setIsEditing(false)}
        />
      )}
    </Box>
  );
}

const PLACES: { value: ListPlace; label: string }[] = [
  { value: 'this page', label: 'Inside this page' },
  { value: 'this space', label: 'In this space' },
  { value: 'all spaces', label: 'In all spaces' },
];

const TIMES = [
  { value: 0, label: 'Any time' },
  { value: 1, label: 'In the last day' },
  { value: 7, label: 'In the last 7 days' },
  { value: 30, label: 'In the last 30 days' },
];

const ORDERS: { value: ListOrder; label: string }[] = [
  { value: 'sidebar', label: 'As in the sidebar' },
  { value: 'title', label: 'By title' },
  { value: 'changed', label: 'Last changed first' },
];

type DialogProps = { page: Page; initialRule: ListRule; onConfirm: (rule: ListRule) => void; onClose: () => void };

/** It is outside of the editor, which would take the keys that are pressed in it. */
function RuleDialog({ page, initialRule, onConfirm, onClose }: DialogProps) {
  const { spaces, pages } = useStore();
  const [rule, setRule] = useState(initialRule);
  const change = (changes: Partial<ListRule>) => setRule({ ...rule, ...changes });

  const live = getLivePages({ spaces, pages });
  const inScope = spaces.filter((space) => rule.inside === 'all spaces' || space.id === page.spaceId);
  const statuses = new Set([
    ...inScope.flatMap((space) => getStatuses(space, live)),
    ...(rule.status ? [rule.status] : []),
  ]);
  const times = TIMES.some(({ value }) => value === (rule.days ?? 0))
    ? TIMES
    : [...TIMES, { value: rule.days!, label: `In the last ${rule.days} days` }];

  const renderSelect = <T extends string | number>(
    label: string,
    value: T,
    options: { value: T; label: string }[],
    onChange: (value: T) => void
  ) => (
    <TextField
      select
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      InputLabelProps={{ shrink: true }}
      SelectProps={{ displayEmpty: true }}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Dialog open maxWidth="xs" fullWidth onClose={onClose} aria-labelledby="page-list-title">
      <DialogTitle id="page-list-title">Page list</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            The list keeps itself up to date. It shows the pages that fit all of this.
          </Typography>
          {renderSelect('Where', rule.inside, PLACES, (inside) => change({ inside }))}
          <TagInput label="Tagged" tags={rule.tags} onChange={(tags) => change({ tags })} />
          {renderSelect(
            'Status',
            rule.status ?? '',
            [{ value: '', label: 'Any' }, ...[...statuses].map((status) => ({ value: status, label: status }))],
            (status) => change({ status: status || undefined })
          )}
          {renderSelect('Changed', rule.days ?? 0, times, (days) => change({ days: days || undefined }))}
          {renderSelect('Order', rule.order, ORDERS, (order) => change({ order }))}
          <Typography role="status" variant="body2" fontWeight={600}>
            Shows {count(listPages(rule, page, { spaces, pages }).length, 'page')} now
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            onConfirm(rule);
            onClose();
          }}
        >
          Save list
        </Button>
      </DialogActions>
    </Dialog>
  );
}
