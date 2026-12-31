import { Breadcrumbs, Button, IconButton, Link, Stack, Typography } from '@mui/material';
import StarIcon from '@mui/icons-material/StarRounded';
import StarBorderIcon from '@mui/icons-material/StarBorderRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { useEditorView } from '@hooks/useEditorView';
import { useFocusMode } from '@hooks/useFocusMode';
import { pageUrl, spaceUrl } from '@hooks/useRoute';
import { getTitle } from '@utils/index';
import { getAncestors } from '@utils/pageTree';

import ExportMenu from './ExportMenu';
import PageMenu from './PageMenu';
import SaveStatus from './SaveStatus';
import ViewMenu from './ViewMenu';

type Props = { page: OpenPage };

/** Stays above the page: where it is, whether it is saved, and what can be done with it. */
export default function PageBar({ page }: Props) {
  const { spaces, pages, workspace } = useStore();
  const { isFocused, setIsFocused } = useFocusMode();
  const { onClose } = useEditorView();
  const isReadable = !page.lock || !!page.isUnlocked;

  if (isFocused) {
    return (
      <Stack direction="row" alignItems="center" justifyContent="flex-end" px={1.25} minHeight={52} flexShrink={0}>
        <SaveStatus />
        <Button variant="text" size="small" color="inherit" title="Escape" onClick={() => setIsFocused(false)}>
          Leave focus mode
        </Button>
      </Stack>
    );
  }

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
        // The page's menu has it as well, for screens without room for it here.
        sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
      >
        {page.isFavourite ? <StarIcon color="primary" /> : <StarBorderIcon />}
      </IconButton>
      {page.isUnlocked && (
        <Button
          variant="text"
          size="small"
          color="inherit"
          onClick={() => workspace.lockAgain(page.id)}
          sx={{ px: 1.5, flexShrink: 0 }}
        >
          Lock
        </Button>
      )}
      {isReadable && <ViewMenu page={page} />}
      {isReadable && <ExportMenu page={page} />}
      <PageMenu page={page} isOpen />
      {onClose && (
        <Button
          variant="text"
          size="small"
          color="inherit"
          title="Close this page, and keep the other one"
          onClick={onClose}
        >
          Close
        </Button>
      )}
    </Stack>
  );
}
