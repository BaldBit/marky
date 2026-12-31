import { useMemo, useState } from 'react';
import { $createLinkNode } from '@lexical/link';
import { addComposerChild$, realmPlugin } from '@mdxeditor/editor';
import { $createTextNode, TextNode } from 'lexical';
import uuid from 'short-uuid';

import { useStore } from '@store';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { getLivePages, getPath } from '@utils/pageTree';

import TypeaheadMenu, { TypeaheadOption } from './TypeaheadMenu';

const MAX_OPTIONS = 8;

/** Matches "[[" and what is typed after it. */
const findTrigger = (text: string) => {
  const match = /\[\[([^[\]]{0,75})$/.exec(text);
  return match && { leadOffset: match.index, matchingString: match[1], replaceableString: match[0] };
};

class PageOption extends TypeaheadOption {
  constructor(title: string, path: string, readonly pageId?: string) {
    super(pageId ?? 'create', title, path);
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
    <TypeaheadMenu
      label="Link to a page"
      options={options}
      findTrigger={findTrigger}
      onQueryChange={setQuery}
      onSelect={handleOnSelect}
    />
  );
}

export const pageLinkPlugin = realmPlugin<{ page: Page }>({
  init: (realm, params) => {
    const { page } = params!;
    realm.pub(addComposerChild$, () => <PageLinkMenu page={page} />);
  },
});
