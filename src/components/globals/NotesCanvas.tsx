import {
  KeyboardEvent,
  MutableRefObject,
  PointerEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Box, Button, IconButton, Paper, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/AddRounded';
import RemoveIcon from '@mui/icons-material/RemoveRounded';

import { useStore } from '@store';
import { Notes } from '@hooks/useNotes';
import { Note, NoteGroup, Patch } from '@type/workspace.types';
import { getNoteTitle, MIN_GROUP, MIN_NOTE_HEIGHT, MIN_NOTE_WIDTH } from '@utils/noteBoard';
import { Box as Area, contains, findGroupAt, getBounds, getPaper, Point, toBox } from '@utils/noteBoard';
import { EASE_OUT } from '@utils/motion';
import { tint } from '@ui/theme';

import NoteCard, { paperSx } from './NoteCard';

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2;
const DOTS = 24;
/** A press that moves less than this is a click. */
const CLICK_DISTANCE = 4;
/** How far the arrow keys move a note, and with Shift. */
const STEPS = [16, 96];
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

type View = Point & { zoom: number };

/** What the pointers are doing. Places are on the screen, and boxes on the canvas. */
type Gesture =
  | { kind: 'pan'; from: Point; view: View }
  | { kind: 'pinch'; distance: number; center: Point; view: View }
  | { kind: 'draw'; from: Point }
  | { kind: 'move'; from: Point; noteIds: string[]; groupId?: string; pressedId?: string; hasMoved: boolean }
  | { kind: 'resize'; from: Point; id: string; isGroup: boolean; box: Area };

type Props = {
  notes: Note[];
  groups: NoteGroup[];
  selectedIds: string[] | null;
  isDrawing: boolean;
  /** Gets a function that tells which place is in the middle of the screen. */
  centerRef: MutableRefObject<(() => Point) | null>;
  renderGroupMenu: (group: NoteGroup) => JSX.Element;
  onPress: (note: Note) => void;
  onAdd: (place: Point) => void;
  onDraw: (box: Area | null) => void;
  onTrash: (ids: string[]) => void;
  onTask: Notes['setTask'];
};

/** A surface without end, on which notes can be put anywhere. */
export default function NotesCanvas({
  notes,
  groups,
  selectedIds,
  isDrawing,
  centerRef,
  renderGroupMenu,
  onPress,
  onAdd,
  onDraw,
  onTrash,
  onTask,
}: Props) {
  const { workspace } = useStore();
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const latestView = useRef(view);
  latestView.current = view;
  // Moves smoothly after a button is pressed, but keeps up with fingers.
  const [isGliding, setIsGliding] = useState(false);
  // Where things are while they are dragged, until that is stored.
  const [moved, showMoved] = useState<Map<string, Partial<Area>>>(new Map());
  const [drawn, showDrawn] = useState<Area | null>(null);
  // A quick drop comes before the last move is on the screen, so what is stored cannot be taken from there.
  const latest = useRef({ moved, drawn });
  const setMoved = (next: typeof moved) => {
    latest.current.moved = next;
    showMoved(next);
  };
  const setDrawn = (next: typeof drawn) => {
    latest.current.drawn = next;
    showDrawn(next);
  };
  const [targetId, setTargetId] = useState<string>();
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());

  const levels = useMemo(
    () => new Map([...notes].sort((a, b) => a.raisedAt - b.raisedAt).map(({ id }, index) => [id, index + 1])),
    [notes]
  );

  const measure = (note: Note): Area => {
    const element = surface.current?.querySelector<HTMLElement>(`[data-id="${note.id}"]`);
    return { ...toBox(note), ...(element && { height: element.offsetHeight }), ...latest.current.moved.get(note.id) };
  };

  const toSurface = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
    const { left, top } = surface.current!.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };
  const toCanvas = ({ x, y }: Point, { x: left, y: top, zoom } = latestView.current): Point => ({
    x: (x - left) / zoom,
    y: (y - top) / zoom,
  });

  /** Zooms around a place on the screen, which stays where it is. */
  const zoomAt = (center: Point, zoom: number, from = latestView.current) => {
    const next = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    const place = toCanvas(center, from);
    setView({ x: center.x - place.x * next, y: center.y - place.y * next, zoom: next });
  };

  const getCenter = (): Point => {
    const { clientWidth, clientHeight } = surface.current!;
    return { x: clientWidth / 2, y: clientHeight / 2 };
  };

  const showAll = () => {
    const bounds = getBounds([...notes.map(measure), ...groups]);
    const { clientWidth, clientHeight } = surface.current!;
    if (!bounds) return setView({ x: 24, y: 24, zoom: 1 });
    const margin = clientWidth < 600 ? 16 : 40;
    const zoom = clamp(
      Math.min((clientWidth - 2 * margin) / bounds.width, (clientHeight - 2 * margin - 48) / bounds.height),
      MIN_ZOOM,
      1
    );
    setView({
      x: Math.max(margin, (clientWidth - bounds.width * zoom) / 2) - bounds.x * zoom,
      y: margin - bounds.y * zoom,
      zoom,
    });
  };

  const glideTo = (change: () => void) => {
    setIsGliding(true);
    change();
    setTimeout(() => setIsGliding(false), 300);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(showAll, []);

  useEffect(() => {
    centerRef.current = () => toCanvas(getCenter());
    return () => {
      centerRef.current = null;
    };
  });

  useEffect(() => {
    const element = surface.current!;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { x, y, zoom } = latestView.current;
      // A pinch on a laptop arrives as a wheel with Ctrl.
      if (event.ctrlKey || event.metaKey) {
        zoomAt(toSurface(event), zoom * Math.exp(-clamp(event.deltaY, -40, 40) * 0.01));
        return;
      }
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 20 : 1;
      const [dx, dy] = event.shiftKey && !event.deltaX ? [event.deltaY, 0] : [event.deltaX, event.deltaY];
      setView({ x: x - dx * unit, y: y - dy * unit, zoom });
    };
    // Has to be able to stop the browser from zooming the whole app.
    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The group that a note is in at the place where it is now. */
  const findGroup = (box: Area) => findGroupAt({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, groups);

  const store = async (notePatches: Patch<Note>[], groupPatches: Patch<NoteGroup>[] = []) => {
    await workspace.updateNotes(notePatches, groupPatches);
    setMoved(new Map());
  };

  const stop = () => {
    gesture.current = null;
    setTargetId(undefined);
    setDrawn(null);
  };

  const handleOnPointerDown = (event: PointerEvent) => {
    const target = event.target as Element;
    // Menus are drawn elsewhere, but their events still pass here.
    if (!surface.current!.contains(target) || target.closest('[data-controls]')) return;
    if (event.pointerType === 'mouse' && event.button > 1) return;
    const point = toSurface(event);
    pointers.current.set(event.pointerId, point);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      setMoved(new Map());
      stop();
      gesture.current = {
        kind: 'pinch',
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view: latestView.current,
      };
      return;
    }
    if (pointers.current.size > 2) return;

    if (isDrawing) {
      gesture.current = { kind: 'draw', from: toCanvas(point) };
      return;
    }
    // These do something themselves.
    if (target.closest('a, button, input, summary')) {
      pointers.current.delete(event.pointerId);
      return;
    }

    const handle = target.closest<HTMLElement>('[data-grab]');
    const id = handle?.dataset.id ?? '';
    const note = notes.find((item) => item.id === id);
    const group = groups.find((item) => item.id === id);
    if (event.button === 1 || !(note || group)) {
      gesture.current = { kind: 'pan', from: point, view: latestView.current };
    } else if (handle!.dataset.grab === 'resize') {
      const box = note ? measure(note) : { ...group! };
      gesture.current = { kind: 'resize', from: point, id, isGroup: !note, box };
    } else if (note) {
      const noteIds = selectedIds?.includes(id) ? selectedIds : [id];
      gesture.current = { kind: 'move', from: point, noteIds, pressedId: id, hasMoved: false };
    } else {
      const noteIds = notes.filter((item) => item.groupId === id).map((item) => item.id);
      gesture.current = { kind: 'move', from: point, noteIds, groupId: id, hasMoved: false };
    }
  };

  const handleOnPointerMove = (event: PointerEvent) => {
    const current = gesture.current;
    if (!current || !pointers.current.has(event.pointerId)) return;
    const point = toSurface(event);
    pointers.current.set(event.pointerId, point);

    if (current.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      const zoom = clamp((current.view.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / current.distance, MIN_ZOOM, MAX_ZOOM);
      const place = toCanvas(current.center, current.view);
      setView({ x: (a.x + b.x) / 2 - place.x * zoom, y: (a.y + b.y) / 2 - place.y * zoom, zoom });
      return;
    }
    if (current.kind === 'draw') {
      const to = toCanvas(point);
      setDrawn({
        x: Math.min(current.from.x, to.x),
        y: Math.min(current.from.y, to.y),
        width: Math.abs(current.from.x - to.x),
        height: Math.abs(current.from.y - to.y),
      });
      return;
    }

    const [x, y] = [point.x - current.from.x, point.y - current.from.y];
    const { zoom } = latestView.current;
    if (current.kind === 'pan') {
      setView({ ...current.view, x: current.view.x + x, y: current.view.y + y });
      return;
    }
    if (current.kind === 'resize') {
      const { box, id, isGroup } = current;
      const least = isGroup ? MIN_GROUP : { width: MIN_NOTE_WIDTH, height: MIN_NOTE_HEIGHT };
      const width = Math.max(least.width, box.width + x / zoom);
      setMoved(new Map([[id, { width, height: Math.max(least.height, box.height + y / zoom) }]]));
      return;
    }

    if (!current.hasMoved) {
      if (Math.hypot(x, y) < CLICK_DISTANCE) return;
      current.hasMoved = true;
      // Only now, because it would keep a click from reaching what was pressed.
      surface.current!.setPointerCapture(event.pointerId);
    }
    const next = new Map<string, Partial<Area>>();
    const items = [...notes.filter(({ id }) => current.noteIds.includes(id)), ...groups];
    items.forEach((item) => {
      if (!current.noteIds.includes(item.id) && item.id !== current.groupId) return;
      next.set(item.id, { x: item.x + x / zoom, y: item.y + y / zoom });
    });
    setMoved(next);
    const pressed = notes.find(({ id }) => id === current.pressedId);
    if (pressed) setTargetId(findGroup({ ...measure(pressed), ...next.get(pressed.id) })?.id);
  };

  const handleOnPointerUp = (event: PointerEvent) => {
    const current = gesture.current;
    if (!pointers.current.delete(event.pointerId) || !current) return;
    if (current.kind === 'pinch') {
      // The finger that is left goes on moving the canvas.
      const [left] = pointers.current.values();
      gesture.current = left ? { kind: 'pan', from: left, view: latestView.current } : null;
      return;
    }
    const { moved: dropped, drawn: area } = latest.current;
    stop();

    if (current.kind === 'draw') {
      // A press without dragging makes one of the usual size.
      onDraw(area && area.width >= MIN_GROUP.width / 2 ? { ...area, height: Math.max(area.height, 100) } : null);
    } else if (current.kind === 'resize') {
      const box = { ...current.box, ...dropped.get(current.id) };
      const size = { id: current.id, width: Math.round(box.width), height: Math.round(box.height) };
      if (!current.isGroup) {
        store([size]);
        return;
      }
      // What is inside now belongs to it, and what is not does not.
      const patches = notes.flatMap((note): Patch<Note>[] => {
        const { x, y, width, height } = measure(note);
        const isInside = contains(box, { x: x + width / 2, y: y + height / 2 });
        if (isInside && !findGroup({ x, y, width, height })) return [{ id: note.id, groupId: current.id }];
        return !isInside && note.groupId === current.id ? [{ id: note.id, groupId: null }] : [];
      });
      store(patches, [size]);
    } else if (current.kind === 'move') {
      const pressed = notes.find(({ id }) => id === current.pressedId);
      if (!current.hasMoved) {
        if (pressed) onPress(pressed);
        return;
      }
      const raisedAt = Date.now();
      const round = ({ x, y }: Partial<Area> = {}) => ({ x: Math.round(x ?? 0), y: Math.round(y ?? 0) });
      store(
        notes
          .filter(({ id }) => current.noteIds.includes(id) && dropped.has(id))
          .map((note) => ({
            id: note.id,
            ...round(dropped.get(note.id)),
            raisedAt,
            ...(!current.groupId && { groupId: findGroup(measure(note))?.id ?? null }),
          })),
        current.groupId ? [{ id: current.groupId, ...round(dropped.get(current.groupId)) }] : []
      );
    }
  };

  const handleOnPointerCancel = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
    setMoved(new Map());
    stop();
  };

  const handleOnKeyDown = (event: KeyboardEvent) => {
    const element = event.target as HTMLElement;
    // Not from a checkbox or link in it.
    const note = element.dataset.grab === 'note' && notes.find(({ id }) => id === element.dataset.id);
    if (!note || event.metaKey || event.ctrlKey || event.altKey) return;

    const arrow = ARROWS[event.key];
    if (arrow) {
      const step = STEPS[event.shiftKey ? 1 : 0];
      const box = measure(note);
      const place = { x: box.x + arrow[0] * step, y: box.y + arrow[1] * step };
      workspace.updateNotes([{ id: note.id, ...place, groupId: findGroup({ ...box, ...place })?.id ?? null }]);
    } else if (event.key === 'Enter' || event.key === ' ') onPress(note);
    else if (event.key === 'Delete' || event.key === 'Backspace') onTrash([note.id]);
    else return;
    event.preventDefault();
  };

  /** Brings a note into sight when the keyboard gets to it. */
  const handleOnFocus = (event: React.FocusEvent) => {
    // The browser tries that too, which would move the canvas out of its frame.
    surface.current!.scrollTo(0, 0);
    if (pointers.current.size || !event.target.matches('[data-grab="note"]')) return;
    const box = event.target.getBoundingClientRect();
    const frame = surface.current!.getBoundingClientRect();
    if (box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom)
      return;
    const { x, y, zoom } = latestView.current;
    glideTo(() => setView({ x: x + frame.left + 40 - box.left, y: y + frame.top + 40 - box.top, zoom }));
  };

  const resizeHandle = (id: string, label: string) => (
    <Box
      data-grab="resize"
      data-id={id}
      title={label}
      sx={{
        position: 'absolute',
        right: 0,
        bottom: 0,
        width: 22,
        height: 22,
        cursor: 'nwse-resize',
        '@media (pointer: coarse)': { width: 32, height: 32 },
        '&::after': {
          content: '""',
          position: 'absolute',
          right: 5,
          bottom: 5,
          width: 8,
          height: 8,
          borderRight: 2,
          borderBottom: 2,
          borderBottomRightRadius: 3,
          opacity: 0.35,
        },
      }}
    />
  );

  return (
    <Box
      ref={surface}
      role="region"
      aria-label="Canvas with notes"
      onPointerDown={handleOnPointerDown}
      onPointerMove={handleOnPointerMove}
      onPointerUp={handleOnPointerUp}
      onPointerCancel={handleOnPointerCancel}
      onKeyDown={handleOnKeyDown}
      onFocus={handleOnFocus}
      onDoubleClick={(event) => {
        const target = event.target as Element;
        if (!surface.current!.contains(target) || target.closest('[data-grab], [data-controls], button')) return;
        onAdd(toCanvas(toSurface(event)));
      }}
      // Pages and images are not dragged from here.
      onDragStart={(event) => event.preventDefault()}
      sx={{
        position: 'relative',
        height: '100%',
        overflow: 'hidden',
        userSelect: 'none',
        touchAction: 'none',
        cursor: isDrawing ? 'crosshair' : 'grab',
        '&:active': { cursor: isDrawing ? 'crosshair' : 'grabbing' },
        ...(isDrawing && { '& *': { cursor: 'crosshair !important' } }),
        backgroundImage: `radial-gradient(${tint(16)} 1px, transparent 1.5px)`,
        backgroundSize: `${DOTS * view.zoom}px ${DOTS * view.zoom}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
      }}
    >
      <Box
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
        sx={{
          position: 'absolute',
          transformOrigin: '0 0',
          transition: isGliding ? `transform 0.3s ${EASE_OUT}` : 'none',
        }}
      >
        {groups.map((group) => {
          const { x, y, width, height } = { ...group, ...moved.get(group.id) };
          return (
            <Box
              key={group.id}
              role="group"
              aria-label={`Group ${group.name}`}
              style={{ transform: `translate(${x}px, ${y}px)`, width, height }}
              sx={[
                {
                  position: 'absolute',
                  border: 2,
                  borderRadius: 2,
                  // The rest of it moves the canvas.
                  cursor: 'inherit',
                  transition: 'box-shadow 0.15s',
                },
                paperSx(group.color, 9),
                (theme) => ({
                  bgcolor: getPaper(group.color, 9) ?? tint(4),
                  ...(targetId === group.id && { boxShadow: `0 0 0 3px ${theme.palette.primary.main}` }),
                }),
              ]}
            >
              <Stack
                data-grab="group"
                data-id={group.id}
                direction="row"
                alignItems="center"
                pl={1.5}
                pr={0.5}
                height={44}
                sx={{ cursor: 'move' }}
              >
                <Typography component="h2" noWrap fontWeight={700} flexGrow={1}>
                  {group.name}
                </Typography>
                {renderGroupMenu(group)}
              </Stack>
              {resizeHandle(group.id, 'Resize the group')}
            </Box>
          );
        })}
        {notes.map((note) => {
          const { x, y, width, height } = { ...note, ...moved.get(note.id) };
          const isLifted = moved.has(note.id);
          return (
            <Box
              key={note.id}
              data-grab="note"
              data-id={note.id}
              role="group"
              tabIndex={0}
              aria-label={`Note: ${getNoteTitle(note)}`}
              aria-roledescription="Note. Enter opens it, and the arrow keys move it."
              style={{
                transform: `translate(${x}px, ${y}px)`,
                width,
                minHeight: height,
                zIndex: isLifted ? notes.length + 1 : levels.get(note.id),
              }}
              sx={[
                {
                  position: 'absolute',
                  p: 1.75,
                  minHeight: MIN_NOTE_HEIGHT,
                  border: 1,
                  borderRadius: 1.5,
                  cursor: 'pointer',
                  overflowWrap: 'anywhere',
                  boxShadow: isLifted ? '0 12px 28px rgba(0, 0, 0, 0.22)' : '0 1px 3px rgba(0, 0, 0, 0.12)',
                  transition: 'box-shadow 0.2s',
                  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                },
                paperSx(note.color),
                !!selectedIds?.includes(note.id) && { outline: '2px solid', outlineColor: 'primary.main' },
              ]}
            >
              <NoteCard
                note={note}
                isSelected={selectedIds ? selectedIds.includes(note.id) : undefined}
                onTask={onTask}
              />
              {!selectedIds && resizeHandle(note.id, 'Resize the note')}
            </Box>
          );
        })}
        {drawn && (
          <Box
            style={{ transform: `translate(${drawn.x}px, ${drawn.y}px)`, width: drawn.width, height: drawn.height }}
            sx={{
              position: 'absolute',
              border: '2px dashed',
              borderColor: 'primary.main',
              borderRadius: 2,
              bgcolor: tint(5),
            }}
          />
        )}
      </Box>

      <Typography
        variant="body2"
        color="text.secondary"
        sx={{
          position: 'absolute',
          left: 20,
          bottom: 20,
          pointerEvents: 'none',
          // The bar for a new group or a selection takes its place.
          display: { xs: 'none', lg: isDrawing || selectedIds ? 'none' : 'block' },
          '@media (hover: none)': { display: 'none' },
        }}
      >
        Double-click for a note. Drag the background to look around.
      </Typography>
      <Paper
        data-controls
        elevation={3}
        sx={{ position: 'absolute', right: 16, bottom: 16, borderRadius: 999, px: 0.5, cursor: 'default' }}
      >
        <Stack direction="row" alignItems="center">
          <IconButton
            size="small"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => glideTo(() => zoomAt(getCenter(), view.zoom / 1.25))}
          >
            <RemoveIcon />
          </IconButton>
          <Typography role="status" variant="body2" width={44} textAlign="center">
            {Math.round(view.zoom * 100)}%
          </Typography>
          <IconButton
            size="small"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => glideTo(() => zoomAt(getCenter(), view.zoom * 1.25))}
          >
            <AddIcon />
          </IconButton>
          <Button variant="text" size="small" color="inherit" onClick={() => glideTo(showAll)} sx={{ px: 1.5 }}>
            Show all
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
