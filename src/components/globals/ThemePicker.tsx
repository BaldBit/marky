import { Box, ButtonBase, Stack, Typography, useTheme } from '@mui/material';

import { AppearanceProps } from '@hooks/useAppearance';
import { getColors, isGradient, THEME_NAMES, THEMES } from '@utils/themes';

const GROUPS = [
  { title: 'Gradients', names: THEME_NAMES.filter(isGradient) },
  { title: 'Solid colors', names: THEME_NAMES.filter((name) => !isGradient(name)) },
];

type Props = Pick<AppearanceProps, 'themeName' | 'onThemeChange'>;

/** Picks the colors of the app. Each is shown as a small window, with the page on its frame. */
export default function ThemePicker({ themeName, onThemeChange }: Props) {
  const { isDark } = useTheme().colors;

  return (
    <Stack width="100%" gap={2}>
      {GROUPS.map(({ title, names }) => (
        <div key={title} role="group" aria-label={title}>
          <Typography variant="body2" fontWeight={600} mb={0.75}>
            {title}
          </Typography>
          <Box display="grid" gridTemplateColumns="repeat(auto-fill, minmax(76px, 1fr))" gap={1}>
            {names.map((name) => {
              const { frame, paper, accent } = getColors(name, isDark);

              return (
                <ButtonBase
                  key={name}
                  aria-pressed={name === themeName}
                  onClick={() => onThemeChange(name)}
                  sx={{
                    flexDirection: 'column',
                    gap: 0.5,
                    pb: 0.5,
                    borderRadius: '12px',
                    fontFamily: 'inherit',
                    fontSize: '0.875rem',
                    '& > .window': { transition: 'box-shadow 0.15s' },
                    '&:hover > .window': { boxShadow: ({ palette }) => `0 0 0 3px ${palette.divider}` },
                    '&[aria-pressed="true"]': { fontWeight: 700 },
                    '&[aria-pressed="true"] > .window': {
                      boxShadow: ({ colors }) => `0 0 0 2px ${colors.raised}, 0 0 0 4px ${colors.accent}`,
                    },
                  }}
                >
                  <Box
                    className="window"
                    width="100%"
                    height={56}
                    pl="38%"
                    pr="5px"
                    py="5px"
                    borderRadius="10px"
                    sx={{ background: frame }}
                  >
                    <Box height="100%" p="7px" borderRadius="6px" bgcolor={paper}>
                      <Box width="60%" height={5} borderRadius={999} bgcolor={accent} />
                    </Box>
                  </Box>
                  {THEMES[name].label}
                </ButtonBase>
              );
            })}
          </Box>
        </div>
      ))}
    </Stack>
  );
}
