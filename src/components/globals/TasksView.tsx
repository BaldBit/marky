import { useRef, useState } from 'react';
import { Box, Button, Link, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';

import AddIcon from '@mui/icons-material/AddRounded';

import { useNewNote } from '@hooks/useNotes';
import { getTaskKey, TaskScope, useTasks } from '@hooks/useTasks';
import { Space } from '@type/workspace.types';
import { DUE_GROUPS, getDueGroup } from '@utils/tasks';
import EmptyState from '@ui/EmptyState';
import Glide from '@ui/Glide';
import PageIcon from '@ui/PageIcon';
import { readingColumn } from '@ui/theme';

import TaskRow from './TaskRow';
import TaskScopeSwitch from './TaskScopeSwitch';

type Props = { space?: Space };

/** Lists the open checkboxes of all pages and notes. What changes here changes there. */
export default function TasksView({ space }: Props) {
  const openNewNote = useNewNote();
  const [scope, setScope] = useState<TaskScope>('space');
  const [order, setOrder] = useState<'page' | 'due'>('page');
  const { items, setDone, setDue } = useTasks(scope, space);

  const list = useRef<HTMLDivElement>(null);
  const rowProps = { onDone: setDone, onDue: setDue };

  return (
    <Box ref={list} height="100%" overflow="auto" sx={{ px: readingColumn, py: { xs: 3, md: 6 } }}>
      <Typography variant="h1" mb={2}>
        Tasks
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={1.5}>
        <TaskScopeSwitch scope={scope} onChange={setScope} />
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
        <EmptyState
          drawing="tasks"
          title="Nothing left to do"
          action={
            space && (
              <Button startIcon={<AddIcon />} onClick={() => openNewNote()}>
                Write a note
              </Button>
            )
          }
        >
          Every checkbox in a page or note shows up here. To make one, type <strong>/</strong> and pick{' '}
          <strong>Task list</strong>.
        </EmptyState>
      )}
      <Glide root={list}>
        {order === 'page' &&
          [...new Map(items.map(({ source }) => [source.id, source])).values()].map((source) => (
            <Box key={source.id} component="section" mt={4}>
              <Typography data-glide component="h2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                <Link href={source.url} color="inherit" underline="hover">
                  <PageIcon icon={source.icon} />
                  {source.title}
                </Link>
              </Typography>
              {scope === 'all' && (
                <Typography variant="body2" color="text.secondary">
                  {source.path}
                </Typography>
              )}
              {items
                .filter((item) => item.source.id === source.id)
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
                  <TaskRow key={getTaskKey(item)} item={item} hasPage {...rowProps} />
                ))}
              </Box>
            );
          })}
      </Glide>
    </Box>
  );
}
