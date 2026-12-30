import { Button } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';

import { useStore } from '@store';

type Props = { content: string };

/** Copies markdown to the clipboard. */
export default function CopyButton({ content }: Props) {
  const { workspace } = useStore();

  const handleOnCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      workspace.notify('success', 'Markdown copied');
    } catch (error) {
      console.error(error);
      workspace.notify('error', 'The browser blocked access to the clipboard');
    }
  };

  return (
    <Button color="secondary" startIcon={<ContentCopyIcon />} disabled={!content} onClick={handleOnCopy}>
      Copy
    </Button>
  );
}
