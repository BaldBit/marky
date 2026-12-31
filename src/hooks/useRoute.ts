import { useSyncExternalStore } from 'react';

import { pageLink } from '@utils/links';

export type Route =
  | { view: 'home' | 'trash' | 'tasks' | 'board' | 'calendar' }
  /** The second page is beside the first one. */
  | { view: 'page'; id: string; besideId?: string }
  | { view: 'space'; id: string }
  /** With an id, that note is open. */
  | { view: 'notes'; id?: string };

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

const parseRoute = (hash: string): Route => {
  const [, view, id, besideId] = hash.split('/');

  if (view === 'trash' || view === 'tasks' || view === 'board' || view === 'calendar') return { view };
  if (view === 'page' && id) return { view, id, besideId: besideId === id ? undefined : besideId || undefined };
  if (view === 'notes') return { view, id: id || undefined };
  if (view === 'space' && id) return { view, id };
  return { view: 'home' };
};

/** The address is kept in the hash because the app is served as static files from any folder. */
export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));

export { pageLink as pageUrl };
export const spaceUrl = (id: string) => `#/space/${id}`;
export const TRASH_URL = '#/trash';
export const TASKS_URL = '#/tasks';
export const BOARD_URL = '#/board';
export const CALENDAR_URL = '#/calendar';
export const NOTES_URL = '#/notes';
export const noteUrl = (id: string) => `${NOTES_URL}/${id}`;
export const besideUrl = (id: string, besideId: string) => `${pageLink(id)}/${besideId}`;

export const navigate = (url: string) => {
  window.location.hash = url;
};

/** Goes to another address without leaving the current one in the history, as for something that closes. */
export const redirect = (url: string) => window.location.replace(url);
