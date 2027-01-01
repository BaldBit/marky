import { useEffect, useMemo } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { alpha, GlobalStyles, ThemeProvider } from '@mui/material';

import { FRAME_COLOR_KEY } from '@constants/index';
import { StoreProvider } from '@store';
import { CloudProvider } from '@hooks/useCloud';
import { useAppearance } from '@hooks/useAppearance';
import { createAppTheme } from '@ui/theme';
import { codeVariables } from '@ui/theme/codeMirror';
import OfflineSupport from '@globals/OfflineSupport';
import WorkspacePage from '@pages/Workspace';

const defaultStyles = (
  <GlobalStyles
    styles={(theme) => ({
      ':root': codeVariables(theme),
      '#root': {
        // The visible height, which on phones changes with the browser's own bars.
        height: ['100vh', '100dvh'],
      },
      '*': {
        scrollbarWidth: 'thin',
        scrollbarColor: 'rgb(128 150 145 / 0.5) transparent',
      },
      mark: {
        color: 'inherit',
        backgroundColor: alpha(theme.palette.primary.main, 0.28),
        borderRadius: 3,
      },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
      },
    })}
  />
);

function App() {
  const { isDark, ...appearanceProps } = useAppearance();
  const { themeName } = appearanceProps;
  const theme = useMemo(() => createAppTheme(themeName, isDark), [themeName, isDark]);

  useEffect(() => {
    // Colors the browser's bar on phones, and the title bar of the installed app.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.frameColor);
    try {
      localStorage.setItem(FRAME_COLOR_KEY, theme.colors.frameColor);
    } catch (error) {
      console.error(error);
    }
  }, [theme]);

  return (
    <StoreProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {defaultStyles}
        <CloudProvider>
          <WorkspacePage {...appearanceProps} />
        </CloudProvider>
        <OfflineSupport />
      </ThemeProvider>
    </StoreProvider>
  );
}

export default App;
