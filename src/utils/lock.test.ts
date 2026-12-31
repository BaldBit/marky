// @vitest-environment node
import { expect, test } from 'vitest';

import { createLockKey, seal, unseal } from './lock';

const content = { content: 'Secret ✓ text '.repeat(2000), comments: [] };

test('only opens a locked page with its password', async () => {
  const key = await createLockKey('pass word é');
  const [first, second] = [await seal(content, key, ['i1']), await seal(content, key, [])];

  expect(JSON.stringify(first)).not.toContain('Secret');
  expect(first.imageIds).toEqual(['i1']);
  // The same text never looks the same twice.
  expect(first.iv).not.toBe(second.iv);
  expect(first.data).not.toBe(second.data);

  // Typed with a separate accent, as some keyboards do.
  const opened = await unseal(first, 'pass word e\u0301');
  expect(opened).toMatchObject(content);
  await expect(unseal(first, 'pass word')).rejects.toThrow('not right');

  const again = await seal({ content: 'changed' }, opened.key, []);
  expect((await unseal(again, 'pass word é')).content).toBe('changed');
  // Making a key is slow on purpose, and slower still on a busy computer.
}, 30_000);
