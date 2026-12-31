import { useMemo, useState } from 'react';
import { ListItemText, MenuItem, MenuList, Paper, Popper } from '@mui/material';
import { $createLinkNode } from '@lexical/link';
import { LexicalTypeaheadMenuPlugin, MenuOption } from '@lexical/react/LexicalTypeaheadMenuPlugin';
import { addComposerChild$, realmPlugin } from '@mdxeditor/editor';
import { $createTextNode, TextNode } from 'lexical';
import uuid from 'short-uuid';

import { useStore } from '@store';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { getLivePages, getPath } from '@utils/pageTree';

const MAX_OPTIONS = 8;

/** Matches "[[" and what is typed after it. */
const findTrigger = (text: string) => {
  const match = /\[\[([^[\]]{0,75})$/.exec(text);
  return match && { leadOffset: match.index, matchingString: match[1], replaceableString: match[0] };
};

const getCaretRect = () => window.getSelection()?.getRangeAt(0).getBoundingClientRect() ?? new DOMRect();

class PageOption extends MenuOption {
  constructor(readonly title: string, readonly path: string, readonly pageId?: string) {
    super(pageId ?? 'create');
  }
}

/** A menu that opens after "[[" is typed, and links to the chosen page or to a new one. */
function PageLinkMenu({ page }: { page: Page }) {
  const { spaces, pages, workspace } = useStore();
  const [query, setQuery] = useState<string | null>(null);

  const options = useMemo(() => {
    if (query === null) return [];

    const search = query.trim().toLowerCase();
    const matches = getLivePages({ spaces, pages })
      .filter((item) => item.id !== page.id && getTitle(item).toLowerCase().includes(search))
      // Titles that start with the query come first, and then the pages of this space.
      .sort(
        (a, b) =>
          Number(getTitle(b).toLowerCase().startsWith(search)) - Number(getTitle(a).toLowerCase().startsWith(search)) ||
          Number(b.spaceId === page.spaceId) - Number(a.spaceId === page.spaceId) ||
          getTitle(a).localeCompare(getTitle(b))
      )
      .slice(0, MAX_OPTIONS)
      .map((item) => new PageOption(getTitle(item), getPath({ spaces, pages }, item), item.id));

    return search ? [...matches, new PageOption(query.trim(), 'Create a subpage')] : matches;
  }, [query, spaces, pages, page.id, page.spaceId]);

  const handleOnSelect = (option: PageOption, typed: TextNode | null, closeMenu: () => void) => {
    const id = option.pageId ?? uuid.generate();
    if (!option.pageId) {
      workspace.createPages({ spaceId: page.spaceId, parentId: page.id }, [{ id, title: option.title, content: '' }]);
    }

    const link = $createLinkNode(pageUrl(id)).append($createTextNode(option.title));
    typed?.replace(link);
    link.selectNext();
    closeMenu();
  };

  return (
    <LexicalTypeaheadMenuPlugin<PageOption>
      options={options}
      triggerFn={findTrigger}
      onQueryChange={setQuery}
      onSelectOption={handleOnSelect}
      menuRenderFn={(_, { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }) =>
        options.length ? (
          // The library's own position covers the text when the menu opens upwards.
          <Popper
            open
            anchorEl={{ getBoundingClientRect: getCaretRect }}
            placement="bottom-start"
            sx={{ zIndex: 'modal' }}
          >
            <Paper
              elevation={8}
              sx={{ width: 320, maxHeight: 320, overflow: 'auto', my: 0.5, border: 1, borderColor: 'divider' }}
            >
              <MenuList dense aria-label="Link to a page">
                {options.map((option, index) => (
                  <MenuItem
                    key={option.key}
                    ref={option.setRefElement}
                    selected={index === selectedIndex}
                    // The focus has to stay in the text.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectOptionAndCleanUp(option)}
                    sx={{ display: 'block' }}
                  >
                    <ListItemText
                      primary={option.title}
                      secondary={option.path}
                      primaryTypographyProps={{ noWrap: true }}
                      secondaryTypographyProps={{ noWrap: true }}
                    />
                  </MenuItem>
                ))}
              </MenuList>
            </Paper>
          </Popper>
        ) : null
      }
    />
  );
}

export const pageLinkPlugin = realmPlugin<{ page: Page }>({
  init: (realm, params) => {
    const { page } = params!;
    realm.pub(addComposerChild$, () => <PageLinkMenu page={page} />);
  },
});
