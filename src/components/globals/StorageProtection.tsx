import { Button } from '@mui/material';
import ShieldIcon from '@mui/icons-material/ShieldOutlined';

import { useStorageProtection } from '@hooks/useStorageProtection';
import { useStore } from '@store';

import SettingsCard from './SettingsCard';

/** Shows whether the browser may clear the pages when the device runs low on space, and asks it not to. */
export default function StorageProtection() {
  const { workspace } = useStore();
  const { isProtected, protect } = useStorageProtection();
  if (isProtected === null) return null;

  const handleOnProtect = async () => {
    if (await protect()) workspace.notify('success', 'Your pages are protected');
    else workspace.notify('warning', 'The browser said no. Install Marky or bookmark it, and try again.');
  };

  return (
    <SettingsCard
      icon={<ShieldIcon />}
      title="Storage protection"
      badge={isProtected ? 'On' : 'Off'}
      detail={
        isProtected
          ? 'The browser does not clear your pages by itself when the device runs low on space.'
          : 'The browser may clear your pages when the device runs low on space.'
      }
    >
      {!isProtected && (
        <Button variant="outlined" onClick={handleOnProtect}>
          Protect my pages
        </Button>
      )}
    </SettingsCard>
  );
}
