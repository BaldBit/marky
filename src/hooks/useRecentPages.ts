import { useEffect, useMemo } from 'react';

import { useStore } from '@store';
import { RECENT_PAGES_KEY } from '@constants/index';
import { getLivePages } from '@utils/pageTree';

import { useLocalStorage } from './useLocalStorage';

const MAX_PAGES = 10;

/** Remembers which pages were opened in this browser, and returns them with the latest first. */
export const useRecentPages = (openPageId?: string) => {
  const { spaces, pages } = useStore();
  const [ids, setIds] = useLocalStorage<string[]>(RECENT_PAGES_KEY, []);
  const exists = pages.some((page) => page.id === openPageId);

  useEffect(() => {
    if (openPageId && exists) setIds([openPageId, ...ids.filter((id) => id !== openPageId)].slice(0, MAX_PAGES));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openPageId, exists]);

  return useMemo(() => {
    const byId = new Map(getLivePages({ spaces, pages }).map((page) => [page.id, page]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }, [ids, spaces, pages]);
};
