import { alpha, createTheme, Theme } from '@mui/material';
import { teal } from '@mui/material/colors';

import { NOTE_COLORS, NOTE_LABELS, NoteType } from '@utils/notes';

/** A shade of the text color, so that it shows on the teal frame as well as on the page. */
export const tint = (percent: number) => `color-mix(in srgb, currentColor ${percent}%, transparent)`;

/** Side padding that centres text in a column of readable width, and keeps it off the edges of small screens. */
export const readingColumn = 'max(20px, calc(50% - 380px))';

const createAppTheme = (mode: 'light' | 'dark') => {
  const isDark = mode === 'dark';
  // What opens above the page is a little lighter than it in the dark, where shadows do not show.
  const raised = isDark ? '#1b2a27' : '#fff';

  return createTheme({
    palette: {
      mode,
      primary: isDark
        ? { light: teal[200], main: teal[300], dark: teal[400], contrastText: '#00251f' }
        : { light: teal[400], main: teal[700], dark: teal[900], contrastText: '#fff' },
      // The default background is the frame around the page.
      background: isDark ? { default: '#00332b', paper: '#111b19' } : { default: teal[900], paper: '#fff' },
      text: isDark ? { primary: '#e4ecea', secondary: '#9fb2ae' } : { primary: '#14211e', secondary: '#566864' },
      divider: isDark ? alpha('#cfe6e1', 0.14) : alpha(teal[900], 0.13),
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: '"Urbanist Variable", sans-serif',
      h1: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' },
      h6: { fontWeight: 700 },
      button: { fontWeight: 600, textTransform: 'none' },
    },
    components: {
      MuiCssBaseline: { defaultProps: { enableColorScheme: true } },
      MuiButtonBase: {
        styleOverrides: {
          root: { '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: -2 } },
        },
      },
      MuiButton: {
        defaultProps: { variant: 'contained', disableElevation: true },
        styleOverrides: { root: { borderRadius: 999, paddingInline: 18 } },
      },
      MuiIconButton: {
        styleOverrides: {
          // Fingers need more room than a pointer.
          root: { '@media (pointer: coarse)': { minWidth: 40, minHeight: 40 } },
        },
      },
      MuiMenuItem: { styleOverrides: { root: { minHeight: 40 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiPopover: { styleOverrides: { paper: { backgroundColor: raised } } },
      MuiAutocomplete: { styleOverrides: { paper: { backgroundColor: raised } } },
      MuiMenu: { defaultProps: { slotProps: { paper: { sx: { minWidth: 200, maxHeight: '70vh' } } } } },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 10 } } },
      MuiDialog: {
        styleOverrides: {
          paper: ({ theme }) => ({
            borderRadius: 16,
            backgroundColor: raised,
            [theme.breakpoints.down('sm')]: {
              '&:not(.MuiDialog-paperFullScreen)': { margin: 16, width: 'calc(100% - 32px)' },
            },
          }),
          paperFullScreen: { borderRadius: 0 },
        },
      },
      MuiDialogActions: { styleOverrides: { root: { padding: '12px 24px', flexWrap: 'wrap', gap: 8 } } },
    },
  });
};

export const lightTheme = createAppTheme('light');
export const darkTheme = createAppTheme('dark');

/** Quotes that are colored notes: a tinted box with the kind of note above the text. */
const getNoteStyles = ({ palette }: Theme) =>
  Object.fromEntries(
    Object.entries(NOTE_LABELS).map(([type, label]) => {
      const [light, dark] = NOTE_COLORS[type as NoteType];
      const accent = palette.mode === 'dark' ? dark : light;

      return [
        `& blockquote[data-note="${type}"]`,
        {
          padding: '12px 16px',
          border: 0,
          borderLeft: `4px solid ${accent}`,
          borderRadius: 8,
          color: 'inherit',
          backgroundColor: alpha(accent, 0.1),
          '&::before': { content: `"${label}"`, display: 'block', fontWeight: 700, color: accent },
          '& > :first-child': { marginTop: 4 },
          '& > :last-child': { marginBottom: 0 },
        },
      ];
    })
  );

/** How the text of a page looks, in the editor and in previews. */
export const documentStyles = (theme: Theme) => ({
  fontSize: '1.0625rem',
  lineHeight: 1.65,
  overflowWrap: 'anywhere' as const,
  '& h1, & h2, & h3, & h4, & h5, & h6': { lineHeight: 1.3, margin: '1.5em 0 0.5em', letterSpacing: '-0.01em' },
  '& h1': { fontSize: '1.75rem' },
  '& h2': { fontSize: '1.4rem' },
  '& h3': { fontSize: '1.2rem' },
  '& h4, & h5, & h6': { fontSize: '1.0625rem' },
  '& > :first-child': { marginTop: 0 },
  '& a': { color: theme.palette.primary.main },
  '& img': { maxWidth: '100%', height: 'auto', borderRadius: 8 },
  '& blockquote': {
    margin: '1em 0',
    padding: '0 0 0 1em',
    borderLeft: `3px solid ${theme.palette.primary.main}`,
    color: theme.palette.text.secondary,
  },
  '& hr': { border: 0, borderTop: `1px solid ${theme.palette.divider}`, margin: '2em 0' },
  ...getNoteStyles(theme),
});
