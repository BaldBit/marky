import { expect, test, vi } from 'vitest';

import { createBookmark, previewClip, readClip, readShare } from './clip';

/** Presses the bookmark on a page, and returns what Marky gets. */
const press = (body: string, select?: string) => {
  document.title = 'The title - Site';
  document.body.innerHTML = body;
  getSelection()!.removeAllRanges();
  if (select) getSelection()!.selectAllChildren(document.querySelector(select)!);
  const open = vi.spyOn(window, 'open').mockReturnValue(window);
  const code = decodeURIComponent(createBookmark('https://marky.test/app/').replace(/^javascript:/, ''));
  window.eval(code);
  const [url] = open.mock.calls[0] as [string];
  open.mockRestore();
  expect(url.startsWith('https://marky.test/app/#/clip/')).toBe(true);
  return readClip(new URL(url).hash)!;
};

test('takes the article of a page, without what is around it', () => {
  const clip = press(
    `<header>Logo</header><nav>Menu</nav><article><h1>The title</h1><p onclick="x()">Some <b>“text”</b> &amp; 100%
    <a href="/there">link</a></p><img src="/a.png" alt="A"><pre class="language-js">let a;\nlet b;</pre>
    <script>bad()</script><div style="visibility: hidden">Menu</div><aside>Related</aside></article><footer>Foot</footer>`
  );

  expect(clip).toMatchObject({ title: 'The title - Site', url: 'http://localhost:3000/' });
  expect(previewClip(clip)).toBe(
    'Some **“text”** & 100% [link](http://localhost:3000/there)\n\n![A](http://localhost:3000/a.png)\n\n```js\nlet a;\nlet b;\n```'
  );
});

test('takes only what is selected', () => {
  expect(previewClip(press('<article><p>One</p><p id="two">Two</p></article>', '#two'))).toBe('Two');
});

test('refuses an address that is not from the bookmark', () => {
  const toHash = (value: unknown) => `#/clip/${encodeURIComponent(JSON.stringify(value))}`;

  expect(readClip('#/page/a')).toBeUndefined();
  expect(readClip('#/clip/%')).toBeUndefined();
  expect(readClip(toHash(['a', 'b']))).toBeUndefined();
  expect(readClip(toHash(['a', 'b', 1]))).toBeUndefined();
  expect(readClip(toHash(['t', 'javascript:alert(1)', '']))).toEqual({ title: 't', url: '', html: '' });
  const html = '<img src="x" onerror="bad()"><a href="javascript:bad()">a</a><script>bad()</script>';
  expect(previewClip({ title: '', url: '', html })).not.toContain('bad');
});

test('reads what the share menu of a phone sends', () => {
  const share = (values: Record<string, string>) =>
    readShare(`?${new URLSearchParams(Object.entries(values).map(([name, value]) => [`share-${name}`, value]))}`);

  // A site, as browsers share it.
  const site = share({ title: 'A & B', text: 'https://a.test/x?y=1' })!;
  expect(site).toMatchObject({ title: 'A & B', url: 'https://a.test/x?y=1' });
  expect(previewClip(site)).toBe('[A & B](https://a.test/x?y=1)');
  // Words that were selected on it.
  const quote = share({ text: '"One <b>\ntwo\n\nthree"\n https://a.test/#:~:text=One' })!;
  expect(quote).toMatchObject({ title: '"One <b>', url: 'https://a.test/#:~:text=One' });
  expect(previewClip(quote)).toMatch(/^"One \\?<b>\\?\s*\n"?two\n\nthree"$/);
  // Other apps use the fields in their own ways.
  expect(share({ url: 'https://a.test/x' })).toMatchObject({ title: 'a.test', url: 'https://a.test/x' });
  expect(previewClip(share({ title: 'Only this' })!)).toBe('Only this');
  expect(share({ text: 'Hi', url: 'javascript:bad()' })).toMatchObject({ title: 'Hi', url: '' });
  expect(share({ text: 'https://' })).toMatchObject({ url: '' });
  expect(share({ text: ' ' })).toBeUndefined();
  expect(readShare('')).toBeUndefined();
});
