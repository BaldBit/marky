import { useMediaQuery } from '@mui/material';

import { COLOR_MODE_KEY } from '@constants/index';

import { useLocalStorage } from './useLocalStorage';

export type ColorMode = 'light' | 'system' | 'dark';

/** The chosen light or dark mode, which follows the device until the user picks one. */
export function useColorMode() {
  const [colorMode, setColorMode] = useLocalStorage<ColorMode>(COLOR_MODE_KEY, 'system');
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });

  return { colorMode, setColorMode, isDark: colorMode === 'system' ? prefersDark : colorMode === 'dark' };
}
