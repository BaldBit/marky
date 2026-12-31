import { useMemo, useState } from 'react';
import { Box, Checkbox, FormControlLabel, Link, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { pageUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { getLivePages, getPath } from '@utils/pageTree';
import { findTasks, setTaskDone, Task } from '@utils/tasks';
import { readingColumn } from '@ui/theme';

type Props = { space?: Space };

const getKey = (page: OpenPage, task: Task) => `${page.id}:${task.line}:${task.text}`;

/** Lists the open checkboxes of all pages. Ticking one here ticks it in its page. */
export default function TasksView({ space }: Props) {
  const { spaces, pages, workspace } = useStore();
  const [scope, setScope] = useState<'space' | 'all'>('space');
  // What was ticked here stays in the list, so that a mistake can be undone.
  const [ticked, setTicked] = useState<string[]>([]);

  const groups = useMemo(
    () =>
      getLivePages({ spaces, pages })
        // The checkboxes of a template are there to be copied.
        .filter((page) => !page.isTemplate && (scope === 'all' || page.spaceId === space?.id))
        .map((page) => ({
          page,
          tasks: findTasks(page.content).filter((task) => !task.isDone || ticked.includes(getKey(page, task))),
        }))
        .filter(({ tasks }) => tasks.length)
        .sort((a, b) => b.page.updatedAt - a.page.updatedAt),
    [spaces, pages, scope, space?.id, ticked]
  );

  const handleOnChange = (page: OpenPage, task: Task, isDone: boolean) => {
    const content = setTaskDone(page.content, task, isDone);
    if (content === undefined) return;
    if (isDone) setTicked([...ticked, getKey(page, task)]);
    workspace.editPage(page.id, { content });
  };

  return (
    <Box height="100%" overflow="auto" sx={{ px: readingColumn, py: { xs: 3, md: 6 } }}>
      <Typography variant="h1" mb={2}>
        Tasks
      </Typography>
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
      {!groups.length && (
        <Typography color="text.secondary" mt={3} maxWidth={560}>
          No open tasks. To add one, open a page, type <strong>/</strong> and pick <strong>Task list</strong>.
        </Typography>
      )}
      {groups.map(({ page, tasks }) => (
        <Box key={page.id} component="section" mt={4}>
          <Typography component="h2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
            <Link href={pageUrl(page.id)} color="inherit" underline="hover">
              {getTitle(page)}
            </Link>
          </Typography>
          {scope === 'all' && (
            <Typography variant="body2" color="text.secondary">
              {getPath({ spaces, pages }, page)}
            </Typography>
          )}
          {tasks.map((task) => (
            <FormControlLabel
              key={task.line}
              control={
                <Checkbox
                  size="small"
                  checked={task.isDone}
                  onChange={(event) => handleOnChange(page, task, event.target.checked)}
                />
              }
              label={task.text}
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                mr: 0,
                '& .MuiFormControlLabel-label': {
                  pt: 0.875,
                  overflowWrap: 'anywhere',
                  color: task.isDone ? 'text.secondary' : undefined,
                  textDecoration: task.isDone ? 'line-through' : undefined,
                },
              }}
            />
          ))}
        </Box>
      ))}
    </Box>
  );
}
