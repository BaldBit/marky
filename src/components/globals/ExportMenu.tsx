import ContentCopyIcon from '@mui/icons-material/ContentCopyRounded';
import PrintIcon from '@mui/icons-material/PrintOutlined';
import DownloadIcon from '@mui/icons-material/DownloadRounded';

import { useEffect, useState } from 'react';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { exportPage } from '@utils/exportFiles';
import ActionMenu from '@ui/ActionMenu';

import PrintView from './PrintView';

type Props = { page: OpenPage };

/** Takes a page out of the app, as Markdown or on paper. */
export default function ExportMenu({ page }: Props) {
  const { workspace } = useStore();
  const [isPrinting, setIsPrinting] = useState(false);

  // The browser's own command would print the app, with only the part of the page that shows.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'p' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      setIsPrinting(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
    <>
      <ActionMenu
        label="Export this page"
        text="Export"
        actions={[
          { label: 'Copy Markdown', icon: <ContentCopyIcon fontSize="small" />, onClick: handleOnCopy },
          {
            label: 'Download Markdown',
            icon: <DownloadIcon fontSize="small" />,
            onClick: () => exportPage(page),
            divider: true,
          },
          { label: 'Print or save as PDF', icon: <PrintIcon fontSize="small" />, onClick: () => setIsPrinting(true) },
        ]}
      />
      {isPrinting && <PrintView page={page} onClose={() => setIsPrinting(false)} />}
    </>
  );
}
