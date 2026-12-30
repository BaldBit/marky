import { useCallback } from 'react';

import { useStore } from '@store';
import { NewPage, PageLocation } from '@type/workspace.types';

import { navigate, pageUrl } from './useRoute';

/** Returns a function that creates a page, which is empty unless one is given, and opens it. */
export const useCreatePage = () => {
  const { workspace } = useStore();

  return useCallback(
    async (location: PageLocation, content: NewPage = { title: '', content: '' }) => {
      const [page] = await workspace.createPages(location, [content]);
      if (page) navigate(pageUrl(page.id));
    },
    [workspace]
  );
};
