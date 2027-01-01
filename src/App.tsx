import { useEffect } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { alpha, GlobalStyles, ThemeProvider } from '@mui/material';

import { StoreProvider } from '@store';
import { CloudProvider } from '@hooks/useCloud';
import { useColorMode } from '@hooks/useColorMode';
import { darkTheme, lightTheme } from '@ui/theme';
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
  const { colorMode, setColorMode, isDark } = useColorMode();
  const theme = isDark ? darkTheme : lightTheme;

  useEffect(() => {
    // Colors the browser's bar on phones, and the title bar of the installed app.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.background.default);
  }, [theme]);

  return (
    <StoreProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {defaultStyles}
        <CloudProvider>
          <WorkspacePage colorMode={colorMode} onColorModeChange={setColorMode} />
        </CloudProvider>
        <OfflineSupport />
      </ThemeProvider>
    </StoreProvider>
  );
}

export default App;
