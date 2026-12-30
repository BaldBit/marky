import { Button } from '@mui/material';

import { useInstallPrompt } from '@hooks/useInstallPrompt';

export default function InstallButton() {
  const install = useInstallPrompt();

  return install && <Button onClick={install}>Install app</Button>;
}
