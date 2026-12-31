import { useMemo } from 'react';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { writeOutLists } from '@utils/pageLists';

/** The text of a page for where there is no editor, with its page lists as links. */
export const useWrittenOut = (page: Page, content = page.content) => {
  const { spaces, pages } = useStore();
  return useMemo(() => writeOutLists(content, page, { spaces, pages }), [content, page, spaces, pages]);
};
