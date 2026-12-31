import { useSyncExternalStore } from 'react';

export type Route = { view: 'home' | 'trash' | 'tasks' | 'board' } | { view: 'page' | 'space'; id: string };

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

const parseRoute = (hash: string): Route => {
  const [, view, id] = hash.split('/');

  if (view === 'trash' || view === 'tasks' || view === 'board') return { view };
  if ((view === 'page' || view === 'space') && id) return { view, id };
  return { view: 'home' };
};

/** The address is kept in the hash because the app is served as static files from any folder. */
export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));

export { pageLink as pageUrl } from '@utils/links';
export const spaceUrl = (id: string) => `#/space/${id}`;
export const TRASH_URL = '#/trash';
export const TASKS_URL = '#/tasks';
export const BOARD_URL = '#/board';

export const navigate = (url: string) => {
  window.location.hash = url;
};
