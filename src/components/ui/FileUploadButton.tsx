import { ChangeEvent, InputHTMLAttributes, useRef, useState } from 'react';
import { Button, Menu, MenuItem } from '@mui/material';
import { ImportIcon } from './icons/ImportIcon';

type Props = {
  accept: string;
  onChange: (files: File[]) => void;
};

// React passes this attribute on, but its types do not know it.
const folderAttributes = { webkitdirectory: '' } as InputHTMLAttributes<HTMLInputElement>;

/** A button to pick files or a whole folder. Browsers need a separate input for each. */
export default function FileUploadButton({ accept, onChange }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const handleChange = ({ target }: ChangeEvent<HTMLInputElement>) => {
    if (target.files?.length) onChange(Array.from(target.files));
    // Lets the same file be picked again.
    target.value = '';
  };

  const handleOnPick = (input: HTMLInputElement | null) => {
    setAnchor(null);
    input?.click();
  };

  return (
    <>
      <Button
        color="secondary"
        startIcon={<ImportIcon />}
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        Import
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => handleOnPick(fileInput.current)}>Files or a zip…</MenuItem>
        <MenuItem onClick={() => handleOnPick(folderInput.current)}>Folder…</MenuItem>
      </Menu>
      <input ref={fileInput} type="file" hidden multiple accept={accept} onChange={handleChange} />
      <input ref={folderInput} type="file" hidden {...folderAttributes} onChange={handleChange} />
    </>
  );
}
