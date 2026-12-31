import { useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase, IconButton, Stack, Typography, useMediaQuery } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import BackIcon from '@mui/icons-material/ChevronLeftRounded';
import NextIcon from '@mui/icons-material/ChevronRightRounded';

import { useNewNote } from '@hooks/useNotes';
import { getTaskKey, TaskItem, TaskScope, useTasks } from '@hooks/useTasks';
import { Space } from '@type/workspace.types';
import { addDays, addMonths, getFirstWeekday, getMonthDays } from '@utils/calendar';
import { count } from '@utils/index';
import { getDay } from '@utils/tasks';
import EmptyState from '@ui/EmptyState';
import Glide from '@ui/Glide';
import { tint } from '@ui/theme';

import TaskRow from './TaskRow';
import TaskScopeSwitch from './TaskScopeSwitch';

/** How many tasks a day shows before it only counts them. */
const MAX_SHOWN = 3;

const KEYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00`).toLocaleDateString(undefined, options);

type Props = { space?: Space };

/** Shows the open tasks on the days that they are due. One that is dragged to another day gets that date. */
export default function CalendarView({ space }: Props) {
  const today = getDay();
  const [scope, setScope] = useState<TaskScope>('space');
  const [selectedDay, setSelectedDay] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [dragged, setDragged] = useState<TaskItem | null>(null);
  const [dropDay, setDropDay] = useState<string | null>(null);
  const { items, setDone, setDue } = useTasks(scope, space);
  const hasMouse = useMediaQuery('(hover: hover)', { noSsr: true });
  const openNewNote = useNewNote();
  const grid = useRef<HTMLDivElement>(null);

  const days = useMemo(() => getMonthDays(month, getFirstWeekday()), [month]);
  const byDay = useMemo(() => {
    const found = new Map<string, TaskItem[]>();
    items.forEach((item) => {
      const { due } = item.task;
      if (due) found.set(due, [...(found.get(due) ?? []), item]);
    });
    return found;
  }, [items]);
  const selectedItems = byDay.get(selectedDay) ?? [];
  const undated = items.filter(({ task }) => !task.due).length;

  const select = (day: string) => {
    setSelectedDay(day);
    setMonth(day.slice(0, 7));
  };

  const handleOnKeyDown = (event: React.KeyboardEvent) => {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    const day = addDays(selectedDay, step);
    select(day);
    // The day can be in a month that is not there yet.
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-day="${day}"]`)?.focus());
  };

  const handleOnDrop = (day: string) => {
    if (dragged && dragged.task.due !== day) setDue(dragged, day);
    setDragged(null);
    setDropDay(null);
  };

  return (
    <Box height="100%" overflow="auto" px={{ xs: 1.5, sm: 2.5, md: 4 }} py={{ xs: 3, md: 4 }}>
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.5} mb={2} px={{ xs: 1, sm: 0 }}>
        <Typography variant="h1" flexGrow={1}>
          Calendar
        </Typography>
        <TaskScopeSwitch scope={scope} onChange={setScope} />
      </Stack>
      <Stack direction={{ xs: 'column', lg: 'row' }} gap={3} alignItems={{ lg: 'flex-start' }}>
        <Box flexGrow={1} minWidth={0}>
          <Stack direction="row" alignItems="center" mb={1}>
            <Typography role="status" component="h2" fontWeight={700} fontSize="1.125rem" flexGrow={1} px={1}>
              {format(`${month}-01`, { month: 'long', year: 'numeric' })}
            </Typography>
            <Button variant="text" size="small" color="inherit" onClick={() => select(today)}>
              Today
            </Button>
            <IconButton
              aria-label="Previous month"
              title="Previous month"
              onClick={() => setMonth(addMonths(month, -1))}
            >
              <BackIcon />
            </IconButton>
            <IconButton aria-label="Next month" title="Next month" onClick={() => setMonth(addMonths(month, 1))}>
              <NextIcon />
            </IconButton>
          </Stack>
          <Box display="grid" gridTemplateColumns="repeat(7, minmax(0, 1fr))" aria-hidden>
            {days.slice(0, 7).map((day) => (
              <Typography key={day} variant="body2" color="text.secondary" textAlign="center" pb={0.5}>
                {format(day, { weekday: 'short' })}
              </Typography>
            ))}
          </Box>
          <Glide root={grid}>
            <Box
              ref={grid}
              onKeyDown={handleOnKeyDown}
              display="grid"
              gridTemplateColumns="repeat(7, minmax(0, 1fr))"
              gap={0.5}
            >
              {days.map((day) => {
                const inDay = byDay.get(day) ?? [];
                const isToday = day === today;
                const isSelected = day === selectedDay;
                // With one more than fits, that one takes the place of the line that counts.
                const shown = inDay.length > MAX_SHOWN + 1 ? inDay.slice(0, MAX_SHOWN) : inDay;

                return (
                  <Box
                    key={day}
                    onClick={() => select(day)}
                    onDragOver={(event) => {
                      if (!dragged) return;
                      event.preventDefault();
                      if (dropDay !== day) setDropDay(day);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleOnDrop(day);
                    }}
                    sx={{
                      minHeight: { xs: 56, sm: 104 },
                      p: 0.5,
                      borderRadius: 1.5,
                      cursor: 'pointer',
                      bgcolor: tint(isSelected ? 12 : 4),
                      opacity: day.startsWith(month) ? 1 : 0.5,
                      transition: 'background-color 0.15s, box-shadow 0.15s',
                      boxShadow: ({ palette }) =>
                        dragged && dropDay === day ? `inset 0 0 0 2px ${palette.primary.main}` : 'none',
                      '&:hover': { bgcolor: tint(isSelected ? 14 : 8) },
                    }}
                  >
                    <ButtonBase
                      data-day={day}
                      aria-label={`${format(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${count(
                        inDay.length,
                        'task'
                      )}`}
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      tabIndex={isSelected || (!days.includes(selectedDay) && day === days[0]) ? 0 : -1}
                      sx={{
                        display: 'flex',
                        minWidth: 26,
                        height: 26,
                        mx: { xs: 'auto', sm: 0 },
                        borderRadius: 999,
                        font: 'inherit',
                        fontSize: '0.875rem',
                        fontWeight: isToday || isSelected ? 700 : 500,
                        ...(isToday && { bgcolor: 'primary.main', color: 'primary.contrastText' }),
                        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                      }}
                    >
                      {Number(day.slice(8))}
                    </ButtonBase>
                    {/* A phone only has room to show that there is something. */}
                    {!!inDay.length && (
                      <Typography
                        aria-hidden
                        variant="body2"
                        textAlign="center"
                        fontWeight={700}
                        color={day < today ? 'error' : 'primary'}
                        display={{ sm: 'none' }}
                      >
                        {inDay.length}
                      </Typography>
                    )}
                    <Stack spacing={0.5} mt={0.5} display={{ xs: 'none', sm: 'flex' }}>
                      {shown.map((item) => (
                        <Box
                          key={getTaskKey(item)}
                          data-glide
                          draggable
                          title={item.task.text}
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', item.task.text);
                            setDragged(item);
                          }}
                          onDragEnd={() => {
                            setDragged(null);
                            setDropDay(null);
                          }}
                          sx={{
                            px: 0.75,
                            py: 0.25,
                            borderRadius: 1,
                            fontSize: '0.8125rem',
                            lineHeight: 1.4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            cursor: 'grab',
                            bgcolor: 'background.paper',
                            border: 1,
                            borderColor: day < today && !item.task.isDone ? 'error.main' : 'divider',
                            color: item.task.isDone ? 'text.secondary' : undefined,
                            textDecoration: item.task.isDone ? 'line-through' : undefined,
                            opacity: item === dragged ? 0.4 : 1,
                          }}
                        >
                          {item.task.text}
                        </Box>
                      ))}
                      {inDay.length > shown.length && (
                        <Typography variant="body2" fontSize="0.8125rem" color="text.secondary" px={0.75}>
                          {inDay.length - shown.length} more
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          </Glide>
        </Box>
        <Box
          component="section"
          aria-labelledby="selected-day"
          sx={{ width: { lg: 340 }, flexShrink: 0, px: { xs: 1, lg: 0 }, pt: { lg: 5.5 } }}
        >
          <Typography id="selected-day" component="h2" fontWeight={700}>
            {format(selectedDay, { weekday: 'long', day: 'numeric', month: 'long' })}
          </Typography>
          {selectedItems.map((item) => (
            <TaskRow key={getTaskKey(item)} item={item} hasPage onDone={setDone} onDue={setDue} />
          ))}
          {!selectedItems.length && (
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              Nothing is due.
            </Typography>
          )}
          {items.length === undated && (
            <EmptyState
              drawing="calendar"
              title="No task has a date yet"
              action={
                space && (
                  <Button startIcon={<AddIcon />} onClick={() => openNewNote()}>
                    Write a note
                  </Button>
                )
              }
            >
              Type <strong>/</strong> after a task in a page or note and pick a due date.
            </EmptyState>
          )}
          <Typography variant="body2" color="text.secondary" mt={2}>
            {items.length > undated &&
              (hasMouse
                ? 'Drag a task to another day, or press its date to change it.'
                : 'Press the date of a task to change it.')}
            {!!undated && ` ${count(undated, 'open task')} without a date ${undated === 1 ? 'is' : 'are'} under Tasks.`}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}
