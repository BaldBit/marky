import ContentCopyIcon from '@mui/icons-material/ContentCopyRounded';
import DownloadIcon from '@mui/icons-material/DownloadRounded';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { exportPage } from '@utils/exportFiles';
import ActionMenu from '@ui/ActionMenu';

type Props = { page: OpenPage };

/** Takes a page out of the app as Markdown. */
export default function ExportMenu({ page }: Props) {
  const { workspace } = useStore();

  const handleOnCopy = async () => {
    try {
      await navigator.clipboard.writeText(page.content);
      workspace.notify('success', 'Markdown copied');
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'The browser blocked access to the clipboard');
    }
  };

  return (
    <ActionMenu
      label="Export this page"
      text="Export"
      actions={[
        { label: 'Copy Markdown', icon: <ContentCopyIcon fontSize="small" />, onClick: handleOnCopy },
        { label: 'Download Markdown', icon: <DownloadIcon fontSize="small" />, onClick: () => exportPage(page) },
      ]}
    />
  );
}
