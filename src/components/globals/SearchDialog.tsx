import { KeyboardEvent, ReactNode, useContext, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Box, Button, Chip, Dialog, InputBase, Link, Stack, SxProps, Theme, Typography } from '@mui/material';
import NoteIcon from '@mui/icons-material/StickyNote2Outlined';
import AddIcon from '@mui/icons-material/AddRounded';
import SearchIcon from '@mui/icons-material/SearchRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { Command, CommandsContext } from '@hooks/useCommands';
import { useCreatePage } from '@hooks/useCreatePage';
import { useNotes } from '@hooks/useNotes';
import { besideUrl, navigate, noteUrl, pageUrl } from '@hooks/useRoute';
import { Space } from '@type/workspace.types';
import { findCommands, isCommandName } from '@utils/commands';
import { count, getTitle } from '@utils/index';
import { formatShortcut, hasSelectedText, isEditingText, keepFocus } from '@utils/keyboard';
import { getLiveNotes, getNoteTitle, toNoteContent } from '@utils/noteBoard';
import { getLivePages, getPath } from '@utils/pageTree';
import { addSimilar, getTerms, NoteResult, searchNotes, searchPages, splitAtTerms, Term } from '@utils/search';
import { getTags } from '@utils/tags';
import PageIcon from '@ui/PageIcon';
import { tint } from '@ui/theme';

const MAX_RESULTS = 50;
const MAX_NOTES = 8;
const MAX_COMMANDS = 5;
const MAX_RECENT = 5;

/** What to offer before anything is typed, depending on what the person is doing. */
const SUGGESTED = {
  selection: ['Bold', 'Italic', 'Underline', 'Link to an address', 'Heading 2', 'Bulleted list', 'Task list'],
  text: ['Save', 'Heading 2', 'Task list', 'Table', 'Page list', 'Find and replace…', 'New note'],
  page: ['New note', 'Open a page beside it…', 'Find and replace…', 'Duplicate', 'Move…', 'Present as slides'],
  app: [
    'New page',
    'New note',
    'New note from what I copied',
    'Go to Tasks',
    'Go to Calendar',
    'Go to Board',
    'Find and replace…',
  ],
};

/** Marks the words that were searched for. */
function Highlighted({ text, terms }: { text: string; terms: Term[] }) {
  return <>{splitAtTerms(text, terms).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))}</>;
}

/** What can be switched on to find less. Only one of the times at once. */
type Filter = 'space' | 'title' | 'week' | 'month';

const DAY = 24 * 60 * 60 * 1000;

const isTime = (filter: Filter) => filter === 'week' || filter === 'month';

type Item = { id: string; command?: Command; result?: { page: OpenPage; snippet: string }; noteResult?: NoteResult };

type Props = {
  space?: Space;
  recentPages: OpenPage[];
  initialTags: string[];
  /** The page to open the picked one beside. Without it, the search has commands too. */
  besideId?: string;
  onClose: () => void;
};

/** Searches every space, and does things without the mouse. What it offers depends on what is on the screen. */
export default function SearchDialog({ space, recentPages, initialTags, besideId, onClose }: Props) {
  const { spaces, pages, notes } = useStore();
  const { add } = useNotes(space);
  const { sources } = useContext(CommandsContext);
  const createPage = useCreatePage();
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState(initialTags);
  const [filters, setFilters] = useState<Filter[]>([]);
  const [isListing, setIsListing] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  // Looked at before the search takes the keyboard.
  const [restoreFocus] = useState(keepFocus);
  const [context] = useState<keyof typeof SUGGESTED>(() =>
    hasSelectedText() ? 'selection' : isEditingText() ? 'text' : 'page'
  );
  // Keeps typing smooth when there is a lot to search.
  const searchedQuery = useDeferredValue(query);

  const livePages = useMemo(() => getLivePages({ spaces, pages }), [spaces, pages]);
  const allTags = useMemo(() => getTags(livePages), [livePages]);
  const hasQuery = !!searchedQuery.trim();
  const hasFilter = !!tags.length || !!filters.length;
  const isSearching = hasQuery || hasFilter;
  const {
    found: matches,
    terms,
    isSimilar,
  } = useMemo(() => {
    const filter = {
      tags,
      spaceId: filters.includes('space') ? space?.id : undefined,
      since: filters.includes('week') ? Date.now() - 7 * DAY : filters.includes('month') ? Date.now() - 30 * DAY : 0,
      isTitleOnly: filters.includes('title'),
    };
    // Notes cannot be beside a page.
    const liveNotes = besideId ? [] : getLiveNotes(notes, spaces);
    const search = (searched: Term[]) => ({
      pages: searchPages(livePages, searched, filter).filter(({ page }) => page.id !== besideId),
      notes: hasQuery ? searchNotes(liveNotes, searched, filter) : [],
    });
    const exactTerms = getTerms(searchedQuery);
    const exact = isSearching ? search(exactTerms) : { pages: [], notes: [] };
    if (!hasQuery || exact.pages.length || exact.notes.length) {
      return { found: exact, terms: exactTerms, isSimilar: false };
    }
    const similarTerms = addSimilar(exactTerms, [...livePages, ...liveNotes]);
    const similar = search(similarTerms);
    return { found: similar, terms: similarTerms, isSimilar: !!similar.pages.length || !!similar.notes.length };
  }, [isSearching, hasQuery, livePages, notes, spaces, searchedQuery, tags, filters, space?.id, besideId]);
  const results = useMemo(
    () =>
      isSearching
        ? matches.pages
        : (besideId ? [...new Set([...recentPages, ...livePages])] : recentPages.slice(0, MAX_RECENT))
            .filter((page) => page.id !== besideId)
            .map((page) => ({ page, snippet: '' })),
    [isSearching, matches, recentPages, livePages, besideId]
  );
  const noteResults = matches.notes;

  const commands = besideId || hasFilter ? [] : [...sources].flatMap((source) => source.current);
  const found = findCommands(commands, searchedQuery);
  const isOnPage = commands.some(({ group }) => group === 'This page');
  const suggested = SUGGESTED[isOnPage ? context : 'app'].flatMap(
    (title) => commands.find((command) => command.title === title) ?? []
  );
  const toItem = (command: Command): Item => ({ id: `command-${command.group}-${command.title}`, command });

  const sections: { title: string; items: Item[] }[] = isListing
    ? [...new Set(found.map(({ group }) => group))].map((group) => ({
        title: group,
        items: found.filter((command) => command.group === group).map(toItem),
      }))
    : [
        {
          title: hasQuery ? 'Commands' : 'Suggested',
          items: (hasQuery ? found : suggested).slice(0, MAX_COMMANDS + 2).map(toItem),
        },
        {
          title: isSearching || besideId ? 'Pages' : 'Recently opened',
          items: results.slice(0, MAX_RESULTS).map((result) => ({ id: `page-${result.page.id}`, result })),
        },
        {
          title: 'Notes',
          items: noteResults
            .slice(0, MAX_NOTES)
            .map((noteResult) => ({ id: `note-${noteResult.note.id}`, noteResult })),
        },
        {
          title: 'New',
          items:
            hasQuery && space && !besideId && !hasFilter
              ? [
                  toItem({
                    title: `Create the page “${searchedQuery.trim()}”`,
                    group: space.name,
                    icon: <AddIcon fontSize="small" />,
                    run: () =>
                      createPage({ spaceId: space.id, parentId: null }, { title: searchedQuery.trim(), content: '' }),
                  }),
                  toItem({
                    title: `Add “${searchedQuery.trim()}” as a note`,
                    group: space.name,
                    icon: <NoteIcon fontSize="small" />,
                    run: () => add(toNoteContent(searchedQuery)),
                  }),
                ]
              : [],
        },
      ].filter(({ items }) => items.length);
  const items = sections.flatMap((section) => section.items);
  // Commands are above the pages, but pages are what is usually searched for.
  const firstPage = items.findIndex(({ result, noteResult }) => result || noteResult);
  const initialIndex =
    !isListing && hasQuery && firstPage !== -1 && !isCommandName(found[0], searchedQuery) ? firstPage : 0;
  const selected = items.at(Math.min(selectedIndex ?? initialIndex, items.length - 1));

  useEffect(() => setSelectedIndex(null), [searchedQuery, tags, filters, isListing]);
  useEffect(() => {
    if (selected) document.getElementById(selected.id)?.scrollIntoView({ block: 'nearest' });
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const getUrl = (page: OpenPage) => (besideId ? besideUrl(besideId, page.id) : pageUrl(page.id));

  const close = (run?: () => void) => {
    onClose();
    // Once the search is gone, and what is behind it can have the keyboard again.
    setTimeout(() => {
      restoreFocus();
      run?.();
    });
  };

  const handleOnPick = ({ command, result, noteResult }: Item) => {
    if (command) close(command.run);
    if (result || noteResult) {
      navigate(result ? getUrl(result.page) : noteUrl(noteResult!.note.id));
      onClose();
    }
  };

  const handleOnKeyDown = (event: KeyboardEvent) => {
    // Enter also confirms a word in an input method, such as for Japanese.
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'Enter') {
      if (!selected) return;
      handleOnPick(selected);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setSelectedIndex(Math.max(0, Math.min(items.length - 1, (selectedIndex ?? initialIndex) + step)));
    } else return;

    event.preventDefault();
  };

  const handleOnToggle = (tag: string) =>
    setTags(tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag]);

  const handleOnFilter = (filter: Filter) =>
    setFilters(
      filters.includes(filter)
        ? filters.filter((item) => item !== filter)
        : [...filters.filter((item) => !(isTime(filter) && isTime(item))), filter]
    );
  const filterLabels: [Filter, string][] = [
    ...(spaces.filter((item) => !item.deletedAt).length > 1 && space
      ? [['space', `Only in ${space.name}`] as [Filter, string]]
      : []),
    ['title', 'Only titles'],
    ['week', 'Changed this week'],
    ['month', 'Changed this month'],
  ];

  const label = besideId ? 'Pick a page to open beside this one' : 'Search pages and commands';

  const renderItem = (item: Item, index: number) => {
    const { id, command, result, noteResult } = item;
    const optionProps = {
      id,
      role: 'option',
      'aria-selected': item === selected,
      tabIndex: -1,
      onMouseMove: () => setSelectedIndex(index),
    };
    const sx: SxProps<Theme> = {
      px: 1.5,
      borderRadius: 2,
      backgroundColor: item === selected ? 'action.selected' : undefined,
    };

    if (command) {
      return (
        <Stack
          key={id}
          {...optionProps}
          direction="row"
          alignItems="center"
          spacing={1.25}
          onClick={() => handleOnPick(item)}
          sx={{ ...sx, minHeight: 40, cursor: 'pointer', '@media (pointer: coarse)': { minHeight: 48 } }}
        >
          <Box display="flex" color="text.secondary">
            {command.icon}
          </Box>
          <Typography noWrap fontWeight={600} flexGrow={1}>
            {command.title}
          </Typography>
          {!isListing && (
            <Typography noWrap variant="body2" color="text.secondary" flexShrink={0} maxWidth="40%">
              {command.group}
            </Typography>
          )}
          {command.shortcut && <Key>{formatShortcut(command.shortcut)}</Key>}
        </Stack>
      );
    }

    const link = result
      ? {
          url: getUrl(result.page),
          icon: <PageIcon icon={result.page.icon} />,
          title: getTitle(result.page),
          detail: [getPath({ spaces, pages }, result.page), ...(result.page.tags ?? []).map((tag) => `#${tag}`)].join(
            '  '
          ),
          snippet: result.snippet,
        }
      : {
          url: noteUrl(noteResult!.note.id),
          icon: null,
          title: getNoteTitle(noteResult!.note),
          detail: spaces.find((item) => item.id === noteResult!.note.spaceId)?.name,
          snippet: noteResult!.snippet,
        };
    return (
      <Link
        key={id}
        {...optionProps}
        href={link.url}
        underline="none"
        color="inherit"
        onClick={(event) => {
          // With one of these the page opens in another tab.
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey) onClose();
        }}
        sx={{ ...sx, display: 'block', py: 1 }}
      >
        <Typography noWrap fontWeight={600}>
          {link.icon}
          <Highlighted text={link.title} terms={terms} />
        </Typography>
        <Typography noWrap variant="body2" color="text.secondary">
          {link.detail}
        </Typography>
        {link.snippet && link.snippet !== link.title && (
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            <Highlighted text={link.snippet} terms={terms} />
          </Typography>
        )}
      </Link>
    );
  };

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={() => close()}
      onKeyDown={(event) => {
        // The keys that open it also close it.
        if (event.key !== '/' || !(event.metaKey || event.ctrlKey)) return;
        event.preventDefault();
        close();
      }}
      // It is put back with the text that was selected.
      disableRestoreFocus
      aria-label="Search"
      data-search
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' }, '& .MuiDialog-paper': { mt: { sm: '12vh' } } }}
    >
      <Stack direction="row" alignItems="center" spacing={1} px={2} py={1.5} borderBottom={1} borderColor="divider">
        <SearchIcon color="action" />
        <InputBase
          fullWidth
          autoFocus
          value={query}
          placeholder={label}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleOnKeyDown}
          inputProps={{
            role: 'combobox',
            'aria-label': label,
            'aria-expanded': !!items.length,
            'aria-controls': 'search-results',
            'aria-activedescendant': selected?.id,
          }}
        />
      </Stack>
      {!isListing && (
        <Stack
          role="group"
          aria-label="Filters"
          direction="row"
          flexWrap="wrap"
          gap={0.75}
          px={2}
          pt={1}
          sx={{ maxHeight: 88, overflow: 'auto', flexShrink: 0 }}
        >
          {filterLabels.map(([filter, text]) => (
            <Chip
              key={filter}
              size="small"
              variant="outlined"
              label={text}
              color={filters.includes(filter) ? 'primary' : 'default'}
              aria-pressed={filters.includes(filter)}
              onClick={() => handleOnFilter(filter)}
            />
          ))}
          {allTags.map((tag) => (
            <Chip
              key={tag}
              size="small"
              label={`#${tag}`}
              color={tags.includes(tag) ? 'primary' : 'default'}
              aria-pressed={tags.includes(tag)}
              onClick={() => handleOnToggle(tag)}
            />
          ))}
        </Stack>
      )}
      {isSearching && !isListing && (
        <Typography role="status" variant="body2" color="text.secondary" px={2} pt={1}>
          {isSimilar && 'Nothing has exactly that. Similar words: '}
          {results.length || !noteResults.length ? count(results.length, 'page') : ''}
          {!!results.length && !!noteResults.length && ' and '}
          {!!noteResults.length && count(noteResults.length, 'note')}
          {results.length > MAX_RESULTS && `, showing the first ${MAX_RESULTS}`}
        </Typography>
      )}
      <Box id="search-results" role="listbox" aria-label={label} p={1} overflow="auto">
        {sections.map((section) => (
          <Box key={section.title} role="group" aria-label={section.title}>
            <Typography aria-hidden variant="body2" color="text.secondary" fontWeight={600} px={1.5} pt={1} pb={0.5}>
              {section.title}
            </Typography>
            {section.items.map((item) => renderItem(item, items.indexOf(item)))}
          </Box>
        ))}
        {isListing && !items.length && (
          <Typography color="text.secondary" px={1.5} py={1}>
            No commands found
          </Typography>
        )}
      </Box>
      {!!commands.length && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          px={2}
          py={0.75}
          borderTop={1}
          borderColor="divider"
          flexShrink={0}
        >
          <Typography variant="body2" color="text.secondary" sx={{ '@media (hover: none)': { visibility: 'hidden' } }}>
            <Key>↑</Key> <Key>↓</Key> to choose, <Key>Enter</Key> to go
          </Typography>
          <Button variant="text" size="small" onClick={() => setIsListing(!isListing)}>
            {isListing ? 'Back to search' : 'All commands'}
          </Button>
        </Stack>
      )}
    </Dialog>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <Box
      component="kbd"
      sx={{
        px: 0.75,
        py: 0.25,
        borderRadius: 1,
        bgcolor: tint(8),
        color: 'text.secondary',
        font: 'inherit',
        fontSize: '0.8125rem',
        whiteSpace: 'nowrap',
        '@media (hover: none)': { display: 'none' },
      }}
    >
      {children}
    </Box>
  );
}
