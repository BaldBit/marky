import { expect, test } from 'vitest';

import { htmlToMarkdown } from './htmlToMarkdown';

const table = (rows: string) => htmlToMarkdown(`<table>${rows}</table>`);

test('converts a table with a header and alignment', () => {
  expect(
    table(
      '<thead><tr><th align="right">A</th><th style="text-align:center">B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody>'
    )
  ).toBe('| A | B |\n| --: | :-: |\n| 1 | 2 |');
});

test('uses the first row as header when a table has none, across several sections', () => {
  expect(
    table('<tbody><tr><td>a</td></tr></tbody><tbody><tr><td>b</td></tr></tbody><tfoot><tr><td>c</td></tr></tfoot>')
  ).toBe('| a |\n| --- |\n| b |\n| c |');
});

test('keeps cells on one line, escapes pipes and pads merged columns', () => {
  expect(table('<tr><th colspan="2">T</th></tr><tr><td>a|b<br>c</td><td><p>d</p><p>e</p></td></tr>')).toBe(
    '| T |  |\n| --- | --- |\n| a\\|b c | d e |'
  );
});

test('handles an empty table', () => {
  expect(table('')).toBe('');
});

test('keeps the language and line breaks of code blocks', () => {
  expect(htmlToMarkdown('<pre><code class="language-ts">a&lt;b\n  c</code></pre>')).toBe('```ts\na<b\n  c\n```');
  expect(htmlToMarkdown('<pre>a<br>b</pre>')).toBe('```\na\nb\n```');
});

test('uses a longer fence when the code contains one', () => {
  expect(htmlToMarkdown('<pre>```\nx\n```</pre>')).toBe('````\n```\nx\n```\n````');
});

test('escapes text that would otherwise become HTML', () => {
  expect(htmlToMarkdown('<p>&lt;div&gt; {x}</p>')).toBe('\\<div> {x}');
});

test('converts links and images, leaving anchors without a target as text', () => {
  expect(htmlToMarkdown('<a href="/a(b) c">x</a> <a name="top">y</a> <img src="i.png">')).toBe(
    '[x](/a\\(b\\)%20c) y ![](i.png)'
  );
});

test('drops content that a page does not show', () => {
  expect(
    htmlToMarkdown(
      '<html><head><title>T</title><style>p{}</style></head><body><p>x</p><script>1</script></body></html>'
    )
  ).toBe('x');
});

test('converts what Google Docs copies', () => {
  const html = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><h2><span style="font-weight:400">T</span></h2>
    <p><span style="font-weight:400">a </span><span style="font-weight:700">b</span><span style="font-weight:700;font-style:italic">c</span></p>
    <ul><li><p><span>one</span></p></li><ul><li><p><span>nested</span></p></li></ul><li><p><span>two</span></p></li></ul></b>`;

  expect(htmlToMarkdown(html)).toBe('## T\n\na **b*c***\n\n* one\n  * nested\n* two');
});

test('converts what Word copies, with lists that are written as paragraphs', () => {
  const item = (level: number, marker: string, text: string) =>
    `<p class=MsoListParagraph style='mso-list:l0 level${level} lfo1'><![if !supportLists]><span style='mso-list:Ignore'>${marker}<span>&nbsp;</span></span><![endif]>${text}<o:p></o:p></p>`;
  const html = `<html><head><style>p{}</style></head><body><p class=MsoTitle>Title</p>${item(1, '1.', 'one')}${item(
    2,
    'o',
    'inner'
  )}${item(1, '2.', 'two')}<p class=MsoNormal>end<o:p>&nbsp;</o:p></p></body></html>`;

  expect(htmlToMarkdown(html)).toBe('# Title\n\n1. one\n   * inner\n2. two\n\nend');
});

test('does not keep links that run scripts', () => {
  expect(htmlToMarkdown('<a href="java&#10;script:alert(1)">x</a>')).toBe('x');
});

test('turns Confluence panels into the matching notes', () => {
  const panel = (kind: string) =>
    `<div class="confluence-information-macro confluence-information-macro-${kind}"><p>a</p><ul><li>b</li></ul></div>`;

  expect(htmlToMarkdown(panel('tip'))).toBe('> [!TIP]\n> a\n> \n> * b');
  expect(htmlToMarkdown(panel('note'))).toContain('[!WARNING]');
  expect(htmlToMarkdown(panel('warning'))).toContain('[!CAUTION]');
  expect(htmlToMarkdown(panel('information'))).toContain('[!NOTE]');
});
