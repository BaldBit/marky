import { ButtonBase, styled } from '@mui/material';

import { tint } from './theme';

/** A link or button in a list. The current one takes the color of the page that it opened. */
const NavRow = styled(ButtonBase)(({ theme }) => ({
  display: 'flex',
  justifyContent: 'flex-start',
  gap: 10,
  width: '100%',
  minWidth: 0,
  minHeight: 36,
  padding: '0 12px',
  borderRadius: 999,
  fontFamily: 'inherit',
  fontSize: '0.9375rem',
  fontWeight: 600,
  textAlign: 'left',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover': { backgroundColor: tint(10) },
  '&[aria-current="page"]': {
    color: theme.palette.text.primary,
    backgroundColor: theme.palette.background.paper,
  },
  '@media (pointer: coarse)': { minHeight: 44 },
})) as typeof ButtonBase;

export default NavRow;
