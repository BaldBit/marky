import { useDeferredValue, useMemo } from 'react';
import { Button, Link, Stack, Typography } from '@mui/material';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { pageUrl } from '@hooks/useRoute';
import { Page } from '@type/workspace.types';
import { getTitle } from '@utils/index';
import { findPageIds } from '@utils/links';
import { createMentionFinder, linkMentions } from '@utils/mentions';
import { getLivePages } from '@utils/pageTree';

type Props = { page: Page };

const rowProps = {
  direction: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: 1.5,
  mt: 1,
  sx: { maxHeight: 72, overflow: 'auto' },
} as const;

/** Lists the pages that link to this one, and those that name it without a link. */
export default function LinkedFrom({ page: { id, title } }: Props) {
  const { spaces, pages, workspace } = useStore();
  // Typing comes first.
  const latePages = useDeferredValue(pages);
  const lateTitle = useDeferredValue(title);
  const others = useMemo(
    () => getLivePages({ spaces, pages: latePages }).filter((page) => page.id !== id),
    [spaces, latePages, id]
  );
  const linking = useMemo(() => others.filter((page) => findPageIds(page.content).includes(id)), [others, id]);
  const hasMention = useMemo(() => createMentionFinder(lateTitle), [lateTitle]);
  const mentioning = useMemo(
    () => others.filter((page) => !linking.includes(page) && hasMention(page)),
    [others, linking, hasMention]
  );

  const handleOnLink = (mentioned: OpenPage[]) => {
    mentioned.forEach((page) => workspace.editPage(page.id, { content: linkMentions(page.content, { id, title }) }));
    workspace.notify(
      'success',
      mentioned.length === 1 ? `“${getTitle(mentioned[0])}” now links here` : `${mentioned.length} pages now link here`
    );
  };

  return (
    <>
      {!!linking.length && (
        <Stack component="nav" aria-label="Linked from" {...rowProps}>
          <Typography variant="body2" color="text.secondary">
            Linked from
          </Typography>
          {linking.map((page) => (
            <Link key={page.id} href={pageUrl(page.id)} variant="body2" underline="hover">
              {getTitle(page)}
            </Link>
          ))}
        </Stack>
      )}
      {!!mentioning.length && (
        <Stack role="group" aria-label="Named without a link" {...rowProps}>
          <Typography variant="body2" color="text.secondary">
            Named without a link in
          </Typography>
          {mentioning.map((page) => (
            <Stack key={page.id} direction="row" alignItems="center">
              <Link href={pageUrl(page.id)} variant="body2" underline="hover">
                {getTitle(page)}
              </Link>
              <Button
                variant="text"
                size="small"
                aria-label={`Link the mentions in ${getTitle(page)}`}
                onClick={() => handleOnLink([page])}
                sx={{ minWidth: 0, px: 1 }}
              >
                Link
              </Button>
            </Stack>
          ))}
          {mentioning.length > 1 && (
            <Button variant="text" size="small" onClick={() => handleOnLink(mentioning)} sx={{ px: 1 }}>
              Link all
            </Button>
          )}
        </Stack>
      )}
    </>
  );
}
