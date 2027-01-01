import { useMediaQuery } from '@mui/material';

import { COLOR_MODE_KEY, THEME_KEY } from '@constants/index';
import { DEFAULT_THEME, isThemeName, ThemeName } from '@utils/themes';

import { useLocalStorage } from './useLocalStorage';

export type ColorMode = 'light' | 'system' | 'dark';

/** The chosen theme, and the light or dark mode, which follows the device until the user picks one. */
export function useAppearance() {
  const [colorMode, onColorModeChange] = useLocalStorage<ColorMode>(COLOR_MODE_KEY, 'system');
  const [storedTheme, onThemeChange] = useLocalStorage<ThemeName>(THEME_KEY, DEFAULT_THEME);
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });

  return {
    colorMode,
    onColorModeChange,
    // Another version of the app can have themes that this one does not know.
    themeName: isThemeName(storedTheme) ? storedTheme : DEFAULT_THEME,
    onThemeChange,
    isDark: colorMode === 'system' ? prefersDark : colorMode === 'dark',
  };
}

export type AppearanceProps = Omit<ReturnType<typeof useAppearance>, 'isDark'>;
