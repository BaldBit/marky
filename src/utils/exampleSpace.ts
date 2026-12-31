import { BackupData, Note, Page, PageVersion } from '@type/workspace.types';

import { newImage } from './images';
import { imageLink, pageLink } from './links';
import { createLockKey, seal } from './lock';
import { getDay } from './tasks';

/** Opens the locked page of the example space. It is written on its first page. */
export const EXAMPLE_PASSWORD = 'example123';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const code = (language: string, ...lines: string[]) => ['```' + language, ...lines, '```'].join('\n');

const HILLS = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 1200 400">
<rect width="1200" height="400" fill="#80cbc4"/><circle cx="930" cy="110" r="50" fill="#fff8e1"/>
<path d="M0 270 260 120 520 290 800 150 1200 300V400H0Z" fill="#26a69a"/>
<path d="M0 340 330 230 700 350 1000 250 1200 330V400H0Z" fill="#00695c"/></svg>`;

const due = (fromNow: number) => `📅 ${getDay(fromNow)}`;

const start = `This space has something to try for every feature. Change or delete anything you like. To start over, move this space to the trash under **Space options**, and add a new one from **Settings and backup**.

## Write

* Type \`/\` on an empty line to insert something. [Everything a page can hold](${pageLink('blocks')}) has one of each.
* Select words and press **Comment**. [Spring release](${pageLink('launch')}) has comments, open and resolved.
* Type \`[[\` to link to a page. Rest the pointer on a link to see the start of that page.
* Press **⌘/** or **Ctrl+/** for the search and commands. Try it with words selected as well.

## Organize

* [Spring release](${pageLink('launch')}) has pages inside. Duplicate it with and without them.
* Press **Select** above the pages in the sidebar to move, tag or trash several.
* The **Board** has four columns, and **Tasks** and **Calendar** have tasks that are overdue, due today and due later.
* **Notes** has a canvas with groups. Switch to the grid or list, or turn a group into a page.
* [Page lists](${pageLink('lists')}) keep themselves up to date. Change a tag or a status and look again.
* **Trash** has a page to restore, and **New page** offers the template “Weekly review”.

## Find and change

* [Find and replace](${pageLink('replace')}) has words to replace.
* [Support handbook](${pageLink(
  'support'
)}) has earlier versions under **History**, and is named without a link in another page.
* [Imported page](${pageLink('imported')}) still has the file that it came from.

## Read and share

* [A long page](${pageLink('long')}) is for the outline, focus mode, slides and printing.
* Open two pages side by side from the menu of a page.
* The password of [Salaries](${pageLink('locked')}) is \`${EXAMPLE_PASSWORD}\`.
* **Space options**, on the home of this space, downloads it or makes a website of it.`;

const launch = `Everything we need for the **spring release**, in one place. The support handbook has the answers for customers.

> [!TIP]
> New here? Read [How we write](${pageLink('write')}) first. It takes two minutes.

## Goals

* Ship the [new onboarding](${pageLink('onboarding')}) to everyone
* Answer support questions within a day

## Plan

### Before launch

* [x] Agree on the scope
* [ ] Test with five customers ${due(-3)}
* [ ] Write the release notes ${due(0)}

### Launch day

${code(
  'mermaid',
  'flowchart LR',
  '  A[Final check] --> B{All green?}',
  '  B -- Yes --> C[Publish]',
  '  B -- No --> D[Fix and repeat]'
)}

* [ ] Publish at 10:00 ${due(4)}
* [ ] Tell the community ${due(4)}

### After launch

* [ ] Collect feedback for two weeks ${due(18)}
* [ ] Thank everyone who helped

## Open questions

Which markets come first?`;

const blocks = (
  image: string
) => `Text can be **bold**, *italic*, <u>underlined</u> or \`code\`, and link to [another page](${pageLink(
  'write'
)}) or [a site](https://github.com/BaldBit/marky).

## Lists

* One
* Two
  * Inside two

1. First
2. Second

* [x] A task that is done
* [ ] A task with a date ${due(1)}

## Notes

> [!NOTE]
> Something to know.

> [!TIP]
> Something that helps.

> [!WARNING]
> Something to be careful with.

> [!CAUTION]
> Something dangerous.

> A quote is a plain one.

## Table

| Plan | Price | Seats |
| --- | --- | --- |
| Small | 5 | 3 |
| Large | 20 | 25 |

## Collapsible section

<details>
<summary>Open me</summary>

The text inside, with a [link](${pageLink('start')}).

</details>

## Image

![Hills under a low sun](${image})

## Diagram

${code('mermaid', 'sequenceDiagram', '  Customer->>Support: Question', '  Support-->>Customer: Answer')}

## Code

${code('js', 'const greet = (name) => `Hello ${name}`;', "greet('Marky');")}

***

The line above starts a new slide.`;

const lists = `Each list has a rule. Press **Edit list** to change it.

## In progress

${code('pages', 'inside: this space', 'status: In progress', 'order: title')}

## Tagged product

${code('pages', 'inside: this space', 'tags: product', 'order: sidebar')}

## Changed in the last three days

${code('pages', 'inside: this space', 'changed in days: 3', 'order: changed')}`;

const replace = `Open **Find and replace…** in the menu of this page and look for "color".

The color of the button is the color of the logo. Color names start with a capital: Color, not color.

Whole words only leaves "colorful" and "watercolor" alone. The [address of a link about color](https://example.com/color) does not change.`;

const long = ['Morning', 'Noon', 'Evening']
  .map((part, index) => {
    const steps = ['Prepare', 'Do it', 'Look back'].map(
      (step) =>
        `### ${step}\n\n${`${step} in the ${part.toLowerCase()}, and write down what you learn. `.repeat(8).trim()}`
    );
    return [`## ${index + 1}. ${part}`, ...steps].join('\n\n');
  })
  .join('\n\n');

const support = (reply: string, ...rest: string[]) =>
  ['Be kind and be quick.', '## First reply', reply, ...rest].join('\n\n');

type Example = Omit<Partial<Page>, 'updatedAt'> & Pick<Page, 'id' | 'title' | 'content'> & { hoursAgo?: number };

/**
 * Makes a space with something to try for every feature. Dates are counted from now, so that there is always a task
 * that is overdue and one that is due today. The ids are the same every time, so give it new ones before storing it.
 */
export const createExampleSpace = async (): Promise<BackupData> => {
  const now = Date.now();
  const image = newImage('hills.svg', 'image/svg+xml', new TextEncoder().encode(HILLS));
  const lock = await seal(
    {
      content:
        'Only those with the password can read this.\n\n| Who | Amount |\n| --- | --- |\n| A | 100 |\n| B | 120 |',
    },
    await createLockKey(EXAMPLE_PASSWORD),
    []
  );

  const examples: Example[] = [
    { id: 'start', title: 'Start here', icon: '👋', cover: 'teal', isFavourite: true, content: start },
    {
      id: 'launch',
      title: 'Spring release',
      icon: '🚀',
      cover: imageLink(image.id),
      status: 'In progress',
      tags: ['launch', 'product'],
      isFavourite: true,
      content: launch,
      comments: [
        {
          id: 'hours',
          text: 'Could we make this one hour on weekdays?',
          quote: 'within a day',
          before: 'Answer support questions ',
          createdAt: now - 5 * HOUR,
        },
        { id: 'page', text: 'This page is ready to share.', quote: '', before: '', createdAt: now - 3 * HOUR },
        {
          id: 'markets',
          text: 'The two that we already support.',
          quote: 'Which markets come first?',
          before: '',
          createdAt: now - 26 * HOUR,
          isResolved: true,
        },
      ],
    },
    {
      id: 'notes',
      parentId: 'launch',
      title: 'Release notes',
      icon: '📝',
      status: 'In progress',
      tags: ['launch'],
      content: `Draft for the [release](${pageLink('launch')}).\n\n* [ ] Add screenshots ${due(2)}`,
    },
    {
      id: 'interviews',
      parentId: 'launch',
      title: 'Customer interviews',
      icon: '💬',
      status: 'Done',
      tags: ['research', 'product'],
      source: 'Calls with five customers',
      hoursAgo: 80,
      content:
        '## What they said\n\n* Search is what they use most\n* Setting up takes too long\n\n* [x] Thank everyone',
    },
    {
      id: 'quotes',
      parentId: 'interviews',
      title: 'Quotes',
      icon: '🗣️',
      tags: ['research'],
      hoursAgo: 80,
      content: '> I find everything in seconds.\n\n> The first day was hard.',
    },
    {
      id: 'onboarding',
      title: 'New onboarding',
      icon: '🧭',
      cover: 'sunrise',
      status: 'To do',
      tags: ['product'],
      hoursAgo: 30,
      content: `* [ ] Sketch the first screen ${due(-1)}\n* [ ] Show it to the team ${due(
        9
      )}\n* [ ] Pick the example pages`,
    },
    {
      id: 'write',
      title: 'How we write',
      icon: '✍️',
      cover: 'dusk',
      status: 'Done',
      tags: ['guide'],
      hoursAgo: 100,
      content: 'Short words. Clear headings. One idea in a paragraph.',
    },
    {
      id: 'support',
      title: 'Support handbook',
      icon: '🛟',
      status: 'Done',
      tags: ['guide'],
      hoursAgo: 2,
      content: support(
        'Answer within a day, also when the answer is that you need more time.',
        '## Hard questions',
        `Ask in the team, and add the answer to [How we write](${pageLink('write')}) when it is about words.`
      ),
    },
    {
      id: 'ideas',
      title: 'Ideas for later',
      icon: '💡',
      status: 'Ideas',
      tags: ['product'],
      content: '* Stickers\n* A song',
    },
    { id: 'blocks', title: 'Everything a page can hold', icon: '🧱', content: blocks(imageLink(image.id)) },
    { id: 'lists', title: 'Page lists', icon: '🗂️', content: lists },
    { id: 'replace', title: 'Find and replace', icon: '🔁', content: replace },
    { id: 'long', title: 'A long page', icon: '📜', cover: 'forest', content: long },
    {
      id: 'imported',
      title: 'Imported page',
      icon: '📥',
      source: 'https://example.com/handbook',
      hasOriginal: true,
      content: '## From a file\n\nThis page was an HTML file. **Dates and source** in its menu leads to the original.',
    },
    { id: 'locked', title: 'Salaries', icon: '💰', content: '', lock },
    {
      id: 'review',
      title: 'Weekly review',
      icon: '🔎',
      isTemplate: true,
      content: '## Went well\n\n*\n\n## To improve\n\n*\n\n## Next week\n\n* [ ] First task',
    },
    { id: 'old', title: 'Old plan', icon: '🗑️', content: 'Restore me, or delete me for good.', deletedAt: now - HOUR },
  ];

  const version = (hoursAgo: number, content: string): PageVersion => ({
    pageId: 'support',
    title: 'Support handbook',
    content,
    createdAt: now - (hoursAgo + 1) * HOUR,
    takenAt: now - hoursAgo * HOUR,
  });

  const note = (id: string, values: Pick<Note, 'content' | 'x' | 'y'> & Partial<Note>): Note => ({
    id,
    spaceId: 'example',
    groupId: null,
    width: 240,
    raisedAt: now,
    createdAt: now - DAY,
    updatedAt: now - 3 * HOUR,
    ...values,
  });

  return {
    noteGroups: [
      {
        id: 'names',
        spaceId: 'example',
        name: 'Names for the app',
        color: 'blue',
        x: 300,
        y: 0,
        width: 560,
        height: 300,
      },
      {
        id: 'party',
        spaceId: 'example',
        name: 'Release party',
        color: 'pink',
        x: 300,
        y: 340,
        width: 560,
        height: 300,
      },
    ],
    notes: [
      note('n1', {
        content: '**Try the notes**\n\nDrag me, change my size at the corner, or drop me in a group.',
        color: 'yellow',
        isPinned: true,
        x: 0,
        y: 0,
      }),
      note('n2', {
        content: `## Before Friday\n\n* [ ] Call the printer ${due(0)}\n* [ ] Order stickers ${due(
          3
        )}\n* [x] Book the room`,
        color: 'green',
        isPinned: true,
        x: 0,
        y: 190,
      }),
      note('n3', { content: `Part of [Spring release](${pageLink('launch')})`, x: 0, y: 420 }),
      note('n4', { content: '# Marky', color: 'blue', groupId: 'names', x: 320, y: 60 }),
      note('n5', { content: '**Paper Boat**\n\nDoes it float?', groupId: 'names', x: 590, y: 60 }),
      note('n6', {
        content: 'Ask three people who have never seen it',
        color: 'purple',
        groupId: 'names',
        x: 320,
        y: 180,
      }),
      note('n7', {
        content: '**To bring**\n\n* Cake\n* Speakers\n* More cake',
        color: 'pink',
        groupId: 'party',
        x: 320,
        y: 400,
      }),
      note('n8', { content: 'Terrace, if it is dry', color: 'orange', groupId: 'party', x: 590, y: 400 }),
    ],
    spaces: [
      { id: 'example', name: 'Example space', position: 0, statuses: ['Ideas', 'To do', 'In progress', 'Done'] },
    ],
    pages: examples.map(({ hoursAgo = 0, ...page }, position) => ({
      spaceId: 'example',
      parentId: null,
      position,
      createdAt: now - 6 * DAY,
      updatedAt: now - hoursAgo * HOUR,
      revision: 1,
      ...page,
    })),
    originals: [
      {
        pageId: 'imported',
        content: '<h2>From a file</h2>\n<p>This page was an HTML file.</p>',
      },
    ],
    images: [image],
    versions: [
      version(50, support('Answer within a week.')),
      version(20, support('Answer within three days.')),
      version(2, support('Answer within a day.')),
    ],
  };
};
