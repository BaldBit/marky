import { useState } from 'react';
import { Box, Button, Checkbox, Stack, Typography } from '@mui/material';

import { TaskItem } from '@hooks/useTasks';
import { EASE_OUT } from '@utils/motion';
import { getDueGroup } from '@utils/tasks';

const formatDay = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

type Props = {
  item: TaskItem;
  /** Whether to say which page or note it is in. */
  hasPage?: boolean;
  onDone: (item: TaskItem, isDone: boolean) => void;
  onDue: (item: TaskItem, day: string) => void;
};

/** A task that can be ticked off and given another day. */
export default function TaskRow({ item, hasPage, onDone, onDue }: Props) {
  const { source, task } = item;
  const [isPicking, setIsPicking] = useState(false);
  const isOverdue = !task.isDone && getDueGroup(task) === 'Overdue';

  return (
    <Stack data-glide direction="row" flexWrap="wrap" alignItems="flex-start" columnGap={0.5}>
      <Stack component="label" direction="row" flex="1 1 200px" minWidth={0} sx={{ cursor: 'pointer' }}>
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
              {source.title}
            </Typography>
          )}
        </Typography>
      </Stack>
      {/* Under the task when there is no room beside it. */}
      <Stack direction="row" ml="auto">
        {hasPage && (
          <Button href={source.url} variant="text" size="small" color="inherit" sx={{ mt: 0.5, px: 1 }}>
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
    </Stack>
  );
}
