import { KeyboardEvent, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Box, Chip, Dialog, InputBase, Link, Stack, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/SearchRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { navigate, pageUrl } from '@hooks/useRoute';
import { count, getTitle } from '@utils/index';
import { getLivePages, getPath } from '@utils/pageTree';
import { getTerms, searchPages } from '@utils/search';
import { getTags } from '@utils/tags';
import PageIcon from '@ui/PageIcon';

const MAX_RESULTS = 50;
const getOptionId = (page: OpenPage) => `result-${page.id}`;

/** Marks the words that were searched for. */
function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;

  // The longest come first, so that a word is not cut short by another one that it starts with.
  const words = [...terms]
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Splitting by a group puts the matches at the odd places.
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'));

  return <>{parts.map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))}</>;
}

type Props = {
  recentPages: OpenPage[];
  initialTags: string[];
  onClose: () => void;
};

/** Searches every space. Shows the recently opened pages until there is something to search for. */
export default function SearchDialog({ recentPages, initialTags, onClose }: Props) {
  const { spaces, pages } = useStore();
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState(initialTags);
  const [selectedIndex, setSelectedIndex] = useState(0);
  // Keeps typing smooth when there is a lot to search.
  const searchedQuery = useDeferredValue(query);

  const livePages = useMemo(() => getLivePages({ spaces, pages }), [spaces, pages]);
  const allTags = useMemo(() => getTags(livePages), [livePages]);
  const isSearching = !!searchedQuery.trim() || !!tags.length;
  const results = useMemo(
    () =>
      isSearching ? searchPages(livePages, searchedQuery, tags) : recentPages.map((page) => ({ page, snippet: '' })),
    [isSearching, livePages, searchedQuery, tags, recentPages]
  );
  const shown = results.slice(0, MAX_RESULTS);
  const terms = getTerms(searchedQuery);
  const selected = shown.at(Math.min(selectedIndex, shown.length - 1))?.page;

  useEffect(() => setSelectedIndex(0), [searchedQuery, tags]);
  useEffect(() => {
    if (selected) document.getElementById(getOptionId(selected))?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const handleOnKeyDown = (event: KeyboardEvent) => {
    // Enter also confirms a word in an input method, such as for Japanese.
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'Enter') {
      if (!selected) return;
      navigate(pageUrl(selected.id));
      onClose();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setSelectedIndex((index) => Math.max(0, Math.min(shown.length - 1, index + step)));
    } else return;

    event.preventDefault();
  };

  const handleOnToggle = (tag: string) =>
    setTags(tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag]);

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={onClose}
      aria-label="Search"
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' }, '& .MuiDialog-paper': { mt: { sm: '12vh' } } }}
    >
      <Stack direction="row" alignItems="center" spacing={1} px={2} py={1.5} borderBottom={1} borderColor="divider">
        <SearchIcon color="action" />
        <InputBase
          fullWidth
          autoFocus
          value={query}
          placeholder="Search all pages"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleOnKeyDown}
          inputProps={{
            role: 'combobox',
            'aria-label': 'Search all pages',
            'aria-expanded': !!shown.length,
            'aria-controls': 'search-results',
            'aria-activedescendant': selected && getOptionId(selected),
          }}
        />
      </Stack>
      {!!allTags.length && (
        <Stack
          role="group"
          aria-label="Filter by tag"
          direction="row"
          flexWrap="wrap"
          gap={0.75}
          px={2}
          py={1}
          sx={{ maxHeight: 88, overflow: 'auto', flexShrink: 0 }}
        >
          {allTags.map((tag) => (
            <Chip
              key={tag}
              size="small"
              label={tag}
              color={tags.includes(tag) ? 'primary' : 'default'}
              aria-pressed={tags.includes(tag)}
              onClick={() => handleOnToggle(tag)}
            />
          ))}
        </Stack>
      )}
      <Typography role="status" variant="body2" color="text.secondary" px={2} pt={1}>
        {!isSearching && (shown.length ? 'Recently opened' : 'Type to search titles, text and tags')}
        {isSearching && (results.length ? count(results.length, 'page') : 'No pages found')}
        {results.length > MAX_RESULTS && `, showing the first ${MAX_RESULTS}`}
      </Typography>
      <Box id="search-results" role="listbox" aria-label="Pages" p={1} overflow="auto">
        {shown.map(({ page, snippet }, index) => (
          <Link
            key={page.id}
            id={getOptionId(page)}
            role="option"
            aria-selected={page === selected}
            tabIndex={-1}
            href={pageUrl(page.id)}
            underline="none"
            color="inherit"
            onMouseMove={() => setSelectedIndex(index)}
            onClick={(event) => {
              // With one of these the page opens in another tab.
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey) onClose();
            }}
            sx={{
              display: 'block',
              px: 1.5,
              py: 1,
              borderRadius: 2,
              backgroundColor: page === selected ? 'action.selected' : undefined,
            }}
          >
            <Typography noWrap fontWeight={600}>
              <PageIcon icon={page.icon} />
              <Highlighted text={getTitle(page)} terms={terms} />
            </Typography>
            <Typography noWrap variant="body2" color="text.secondary">
              {[getPath({ spaces, pages }, page), ...(page.tags ?? []).map((tag) => `#${tag}`)].join('  ')}
            </Typography>
            {snippet && (
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                <Highlighted text={snippet} terms={terms} />
              </Typography>
            )}
          </Link>
        ))}
      </Box>
    </Dialog>
  );
}
