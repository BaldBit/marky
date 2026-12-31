// @vitest-environment node
import { expect, test } from 'vitest';

import { withNewIds } from './backup';
import { createExampleSpace, EXAMPLE_PASSWORD } from './exampleSpace';
import { findImageIdsOf, findPageIds } from './links';
import { unseal } from './lock';
import { getDueGroup, findTasks } from './tasks';

test('makes an example space in which everything fits together', async () => {
  const { spaces, pages, images, originals, versions, notes, noteGroups } = withNewIds(await createExampleSpace());
  const ids = pages.map(({ id }) => id);
  const imageIds = images.map(({ id }) => id);

  expect(new Set(ids).size).toBe(pages.length);
  pages.forEach((page) => {
    expect(page.spaceId).toBe(spaces[0].id);
    if (page.parentId) expect(ids).toContain(page.parentId);
    findPageIds(page.content).forEach((id) => expect(ids).toContain(id));
    findImageIdsOf(page).forEach((id) => expect(imageIds).toContain(id));
    page.comments?.forEach(({ before, quote }) => expect(page.content).toContain(before + quote));
    if (page.status) expect(spaces[0].statuses).toContain(page.status);
  });
  [...originals, ...versions].forEach(({ pageId }) => expect(ids).toContain(pageId));

  notes.forEach((note) => {
    expect(note.spaceId).toBe(spaces[0].id);
    if (note.groupId) expect(noteGroups.map(({ id }) => id)).toContain(note.groupId);
    findPageIds(note.content).forEach((id) => expect(ids).toContain(id));
  });

  const groups = pages.flatMap(({ content }) => findTasks(content)).map((task) => getDueGroup(task));
  expect(new Set(groups)).toEqual(new Set(['Overdue', 'Today', 'Next 7 days', 'Later', 'No date']));

  const locked = pages.find(({ lock }) => lock);
  expect(locked?.content).toBe('');
  expect((await unseal(locked!.lock!, EXAMPLE_PASSWORD)).content).toContain('password');
  // Making a key is slow on purpose.
}, 30_000);
