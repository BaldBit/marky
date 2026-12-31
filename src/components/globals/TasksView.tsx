import { useMemo, useRef, useState } from 'react';
import { Box, Button, Checkbox, Link, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { pageUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { EASE_OUT } from '@utils/motion';
import { getLivePages, getPath } from '@utils/pageTree';
import { DUE_GROUPS, findTasks, getDueGroup, setTaskDone, setTaskDue, Task } from '@utils/tasks';
import Glide from '@ui/Glide';
import PageIcon from '@ui/PageIcon';
import { readingColumn } from '@ui/theme';

type Props = { space?: Space };

type Item = { page: OpenPage; task: Task };

const getKey = ({ page, task }: Item) => `${page.id}:${task.line}:${task.text}`;

const formatDay = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Lists the open checkboxes of all pages. What changes here changes in its page. */
export default function TasksView({ space }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [scope, setScope] = useState<'space' | 'all'>('space');
  const [order, setOrder] = useState<'page' | 'due'>('page');
  // What was ticked here stays in the list, so that a mistake can be undone.
  const [ticked, setTicked] = useState<string[]>([]);

  const items = useMemo(
    () =>
      getLivePages({ spaces, pages })
        // The checkboxes of a template are there to be copied.
        .filter((page) => !page.isTemplate && (scope === 'all' || page.spaceId === space?.id))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .flatMap((page) => findTasks(page.content).map((task) => ({ page, task })))
        .filter((item) => !item.task.isDone || ticked.includes(getKey(item))),
    [spaces, pages, scope, space?.id, ticked]
  );

  const setDone = (item: Item, isDone: boolean) => {
    const content = setTaskDone(item.page.content, item.task, isDone);
    if (content === undefined) return;
    if (isDone) setTicked([...ticked, getKey(item)]);
    workspace.editPage(item.page.id, { content });
  };

  const setDue = ({ page, task }: Item, day: string) => {
    const content = setTaskDue(page.content, task, day);
    if (content !== undefined) workspace.editPage(page.id, { content });
  };

  const list = useRef<HTMLDivElement>(null);
  const rowProps = { onDone: setDone, onDue: setDue };

  return (
    <Box ref={list} height="100%" overflow="auto" sx={{ px: readingColumn, py: { xs: 3, md: 6 } }}>
      <Typography variant="h1" mb={2}>
        Tasks
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={1.5}>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          aria-label="Which tasks to show"
          value={scope}
          onChange={(_, value: typeof scope | null) => value && setScope(value)}
        >
          <ToggleButton value="space">This space</ToggleButton>
          <ToggleButton value="all">All spaces</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          aria-label="How to sort them"
          value={order}
          onChange={(_, value: typeof order | null) => value && setOrder(value)}
        >
          <ToggleButton value="page">By page</ToggleButton>
          <ToggleButton value="due">By due date</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {!items.length && (
        <Typography color="text.secondary" mt={3} maxWidth={560}>
          No open tasks. To add one, open a page, type <strong>/</strong> and pick <strong>Task list</strong>.
        </Typography>
      )}
      <Glide root={list}>
        {order === 'page' &&
          [...new Set(items.map(({ page }) => page))].map((page) => (
            <Box key={page.id} component="section" mt={4}>
              <Typography data-glide component="h2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                <Link href={pageUrl(page.id)} color="inherit" underline="hover">
                  <PageIcon icon={page.icon} />
                  {getTitle(page)}
                </Link>
              </Typography>
              {scope === 'all' && (
                <Typography variant="body2" color="text.secondary">
                  {getPath({ spaces, pages }, page)}
                </Typography>
              )}
              {items
                .filter((item) => item.page === page)
                .map((item) => (
                  <TaskRow key={item.task.line} item={item} {...rowProps} />
                ))}
            </Box>
          ))}
        {order === 'due' &&
          DUE_GROUPS.map((group) => {
            const inGroup = items
              .filter(({ task }) => getDueGroup(task) === group)
              .sort((a, b) => (a.task.due ?? '').localeCompare(b.task.due ?? ''));
            if (!inGroup.length) return null;

            return (
              <Box key={group} component="section" mt={4}>
                <Typography
                  data-glide
                  component="h2"
                  fontWeight={700}
                  color={group === 'Overdue' ? 'error' : undefined}
                >
                  {group}
                </Typography>
                {inGroup.map((item) => (
                  <TaskRow key={getKey(item)} item={item} hasPage {...rowProps} />
                ))}
              </Box>
            );
          })}
      </Glide>
    </Box>
  );
}

type RowProps = {
  item: Item;
  /** Whether to say which page it is in. */
  hasPage?: boolean;
  onDone: (item: Item, isDone: boolean) => void;
  onDue: (item: Item, day: string) => void;
};

function TaskRow({ item, hasPage, onDone, onDue }: RowProps) {
  const { page, task } = item;
  const [isPicking, setIsPicking] = useState(false);
  const isOverdue = !task.isDone && getDueGroup(task) === 'Overdue';

  return (
    <Stack data-glide direction="row" alignItems="flex-start" columnGap={0.5}>
      <Stack component="label" direction="row" flexGrow={1} minWidth={0} sx={{ cursor: 'pointer' }}>
        <Checkbox
          size="small"
          checked={task.isDone}
          onChange={(event) => onDone(item, event.target.checked)}
          sx={{ ml: -1.125, alignSelf: 'flex-start' }}
        />
        <Typography
          component="span"
          pt={0.875}
          color={task.isDone ? 'text.secondary' : undefined}
          sx={{ overflowWrap: 'anywhere', transition: 'color 0.3s' }}
        >
          <Box
            component="span"
            sx={{
              // A line that draws itself, which the browser's own cannot.
              background: 'linear-gradient(currentColor, currentColor) 0 55% / 0 1px no-repeat',
              backgroundSize: task.isDone ? '100% 1px' : '0 1px',
              transition: `background-size 0.35s ${EASE_OUT}`,
            }}
          >
            {task.text}
          </Box>
          {hasPage && (
            <Typography component="span" display="block" variant="body2" color="text.secondary">
              {getTitle(page)}
            </Typography>
          )}
        </Typography>
      </Stack>
      {hasPage && (
        <Button href={pageUrl(page.id)} variant="text" size="small" color="inherit" sx={{ mt: 0.5, px: 1 }}>
          Open
        </Button>
      )}
      {isPicking ? (
        <Box
          component="input"
          type="date"
          aria-label={`Due date of ${task.text}`}
          autoFocus
          defaultValue={task.due}
          onBlur={(event: React.FocusEvent<HTMLInputElement>) => {
            setIsPicking(false);
            // A date that is only half typed is empty too, but is no reason to remove the one there was.
            const { value, validity } = event.target;
            if (!validity.badInput && value !== (task.due ?? '')) onDue(item, value);
          }}
          onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          sx={{
            mt: 0.5,
            p: 0.5,
            font: 'inherit',
            fontSize: '0.875rem',
            color: 'inherit',
            bgcolor: 'transparent',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
          }}
        />
      ) : (
        <Button
          variant="text"
          size="small"
          color={isOverdue ? 'error' : 'inherit'}
          title="Change the due date"
          onClick={() => setIsPicking(true)}
          sx={{ mt: 0.5, px: 1, flexShrink: 0, ...(!task.due && { color: 'text.secondary', fontWeight: 400 }) }}
        >
          {task.due ? `${isOverdue ? 'Overdue: ' : ''}${formatDay(task.due)}` : 'Add date'}
        </Button>
      )}
    </Stack>
  );
}
