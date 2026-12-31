import { useRef, useState } from 'react';
import { Breadcrumbs, Button, IconButton, Link, Stack, Theme, Typography, useMediaQuery } from '@mui/material';
import CodeIcon from '@mui/icons-material/CodeRounded';
import OutlineIcon from '@mui/icons-material/TocRounded';
import StarIcon from '@mui/icons-material/StarRounded';
import StarBorderIcon from '@mui/icons-material/StarBorderRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { useEditorView } from '@hooks/useEditorView';
import { pageUrl, spaceUrl } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import { getAncestors } from '@utils/pageTree';

import ExportMenu from './ExportMenu';
import OutlineMenu from './OutlineMenu';
import PageMenu from './PageMenu';
import SaveStatus from './SaveStatus';

type Props = { page: OpenPage };

/** Stays above the page: where it is, whether it is saved, and what can be done with it. */
export default function PageBar({ page }: Props) {
  const { spaces, pages, workspace } = useStore();
  const { isMarkdown, setIsMarkdown } = useEditorView();
  const isSmall = useMediaQuery<Theme>((theme) => theme.breakpoints.down('sm'));
  const bar = useRef<HTMLDivElement>(null);
  const [outlineAnchor, setOutlineAnchor] = useState<HTMLElement | null>(null);
  const space = spaces.find((item) => item.id === page.spaceId);
  const links = [
    { href: spaceUrl(page.spaceId), label: space?.name },
    ...getAncestors(pages, page).map((ancestor) => ({ href: pageUrl(ancestor.id), label: getTitle(ancestor) })),
  ];

  return (
    <Stack ref={bar} direction="row" alignItems="center" spacing={0.5} pl={2.5} pr={1.25} minHeight={52} flexShrink={0}>
      <Breadcrumbs
        maxItems={3}
        itemsAfterCollapse={2}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          fontSize: '0.9375rem',
          '& ol': { flexWrap: 'nowrap' },
          '& li:not(.MuiBreadcrumbs-separator)': { minWidth: 0 },
          // Small screens only have room for where the page is. Its title is right below.
          '& li:nth-last-of-type(-n + 2)': { display: { xs: 'none', sm: 'flex' } },
        }}
      >
        {links.map(({ href, label }) => (
          <Link key={href} href={href} color="inherit" underline="hover" noWrap display="block">
            {label}
          </Link>
        ))}
        <Typography color="text.primary" fontSize="inherit" fontWeight={600} noWrap>
          {getTitle(page)}
        </Typography>
      </Breadcrumbs>
      <SaveStatus />
      <IconButton
        size="small"
        color="inherit"
        aria-label="Favourite"
        aria-pressed={!!page.isFavourite}
        title={page.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
        onClick={() => workspace.updateDetails(page.id, { isFavourite: !page.isFavourite })}
      >
        {page.isFavourite ? <StarIcon color="primary" /> : <StarBorderIcon />}
      </IconButton>
      {!isSmall && !isMarkdown && (
        <Button
          variant="text"
          size="small"
          color="inherit"
          aria-haspopup="menu"
          aria-expanded={!!outlineAnchor}
          onClick={(event) => setOutlineAnchor(event.currentTarget)}
          sx={{ px: 1.5, flexShrink: 0 }}
        >
          Outline
        </Button>
      )}
      <ExportMenu page={page} />
      <PageMenu
        page={page}
        // Small screens have no room for these next to the menu.
        extraActions={
          isSmall
            ? [
                ...(isMarkdown
                  ? []
                  : [
                      {
                        label: 'Outline',
                        icon: <OutlineIcon fontSize="small" />,
                        onClick: () => setOutlineAnchor(bar.current),
                      },
                    ]),
                {
                  label: isMarkdown ? 'Back to formatted text' : 'Edit as Markdown',
                  icon: <CodeIcon fontSize="small" />,
                  onClick: () => setIsMarkdown(!isMarkdown),
                  divider: true,
                },
              ]
            : []
        }
      />
      <OutlineMenu anchor={outlineAnchor} onClose={() => setOutlineAnchor(null)} />
    </Stack>
  );
}
