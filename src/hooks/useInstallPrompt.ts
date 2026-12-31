import { useSyncExternalStore } from 'react';

import { canInstall, install, subscribeToInstallPrompt } from '@utils/installPrompt';

/** Returns a function that offers to install the app, or null when that is not possible or already done. */
export const useInstallPrompt = () => (useSyncExternalStore(subscribeToInstallPrompt, canInstall) ? install : null);
