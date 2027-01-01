import { alpha, createTheme, keyframes, Theme } from '@mui/material';
import { teal } from '@mui/material/colors';

import { EASE_OUT } from '@utils/motion';
import { NOTE_COLORS, NOTE_LABELS, NoteType } from '@utils/notes';

/** A shade of the text color, so that it shows on the teal frame as well as on the page. */
export const tint = (percent: number) => `color-mix(in srgb, currentColor ${percent}%, transparent)`;

const rise = keyframes({ from: { opacity: 0, transform: 'translateY(10px)' } });
const drop = keyframes({ from: { opacity: 0, transform: 'translateY(-8px)' } });

/** For what replaces something else, such as another page. */
export const riseIn = `${rise} 0.32s ${EASE_OUT} backwards`;
/** For what opens below something, such as a menu. */
export const dropIn = `${drop} 0.22s ${EASE_OUT} backwards`;

/** Turns the arrow of something that opens and closes. */
export const turn = (degrees: number) => ({
  transform: degrees ? `rotate(${degrees}deg)` : 'none',
  transition: `transform 0.25s ${EASE_OUT}`,
});

export const READING_WIDTH = 760;

/** Side padding that centres text in a column of readable width, and keeps it off the edges of small screens. */
export const readingColumn = `max(20px, calc(50% - ${READING_WIDTH / 2}px))`;

/** The tools above the text, which the cards and the preview stay below. */
export const TOOLBAR_HEIGHT = 45;

/** The widths of the cards beside the text: the outline and the comments. */
export const SIDEBAR_WIDTH = 288;
export const PANEL_WIDTHS = { left: 240, right: 300 };

/** The color of what opens above, or floats over, the page. It is a little lighter in the dark, where shadows do not show. */
export const getRaisedColor = (mode: 'light' | 'dark') => (mode === 'dark' ? '#1b2a27' : '#fff');

const createAppTheme = (mode: 'light' | 'dark') => {
  const isDark = mode === 'dark';
  const raised = getRaisedColor(mode);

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
      MuiMenu: {
        defaultProps: {
          transitionDuration: { enter: 240, exit: 150 },
          slotProps: { paper: { sx: { minWidth: 200, maxHeight: '70vh' } } },
        },
        styleOverrides: {
          // The items follow the menu, one shortly after the other.
          list: {
            '& > *': { animation: dropIn, animationDelay: '0.16s' },
            ...Object.fromEntries(
              Array.from({ length: 6 }, (_, index) => [
                `& > :nth-of-type(${index + 1})`,
                { animationDelay: `${0.03 + index * 0.025}s` },
              ])
            ),
          },
        },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 10 } } },
      MuiDialog: {
        styleOverrides: {
          paper: ({ theme }) => ({
            borderRadius: 16,
            backgroundColor: raised,
            animation: riseIn,
            [theme.breakpoints.down('sm')]: {
              '&:not(.MuiDialog-paperFullScreen)': { margin: 16, width: 'calc(100% - 32px)' },
            },
          }),
          paperFullScreen: { borderRadius: 0, animation: 'none' },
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
          borderRadius: '8px',
          color: 'inherit',
          backgroundColor: alpha(accent, 0.1),
          '&::before': { content: `"${label}"`, display: 'block', fontWeight: 700, color: accent },
          '& > :first-child': { marginTop: '4px' },
          '& > :last-child': { marginBottom: 0 },
        },
      ];
    })
  );

/**
 * How the text of a page looks, in the editor and in previews. Lengths have a unit, because previews use this as `sx`,
 * which would multiply plain numbers.
 */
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
  '& img': { maxWidth: '100%', height: 'auto', borderRadius: '8px' },
  '& blockquote': {
    margin: '1em 0',
    padding: '0 0 0 1em',
    borderLeft: `3px solid ${theme.palette.primary.main}`,
    color: theme.palette.text.secondary,
  },
  // A section that can be collapsed, in the editor and in previews.
  '& [data-section], & details': {
    margin: '1em 0',
    padding: '8px 16px',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: '8px',
    '& > :last-child': { marginBottom: 0 },
  },
  '& summary': { cursor: 'pointer', fontWeight: 700 },
  '& [data-section-title]': {
    position: 'relative' as const,
    margin: 0,
    paddingLeft: '28px',
    fontWeight: 700,
    '&::before': {
      content: '""',
      position: 'absolute' as const,
      left: 6,
      top: '0.825em',
      width: 8,
      height: 8,
      borderRight: '2px solid',
      borderBottom: '2px solid',
      transform: 'translateY(-50%) rotate(-45deg)',
      transition: 'transform 0.15s',
      cursor: 'pointer',
    },
    '&:has(> br:only-child)::after': {
      content: '"Section title"',
      position: 'absolute' as const,
      left: 28,
      top: 0,
      color: theme.palette.text.secondary,
      pointerEvents: 'none' as const,
    },
  },
  '& [data-section][data-open] > [data-section-title]::before': { transform: 'translateY(-70%) rotate(45deg)' },
  '& [data-section]:not([data-open]) > :not([data-section-title])': { display: 'none' },
  '& hr': { border: 0, borderTop: `1px solid ${theme.palette.divider}`, margin: '2em 0' },
  ...getNoteStyles(theme),
});

/** For one of two pages beside each other. It has half of the room, so it changes its layout at twice the width. */
export const toPaneTheme = (theme: Theme): Theme => {
  const { xs, sm, md, lg, xl } = theme.breakpoints.values;
  const values = {
    xs,
    sm: 2 * sm + SIDEBAR_WIDTH,
    md: 2 * md + SIDEBAR_WIDTH,
    lg: 2 * lg + SIDEBAR_WIDTH,
    xl: 2 * xl + SIDEBAR_WIDTH,
  };
  return { ...theme, breakpoints: createTheme({ breakpoints: { values } }).breakpoints };
};
