import ChecklistIcon from '@mui/icons-material/ChecklistRounded';
import GavelIcon from '@mui/icons-material/GavelRounded';
import GroupsIcon from '@mui/icons-material/GroupsRounded';

import { NewPage } from '@type/workspace.types';

const today = () => {
  const now = new Date();
  // The local date. toISOString would give the one in UTC.
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
};

const table = (...columns: string[]) =>
  [columns, columns.map(() => '---'), columns.map(() => ' ')].map((row) => `| ${row.join(' | ')} |`).join('\n');

export type Template = { label: string; detail: string; Icon: typeof GroupsIcon; create: () => NewPage };

export const templates: Template[] = [
  {
    label: 'Meeting notes',
    detail: 'Goals, discussion and actions',
    Icon: GroupsIcon,
    create: () => ({
      title: `Meeting notes ${today()}`,
      content: `**Date:** ${today()}

**Attendees:**

## Goals

*

## Discussion

${table('Topic', 'Who', 'Notes')}

## Decisions

*

## Actions

* [ ] First action`,
    }),
  },
  {
    label: 'Decision',
    detail: 'Options, and why one was picked',
    Icon: GavelIcon,
    create: () => ({
      title: 'Decision: ',
      content: `**Status:** Proposed

**Date:** ${today()}

**Deciders:**

## Context

What makes this decision necessary?

## Options

${table('Option', 'Pros', 'Cons')}

## Decision

What was chosen, and why?

## Consequences

What becomes easier or harder?`,
    }),
  },
  {
    label: 'How-to',
    detail: 'Step-by-step instructions',
    Icon: ChecklistIcon,
    create: () => ({
      title: 'How to ',
      content: `What this guide helps you do, and who it is for.

## Before you start

*

## Steps

1. First step
2. Second step
3. Third step

## Troubleshooting

${table('Problem', 'Solution')}

## Related pages

*`,
    }),
  },
];
