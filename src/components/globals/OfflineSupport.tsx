import { Alert, Button, Snackbar } from '@mui/material';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { useStore } from '@store';
import { UPDATE_CHECK_INTERVAL } from '@constants/index';

/** Keeps a copy of the app for use without a connection, and offers new versions of it. */
export default function OfflineSupport() {
  const { workspace } = useStore();
  const {
    needRefresh: [hasUpdate, setHasUpdate],
    updateServiceWorker,
  } = useRegisterSW({
    onOfflineReady: () => workspace.notify('success', 'Marky now also works offline'),
    onRegisteredSW: (_, registration) => {
      if (!registration) return;
      // Browsers look for a new version when a page loads, which an installed app may not do for days.
      setInterval(() => {
        if (navigator.onLine) registration.update().catch(console.error);
      }, UPDATE_CHECK_INTERVAL);
    },
    onRegisterError: console.error,
  });

  const handleOnUpdate = async () => {
    if (await workspace.save()) updateServiceWorker();
    else workspace.notify('error', 'Not updated, because some changes could not be saved');
  };

  return (
    <Snackbar open={hasUpdate} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert
        severity="info"
        variant="filled"
        action={
          <>
            <Button color="inherit" variant="text" size="small" onClick={() => setHasUpdate(false)}>
              Later
            </Button>
            <Button color="inherit" variant="text" size="small" onClick={handleOnUpdate}>
              Reload
            </Button>
          </>
        }
      >
        A new version is available
      </Alert>
    </Snackbar>
  );
}
