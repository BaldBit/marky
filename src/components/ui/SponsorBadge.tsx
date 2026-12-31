import { Box, ButtonBase } from '@mui/material';
import HeartIcon from '@mui/icons-material/FavoriteRounded';

const SPONSOR_URL = 'https://github.com/sponsors/BaldBit';

/** Leads to the page of the maker on GitHub Sponsors. It is made for the dark frame around the page. */
export default function SponsorBadge() {
  return (
    <ButtonBase
      href={SPONSOR_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="Opens GitHub Sponsors in a new tab"
      sx={{
        alignSelf: 'flex-start',
        gap: 1,
        minHeight: 36,
        '@media (pointer: coarse)': { minHeight: 44 },
        px: 1.75,
        borderRadius: 99,
        border: '1px solid rgba(255, 143, 200, 0.55)',
        bgcolor: 'rgba(255, 143, 200, 0.12)',
        color: 'common.white',
        typography: 'body2',
        fontWeight: 600,
        transition: 'background-color 0.15s',
        '&:hover': { bgcolor: 'rgba(255, 143, 200, 0.24)' },
        '&.Mui-focusVisible': { outline: '2px solid #fff', outlineOffset: '2px' },
        '@media (prefers-reduced-motion: no-preference)': {
          '& svg': { transition: 'transform 0.2s' },
          '&:hover svg': { transform: 'scale(1.2)' },
        },
      }}
    >
      <HeartIcon sx={{ fontSize: 18, color: '#ff8fc8' }} />
      <Box component="span">Sponsor BaldBit</Box>
    </ButtonBase>
  );
}
