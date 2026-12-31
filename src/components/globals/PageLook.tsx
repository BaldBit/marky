import { ChangeEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Popover, Stack, TextField, Typography } from '@mui/material';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { COVER_COLORS, getCoverImage } from '@utils/covers';
import { getImagePreview, storeImageFile } from '@utils/images';

const ICONS = [
  ...['📄', '📝', '📌', '📅', '✅', '⭐', '💡', '🔥', '🎯', '🚀', '🏠', '💼', '📊', '📈', '💰', '🧾'],
  ...['🛠️', '⚙️', '🔒', '🔑', '🐞', '🧪', '💻', '📱', '🌐', '📦', '📚', '🎓', '✏️', '🎨', '📷', '🎵'],
  ...['👥', '👋', '💬', '📣', '🤝', '❤️', '🎉', '🏆', '✈️', '🗺️', '🚗', '🏃', '🍽️', '☕', '🌱', '🐾'],
];

/** The first character as it is seen. An emoji is often made of several. */
const getFirstCharacter = (text: string) => {
  const trimmed = text.trim();
  if (!('Segmenter' in Intl)) return Array.from(trimmed).slice(0, 2).join('');
  const [first] = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed);
  return first?.segment ?? '';
};

const TEXT = [
  '.MuiTypography-root',
  '.MuiButtonBase-root',
  '.MuiInputBase-root',
  '.MuiLink-root',
  '.MuiChip-root',
].join(', ');

/** Puts the cover of a page behind its header. The text is white on a darkened cover, to be readable on all of them. */
export function PageCover({ page, children }: { page: Page; children: ReactNode }) {
  const image = getCoverImage(page.cover);
  const [url, setUrl] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setUrl('');
    if (image) getImagePreview(image).then((found) => isCurrent && setUrl(found));
    return () => {
      isCurrent = false;
    };
  }, [image]);

  const background = image ? url && `url("${url}")` : COVER_COLORS[page.cover ?? '']?.background;
  if (!image && !background) return <>{children}</>;

  // An image can be white, so it needs more.
  const shade = `rgba(0, 0, 0, ${image ? 0.6 : 0.45})`;
  return (
    <Box
      sx={{
        color: 'common.white',
        // Also while the image loads.
        backgroundColor: 'grey.800',
        backgroundImage: background && `linear-gradient(${shade}, ${shade}), ${background}`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        [`& :is(${TEXT})`]: { color: 'inherit' },
        '& .MuiChip-root': { backgroundColor: 'rgba(255, 255, 255, 0.2)' },
        '& .MuiChip-root .MuiChip-deleteIcon': { color: 'rgba(255, 255, 255, 0.75)' },
        '& ::placeholder': { opacity: '0.85 !important' },
        // The color no longer tells links apart.
        '& a': { textDecoration: 'underline' },
      }}
    >
      {children}
    </Box>
  );
}

type Props = {
  page: Page;
  /** The title, which the icon goes in front of. */
  children: ReactNode;
};

/** The icon of a page, and the buttons that set it and the cover. */
export default function PageLook({ page, children }: Props) {
  const { workspace } = useStore();
  const [menu, setMenu] = useState<{ kind: 'icon' | 'cover'; anchor: HTMLElement } | null>(null);
  const [typed, setTyped] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const setDetails = (details: Pick<Page, 'icon'> | Pick<Page, 'cover'>) => {
    setMenu(null);
    setTyped('');
    workspace.updateDetails(page.id, details);
  };

  const handleOnFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setDetails({ cover: await storeImageFile(file) });
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'Could not add the image: the browser storage is full or blocked.');
    }
  };

  return (
    <>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={0.5} ml={-0.75} mb={0.5}>
        {!page.icon && (
          <Button
            variant="text"
            size="small"
            color="inherit"
            onClick={(event) => setMenu({ kind: 'icon', anchor: event.currentTarget })}
            sx={{ px: 0.75, color: 'text.secondary', fontWeight: 400 }}
          >
            Add icon
          </Button>
        )}
        <Button
          variant="text"
          size="small"
          color="inherit"
          onClick={(event) => setMenu({ kind: 'cover', anchor: event.currentTarget })}
          sx={{ px: 0.75, color: 'text.secondary', fontWeight: 400 }}
        >
          {page.cover ? 'Change cover' : 'Add cover'}
        </Button>
      </Stack>
      <Stack direction="row" alignItems="flex-start" columnGap={0.5}>
        {page.icon && (
          <ButtonBase
            aria-label="Change icon"
            title="Change icon"
            onClick={(event) => setMenu({ kind: 'icon', anchor: event.currentTarget })}
            sx={{
              // As high as the first line of the title.
              typography: 'h1',
              fontSize: { xs: '1.75rem', md: '2.25rem' },
              flexShrink: 0,
              ml: -0.5,
              px: 0.5,
              borderRadius: 1,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            {page.icon}
          </ButtonBase>
        )}
        {children}
      </Stack>
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={handleOnFile} />
      <Popover
        open={!!menu}
        anchorEl={menu?.anchor}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { p: 2, width: 344, maxWidth: 'calc(100vw - 32px)' } } }}
      >
        <Typography fontWeight={700} mb={1}>
          {menu?.kind === 'cover' ? 'Cover' : 'Icon'}
        </Typography>
        {menu?.kind === 'cover' ? (
          <Box display="grid" gridTemplateColumns="repeat(3, 1fr)" gap={1}>
            {Object.entries(COVER_COLORS).map(([name, { label, background }]) => (
              <ButtonBase
                key={name}
                aria-pressed={page.cover === name}
                onClick={() => setDetails({ cover: name })}
                sx={{
                  height: 52,
                  borderRadius: 1,
                  background,
                  color: '#fff',
                  fontWeight: 600,
                  textShadow: '0 1px 3px #000',
                }}
              >
                {label}
              </ButtonBase>
            ))}
          </Box>
        ) : (
          <>
            <Box display="grid" gridTemplateColumns="repeat(8, 1fr)">
              {ICONS.map((icon) => (
                <ButtonBase
                  key={icon}
                  aria-label={icon}
                  aria-pressed={page.icon === icon}
                  onClick={() => setDetails({ icon })}
                  sx={{ height: 38, fontSize: '1.375rem', borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
                >
                  {icon}
                </ButtonBase>
              ))}
            </Box>
            <Stack
              component="form"
              direction="row"
              spacing={1}
              mt={1.5}
              onSubmit={(event) => {
                event.preventDefault();
                if (typed.trim()) setDetails({ icon: getFirstCharacter(typed) });
              }}
            >
              <TextField
                fullWidth
                label="Another emoji"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
              />
              <Button type="submit" variant="outlined" disabled={!typed.trim()}>
                Use
              </Button>
            </Stack>
          </>
        )}
        <Stack direction="row" spacing={1} mt={1.5}>
          {menu?.kind === 'cover' && (
            <Button variant="outlined" onClick={() => fileInput.current?.click()}>
              Choose an image
            </Button>
          )}
          {menu && page[menu.kind] && (
            <Button
              variant="text"
              color="error"
              onClick={() => setDetails(menu.kind === 'icon' ? { icon: undefined } : { cover: undefined })}
            >
              Remove {menu.kind}
            </Button>
          )}
        </Stack>
      </Popover>
    </>
  );
}
