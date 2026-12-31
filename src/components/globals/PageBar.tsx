import { Breadcrumbs, IconButton, Link, Stack, Typography } from '@mui/material';
import StarIcon from '@mui/icons-material/StarRounded';
import StarBorderIcon from '@mui/icons-material/StarBorderRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { pageUrl, spaceUrl } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import { getAncestors } from '@utils/pageTree';

import ExportMenu from './ExportMenu';
import PageMenu from './PageMenu';
import SaveStatus from './SaveStatus';

type Props = { page: OpenPage };

/** Stays above the page: where it is, whether it is saved, and what can be done with it. */
export default function PageBar({ page }: Props) {
  const { spaces, pages, workspace } = useStore();
  const space = spaces.find((item) => item.id === page.spaceId);
  const links = [
    { href: spaceUrl(page.spaceId), label: space?.name },
    ...getAncestors(pages, page).map((ancestor) => ({ href: pageUrl(ancestor.id), label: getTitle(ancestor) })),
  ];

  return (
    <Stack direction="row" alignItems="center" spacing={0.5} pl={2.5} pr={1.25} minHeight={52} flexShrink={0}>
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
      <ExportMenu page={page} />
      <PageMenu page={page} />
    </Stack>
  );
}
