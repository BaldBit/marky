import { Page, Space } from '@type/workspace.types';

const DEFAULT_STATUSES = ['To do', 'In progress', 'Done'];

/** The columns of the board of a space, with those that only its pages still know at the end. */
export const getStatuses = (space: Pick<Space, 'id' | 'statuses'>, pages: Page[]): string[] => [
  ...new Set([
    ...(space.statuses ?? DEFAULT_STATUSES),
    ...pages.flatMap((page) => (page.spaceId === space.id && page.status ? [page.status] : [])),
  ]),
];
