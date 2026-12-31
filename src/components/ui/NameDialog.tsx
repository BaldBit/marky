import { FormEvent, ReactNode, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';

type Props = {
  title: string;
  label?: string;
  helperText?: string;
  /** Whether it can be left empty. */
  isOptional?: boolean;
  confirmLabel: string;
  initialName?: string;
  onConfirm: (name: string) => void;
  onClose: () => void;
  /** Shown above the field. */
  children?: ReactNode;
};

export default function NameDialog({
  title,
  label = 'Name',
  helperText,
  isOptional,
  confirmLabel,
  initialName = '',
  onConfirm,
  onClose,
  children,
}: Props) {
  const [name, setName] = useState(initialName);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onConfirm(name.trim());
    onClose();
  };

  return (
    <Dialog open maxWidth="xs" fullWidth onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          {children}
          <TextField
            label={label}
            helperText={helperText}
            fullWidth
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!isOptional && !name.trim()}>
            {confirmLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
